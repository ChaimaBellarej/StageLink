import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  NgZone,
  OnDestroy,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AdminSidebar } from '../../../components/admin-sidebar/admin-sidebar';
import { ModerationAction, ModerationService, Report } from '../../../services/moderation.service';

@Component({
  selector: 'app-report-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminSidebar],
  templateUrl: './report-detail.html',
  styleUrls: ['./report-detail.css']
})
export class ReportDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private moderationService = inject(ModerationService);
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);

  report: Report | null = null;
  similarCount = 0;
  availableActions: ModerationAction[] = [];
  loading = true;
  submitting = false;
  adminNote = '';
  error = '';
  info = '';
  actionModal = {
    open: false,
    action: null as ModerationAction | null,
    loading: false,
  };

  private detailsSub: Subscription | null = null;
  private destroyed = false;

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = params.get('id');
        if (id) {
          this.loadDetails(+id);
        } else {
          this.loading = false;
          this.error = 'Identifiant du signalement manquant.';
          this.flushView();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.detailsSub?.unsubscribe();
    document.body.style.overflow = '';
  }

  loadDetails(id: number): void {
    this.detailsSub?.unsubscribe();
    this.loading = true;
    this.error = '';
    this.detailsSub = this.moderationService.getReportDetails(id).subscribe({
      next: (res) => {
        this.zone.run(() => {
          this.report = res.report ?? null;
          this.similarCount = res.similar_count ?? 0;
          this.availableActions = res.available_actions ?? [];
          this.adminNote = this.report?.admin_note || '';
          this.loading = false;

          if (!this.report) {
            this.error = 'Signalement introuvable.';
          }

          this.flushView();
        });
      },
      error: (err) => {
        this.zone.run(() => {
          console.error('Error loading report details', err);
          this.loading = false;

          if (err.status === 404) {
            this.error = 'Signalement introuvable (ID inexistant).';
          } else if (err.status === 403) {
            this.error = 'Acc\u00E8s refus\u00E9. V\u00E9rifiez vos droits admin.';
          } else if (err.status === 401) {
            this.error = 'Session expir\u00E9e. Veuillez vous reconnecter.';
          } else {
            this.error =
              err.error?.message ??
              'Impossible de charger le signalement. V\u00E9rifiez que le serveur est d\u00E9marr\u00E9.';
          }

          this.flushView();
        });
      }
    });
  }

  updateStatus(status: string): void {
    if (!this.report) return;

    this.submitting = true;
    this.error = '';
    this.info = '';
    this.moderationService
      .updateStatus(this.report.id, {
        status,
        admin_note: this.adminNote
      })
      .subscribe({
        next: (response) => {
          this.info = response.message ?? 'Statut du signalement mis a jour.';
          this.loadDetails(this.report!.id);
          this.submitting = false;
          this.flushView();
        },
        error: (err) => {
          this.error = err.error?.message ?? 'Impossible de mettre a jour le statut du signalement.';
          this.submitting = false;
          this.flushView();
        }
      });
  }

  openActionModal(action: ModerationAction): void {
    this.actionModal = {
      open: true,
      action,
      loading: false,
    };
    document.body.style.overflow = 'hidden';
    this.flushView();
  }

  closeActionModal(): void {
    this.actionModal.open = false;
    this.actionModal.loading = false;
    document.body.style.overflow = '';
    setTimeout(() => {
      this.actionModal.action = null;
      this.flushView();
    }, 200);
  }

  confirmAction(): void {
    if (!this.report || !this.actionModal.action) {
      return;
    }

    this.submitting = true;
    this.actionModal.loading = true;
    this.error = '';
    this.info = '';
    this.flushView();

    this.moderationService.takeAction(this.report.id, this.actionModal.action.action, this.adminNote).subscribe({
      next: (response) => {
        this.info = response.message ?? 'Action de moderation appliquee avec succes.';
        this.closeActionModal();
        this.loadDetails(this.report!.id);
        this.submitting = false;
        this.flushView();
      },
      error: (err) => {
        this.error = err.error?.message ?? "Impossible d'appliquer cette action de moderation.";
        this.closeActionModal();
        this.submitting = false;
        this.flushView();
      }
    });
  }

  getPriorityClass(priority: string): string {
    switch (priority) {
      case 'urgent':
        return 'prio-urgent';
      case 'high':
        return 'prio-high';
      case 'medium':
        return 'prio-medium';
      case 'low':
        return 'prio-low';
      default:
        return '';
    }
  }

  getPriorityLabel(priority: string): string {
    switch (priority) {
      case 'urgent':
        return 'Urgente';
      case 'high':
        return 'Haute';
      case 'medium':
        return 'Moyenne';
      case 'low':
        return 'Basse';
      default:
        return priority;
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'pending':
        return 'En attente';
      case 'under_review':
        return 'En cours';
      case 'resolved':
        return 'R\u00E9solue';
      case 'rejected':
        return 'Rejet\u00E9e';
      default:
        return status;
    }
  }

  getTargetLabel(type: string): string {
    switch (type) {
      case 'entreprise':
        return 'Profil entreprise';
      case 'evaluation':
        return '\u00C9valuation \u00E9tudiante';
      case 'offre':
        return 'Offre de stage';
      default:
        return type;
    }
  }

  getTargetIcon(type: string): string {
    switch (type) {
      case 'entreprise':
        return 'fa-building';
      case 'evaluation':
        return 'fa-star-half-stroke';
      case 'offre':
        return 'fa-briefcase';
      default:
        return 'fa-flag';
    }
  }

  getActionModalTitle(): string {
    if (!this.actionModal.action) {
      return "Confirmer l'action ?";
    }

    return `${this.actionModal.action.label} ?`;
  }

  getActionModalDescription(): string {
    const action = this.actionModal.action;
    if (!action || !this.report) {
      return "Vous allez appliquer une action de moderation sur ce signalement.";
    }

    const subject = this.getActionSubject();

    switch (action.action) {
      case 'warn_entreprise':
        return `Vous allez envoyer un avertissement administratif \u00E0 ${subject}. Cette action sera journalis\u00E9e dans le signalement.`;
      case 'remove_company_offers':
        return `Vous allez supprimer ou fermer les offres li\u00E9es \u00E0 ${subject}. Les offres d\u00E9j\u00E0 engag\u00E9es seront ferm\u00E9es au lieu d'\u00EAtre supprim\u00E9es.`;
      case 'suspend_entreprise':
        return `Vous allez suspendre ${subject} et fermer toutes ses offres encore publi\u00E9es.`;
      case 'delete_offre':
        return `Vous allez retirer ${subject}. Si une conversation est d\u00E9j\u00E0 active, l'offre sera ferm\u00E9e au lieu d'\u00EAtre supprim\u00E9e.`;
      case 'delete_comment':
        return `Vous allez supprimer ${subject} apr\u00E8s v\u00E9rification du signalement.`;
      case 'warn_author':
        return `Vous allez envoyer un avertissement administratif \u00E0 ${subject}.`;
      default:
        return action.description;
    }
  }

  getActionConfirmLabel(): string {
    const action = this.actionModal.action;
    if (!action) {
      return 'Confirmer';
    }

    switch (action.action) {
      case 'warn_entreprise':
      case 'warn_author':
        return 'Avertir';
      case 'remove_company_offers':
        return 'Traiter les offres';
      case 'suspend_entreprise':
        return 'Suspendre';
      case 'delete_offre':
      case 'delete_comment':
        return 'Supprimer';
      default:
        return action.label;
    }
  }

  getActionBtnClass(action: ModerationAction): string {
    switch (action.variant) {
      case 'danger':
        return 'det-action-btn det-action-btn--danger';
      case 'warning':
        return 'det-action-btn det-action-btn--warning';
      default:
        return 'det-action-btn';
    }
  }

  private flushView(): void {
    if (this.destroyed) {
      return;
    }

    this.cdr.detectChanges();
  }

  private getActionSubject(): string {
    if (!this.report) {
      return 'ce contenu';
    }

    if (this.report.target_type === 'entreprise') {
      return this.report.target?.name ?? 'cette entreprise';
    }

    if (this.report.target_type === 'offre') {
      return this.report.target?.titre ?? 'cette offre';
    }

    return this.report.target?.etudiant?.name ?? "l'auteur du contenu";
  }
}
