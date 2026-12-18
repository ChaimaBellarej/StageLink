<?php

namespace App\Services;

use App\Models\Evaluation;
use App\Models\Notification;
use App\Models\Offre;
use App\Models\Report;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ModerationReportService
{
    public function createReport(User $reporter, string $targetType, int $targetId, array $attributes): Report
    {
        $target = $this->resolveTarget($targetType, $targetId);
        $this->guardAgainstInvalidSelfReports($reporter, $targetType, $target);

        $report = Report::updateOrCreate(
            [
                'reporter_id' => $reporter->id,
                'target_type' => $targetType,
                'target_id' => $targetId,
                'reason' => $attributes['reason'],
                'custom_reason' => $attributes['custom_reason'] ?? null,
            ],
            [
                'description' => $attributes['description'] ?? null,
                'status' => Report::STATUS_PENDING,
                'priority' => $this->resolvePriority(
                    $targetType,
                    (string) $attributes['reason'],
                    $attributes['priority'] ?? null
                ),
                'admin_note' => null,
                'resolved_by' => null,
                'resolved_at' => null,
            ]
        );

        $report->loadMissing(['reporter:id,name', 'target', 'resolver:id,name']);

        if (
            $report->wasRecentlyCreated
            || $report->wasChanged(['status', 'priority', 'description', 'resolved_by', 'resolved_at'])
        ) {
            $this->notifyAdmins($reporter, $report, $target);
        }

        return $report;
    }

    public function updateStatus(Report $report, string $status, ?string $adminNote, User $admin): Report
    {
        $payload = [
            'status' => $status,
            'admin_note' => $adminNote,
        ];

        if (in_array($status, [Report::STATUS_RESOLVED, Report::STATUS_REJECTED], true)) {
            $payload['resolved_by'] = $admin->id;
            $payload['resolved_at'] = now();
        } else {
            $payload['resolved_by'] = null;
            $payload['resolved_at'] = null;
        }

        $report->update($payload);

        return $report->fresh(['reporter:id,name', 'target', 'resolver:id,name']);
    }

    public function availableActionsFor(Report $report): array
    {
        return match ($report->target_type) {
            Report::TARGET_EVALUATION => [
                [
                    'action' => 'delete_comment',
                    'label' => "Supprimer l'avis",
                    'description' => "Retire immediatement le commentaire signale.",
                    'icon' => 'fa-trash',
                    'variant' => 'danger',
                    'recommended' => in_array($report->priority, [Report::PRIORITY_HIGH, Report::PRIORITY_URGENT], true),
                ],
                [
                    'action' => 'warn_author',
                    'label' => "Avertir l'etudiant",
                    'description' => "Envoie un avertissement administratif a l'auteur de l'avis.",
                    'icon' => 'fa-triangle-exclamation',
                    'variant' => 'warning',
                    'recommended' => in_array($report->priority, [Report::PRIORITY_LOW, Report::PRIORITY_MEDIUM], true),
                ],
            ],
            Report::TARGET_ENTREPRISE => [
                [
                    'action' => 'warn_entreprise',
                    'label' => "Avertir l'entreprise",
                    'description' => "Envoie une notification administrative a l'entreprise concernee.",
                    'icon' => 'fa-envelope',
                    'variant' => 'warning',
                    'recommended' => in_array($report->priority, [Report::PRIORITY_LOW, Report::PRIORITY_MEDIUM], true),
                ],
                [
                    'action' => 'remove_company_offers',
                    'label' => 'Supprimer ou fermer les offres',
                    'description' => 'Supprime les offres sans conversation et ferme celles deja engagees.',
                    'icon' => 'fa-briefcase',
                    'variant' => 'danger',
                    'recommended' => in_array($report->priority, [Report::PRIORITY_HIGH, Report::PRIORITY_URGENT], true),
                ],
                [
                    'action' => 'suspend_entreprise',
                    'label' => "Suspendre l'entreprise",
                    'description' => 'Desactive le compte et ferme toutes les offres encore publiees.',
                    'icon' => 'fa-ban',
                    'variant' => 'danger',
                    'recommended' => $report->priority === Report::PRIORITY_URGENT,
                ],
            ],
            Report::TARGET_OFFRE => [
                [
                    'action' => 'delete_offre',
                    'label' => "Supprimer l'offre",
                    'description' => "Supprime l'offre si possible, sinon la ferme.",
                    'icon' => 'fa-trash',
                    'variant' => 'danger',
                    'recommended' => in_array($report->priority, [Report::PRIORITY_HIGH, Report::PRIORITY_URGENT], true),
                ],
                [
                    'action' => 'warn_entreprise',
                    'label' => "Avertir l'entreprise",
                    'description' => "Informe l'entreprise qu'une offre a ete signalee.",
                    'icon' => 'fa-envelope',
                    'variant' => 'warning',
                    'recommended' => in_array($report->priority, [Report::PRIORITY_LOW, Report::PRIORITY_MEDIUM], true),
                ],
            ],
            default => [],
        };
    }

    public function applyAction(Report $report, string $action, User $admin, ?string $adminNote = null): array
    {
        return DB::transaction(function () use ($report, $action, $admin, $adminNote): array {
            $message = match ($action) {
                'delete_comment' => $this->deleteComment($report, $admin),
                'warn_author' => $this->warnEvaluationAuthor($report, $admin),
                'warn_entreprise' => $this->warnEntreprise($report, $admin),
                'remove_company_offers' => $this->removeCompanyOffers($report, $admin),
                'suspend_entreprise' => $this->suspendEntreprise($report, $admin),
                'delete_offre' => $this->deleteOffre($report, $admin),
                default => throw ValidationException::withMessages([
                    'action' => ['Action de moderation non supportee.'],
                ]),
            };

            $baseAdminNote = trim((string) ($adminNote ?? $report->admin_note));
            $report->update([
                'status' => Report::STATUS_RESOLVED,
                'admin_note' => trim($baseAdminNote === '' ? $message : $baseAdminNote."\n".$message),
                'resolved_by' => $admin->id,
                'resolved_at' => now(),
            ]);

            return [
                'message' => $message,
                'report' => $report->fresh(['reporter:id,name', 'target', 'resolver:id,name']),
            ];
        });
    }

    public function resolvePriority(string $targetType, string $reason, ?string $requestedPriority = null): string
    {
        $reasonPriority = match ($targetType) {
            Report::TARGET_EVALUATION => [
                'inapproprie' => Report::PRIORITY_HIGH,
                'faux' => Report::PRIORITY_MEDIUM,
                'spam' => Report::PRIORITY_MEDIUM,
                'horssujet' => Report::PRIORITY_LOW,
                'autre' => Report::PRIORITY_MEDIUM,
            ],
            Report::TARGET_ENTREPRISE => [
                'offres_frauduleuses' => Report::PRIORITY_URGENT,
                'comportement' => Report::PRIORITY_HIGH,
                'infos_fausses' => Report::PRIORITY_MEDIUM,
                'injoignable' => Report::PRIORITY_LOW,
                'autre' => Report::PRIORITY_MEDIUM,
            ],
            Report::TARGET_OFFRE => [
                'fraude' => Report::PRIORITY_URGENT,
                'trompeuse' => Report::PRIORITY_HIGH,
                'spam' => Report::PRIORITY_MEDIUM,
                'autre' => Report::PRIORITY_MEDIUM,
            ],
            default => [],
        };

        if (isset($reasonPriority[$reason])) {
            return $reasonPriority[$reason];
        }

        return in_array($requestedPriority, Report::PRIORITIES, true)
            ? $requestedPriority
            : Report::PRIORITY_MEDIUM;
    }

    private function resolveTarget(string $targetType, int $targetId): Model
    {
        return match ($targetType) {
            Report::TARGET_ENTREPRISE => User::query()
                ->where('role', User::ROLE_ENTREPRISE)
                ->findOrFail($targetId),
            Report::TARGET_EVALUATION => Evaluation::query()
                ->with(['etudiant:id,name', 'entreprise:id,name'])
                ->findOrFail($targetId),
            Report::TARGET_OFFRE => Offre::query()
                ->with('entreprise:id,name,email')
                ->findOrFail($targetId),
            default => throw ValidationException::withMessages([
                'target_type' => ['Type de contenu non supporte.'],
            ]),
        };
    }

    private function guardAgainstInvalidSelfReports(User $reporter, string $targetType, Model $target): void
    {
        if ($targetType === Report::TARGET_ENTREPRISE && $target instanceof User && $target->id === $reporter->id) {
            throw ValidationException::withMessages([
                'target_id' => ['Vous ne pouvez pas signaler votre propre profil entreprise.'],
            ]);
        }

        if ($targetType === Report::TARGET_EVALUATION && $target instanceof Evaluation && $target->etudiant_id === $reporter->id) {
            throw ValidationException::withMessages([
                'target_id' => ['Vous ne pouvez pas signaler votre propre avis.'],
            ]);
        }
    }

    private function notifyAdmins(User $reporter, Report $report, Model $target): void
    {
        $adminIds = User::query()
            ->where('role', User::ROLE_ADMIN)
            ->pluck('id')
            ->all();

        if ($adminIds === []) {
            return;
        }

        $targetLabel = match ($report->target_type) {
            Report::TARGET_ENTREPRISE => 'le profil entreprise '.($target instanceof User ? $target->name : '#'.$report->target_id),
            Report::TARGET_EVALUATION => 'un avis publie',
            Report::TARGET_OFFRE => 'une offre de stage',
            default => 'un contenu',
        };

        $priorityLabel = strtoupper($report->priority);

        Notification::send(
            $reporter->id,
            $adminIds,
            'moderation_report_received',
            "Nouveau signalement {$priorityLabel}",
            "{$reporter->name} a signale {$targetLabel} pour la raison '{$report->reason}'.",
            "/admin/moderation/reports/{$report->id}",
            [
                'report_id' => $report->id,
                'target_type' => $report->target_type,
                'target_id' => $report->target_id,
                'priority' => $report->priority,
                'reason' => $report->reason,
                'reporter_name' => $reporter->name,
            ]
        );
    }

    private function deleteComment(Report $report, User $admin): string
    {
        $evaluation = $this->assertEvaluationTarget($report);
        $author = $evaluation->etudiant;

        $evaluation->delete();

        if ($author instanceof User) {
            Notification::send(
                $admin->id,
                $author->id,
                'moderation_comment_removed',
                'Avis retire par moderation',
                'Votre avis a ete retire apres verification d un signalement.',
                null,
                ['report_id' => $report->id]
            );
        }

        return 'Le commentaire signale a ete supprime.';
    }

    private function warnEvaluationAuthor(Report $report, User $admin): string
    {
        $evaluation = $this->assertEvaluationTarget($report);
        $author = $evaluation->etudiant;

        if (! $author instanceof User) {
            throw ValidationException::withMessages([
                'target_id' => ['Auteur de l avis introuvable.'],
            ]);
        }

        Notification::send(
            $admin->id,
            $author->id,
            'moderation_warning',
            'Avertissement administratif',
            'Votre avis a ete signale. Merci de respecter les regles de la plateforme.',
            null,
            ['report_id' => $report->id]
        );

        return 'Un avertissement a ete envoye a l etudiant concerne.';
    }

    private function warnEntreprise(Report $report, User $admin): string
    {
        $entreprise = $this->resolveEntrepriseTarget($report);

        Notification::send(
            $admin->id,
            $entreprise->id,
            'moderation_warning',
            'Avertissement administratif',
            'Votre contenu a ete signale. Merci de verifier vos informations et vos offres publiees.',
            '/entreprise/profil',
            ['report_id' => $report->id]
        );

        return 'Un avertissement a ete envoye a l entreprise concernee.';
    }

    private function removeCompanyOffers(Report $report, User $admin): string
    {
        $entreprise = $this->resolveEntrepriseTarget($report);
        $deleted = 0;
        $closed = 0;

        $entreprise->offres()
            ->whereNull('deleted_at')
            ->get()
            ->each(function (Offre $offre) use (&$deleted, &$closed): void {
                if ($offre->conversations()->exists()) {
                    if ($offre->statut !== Offre::STATUT_FERMEE) {
                        $offre->update(['statut' => Offre::STATUT_FERMEE]);
                        $closed++;
                    }

                    return;
                }

                $offre->delete();
                $deleted++;
            });

        Notification::send(
            $admin->id,
            $entreprise->id,
            'moderation_offres_removed',
            'Offres retirees par moderation',
            "L administration a retire {$deleted} offre(s) et ferme {$closed} offre(s) apres verification d un signalement.",
            '/entreprise/offres',
            [
                'report_id' => $report->id,
                'deleted_offres' => $deleted,
                'closed_offres' => $closed,
            ]
        );

        return "Traitement termine : {$deleted} offre(s) supprimee(s), {$closed} offre(s) fermee(s).";
    }

    private function suspendEntreprise(Report $report, User $admin): string
    {
        $entreprise = $this->resolveEntrepriseTarget($report);
        $closed = $entreprise->offres()
            ->where('statut', Offre::STATUT_PUBLIEE)
            ->update(['statut' => Offre::STATUT_FERMEE]);

        $entreprise->update(['is_active' => false]);

        Notification::send(
            $admin->id,
            $entreprise->id,
            'moderation_account_suspended',
            'Compte suspendu temporairement',
            'Votre compte entreprise a ete suspendu par l administration dans le cadre d une verification.',
            '/entreprise/parametres',
            [
                'report_id' => $report->id,
                'closed_offres' => $closed,
            ]
        );

        return "Le compte entreprise a ete suspendu et {$closed} offre(s) publiee(s) ont ete fermee(s).";
    }

    private function deleteOffre(Report $report, User $admin): string
    {
        $offre = $this->assertOffreTarget($report);
        $entreprise = $offre->entreprise;

        if ($offre->conversations()->exists()) {
            $offre->update(['statut' => Offre::STATUT_FERMEE]);
            $result = 'L offre possedait deja une conversation active, elle a ete fermee au lieu d etre supprimee.';
        } else {
            $offre->delete();
            $result = 'L offre signalee a ete supprimee.';
        }

        if ($entreprise instanceof User) {
            Notification::send(
                $admin->id,
                $entreprise->id,
                'moderation_offres_removed',
                'Offre moderee par l administration',
                $result,
                '/entreprise/offres',
                ['report_id' => $report->id, 'offre_id' => $report->target_id]
            );
        }

        return $result;
    }

    private function assertEvaluationTarget(Report $report): Evaluation
    {
        $target = $report->target;

        if (! $target instanceof Evaluation) {
            $target = Evaluation::query()->with(['etudiant:id,name', 'entreprise:id,name'])->find($report->target_id);
        }

        if (! $target instanceof Evaluation) {
            throw ValidationException::withMessages([
                'target_id' => ['Le commentaire signale est introuvable.'],
            ]);
        }

        return $target;
    }

    private function assertOffreTarget(Report $report): Offre
    {
        $target = $report->target;

        if (! $target instanceof Offre) {
            $target = Offre::query()->with('entreprise:id,name,email')->find($report->target_id);
        }

        if (! $target instanceof Offre) {
            throw ValidationException::withMessages([
                'target_id' => ['L offre signalee est introuvable.'],
            ]);
        }

        return $target;
    }

    private function resolveEntrepriseTarget(Report $report): User
    {
        if ($report->target_type === Report::TARGET_ENTREPRISE) {
            $target = $report->target;

            if (! $target instanceof User) {
                $target = User::query()
                    ->where('role', User::ROLE_ENTREPRISE)
                    ->find($report->target_id);
            }

            if ($target instanceof User) {
                return $target;
            }
        }

        if ($report->target_type === Report::TARGET_OFFRE) {
            $offre = $this->assertOffreTarget($report);

            if ($offre->entreprise instanceof User) {
                return $offre->entreprise;
            }
        }

        throw ValidationException::withMessages([
            'target_id' => ['Entreprise concernee introuvable.'],
        ]);
    }
}
