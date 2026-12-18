<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;

class AiCvController extends Controller
{
    /**
     * Build structured CV data from the user's profile.
     */
    public function generateCv(Request $request)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json(['message' => 'Non authentifie'], 401);
        }

        $user->loadMissing([
            'experiences' => fn($q) => $q->orderBy('date_debut', 'desc'),
            'formations'  => fn($q) => $q->orderBy('date_debut', 'desc'),
            'competences' => fn($q) => $q->orderBy('niveau', 'desc'),
            'langues',
            'projects',
            'certifications',
        ]);

        $cvData = $this->buildCvData($user);

        return response()->json([
            'message' => 'CV genere avec succes',
            'cv'      => $cvData,
        ]);
    }

    /**
     * Download the CV as a PDF using DomPDF.
     */
    public function downloadPdf(Request $request)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json(['message' => 'Non authentifie'], 401);
        }

        $user->loadMissing([
            'experiences' => fn($q) => $q->orderBy('date_debut', 'desc'),
            'formations'  => fn($q) => $q->orderBy('date_debut', 'desc'),
            'competences' => fn($q) => $q->orderBy('niveau', 'desc'),
            'langues',
            'projects',
            'certifications',
        ]);

        $cvData = $this->buildCvData($user);

        // The primary color chosen by the user (default amber)
        $color = $request->input('color', '#d97706');
        // Basic security: only allow hex colors
        if (!preg_match('/^#[0-9a-fA-F]{6}$/', $color)) {
            $color = '#d97706';
        }

        $template = $request->input('template', 'stagelink-pro');
        $allowed = ['stagelink-pro', 'moderne', 'classique', 'minimaliste', 'tech'];
        if (!in_array($template, $allowed)) {
            $template = 'stagelink-pro';
        }

        $pdf = Pdf::loadView('cv.template', [
            'cv'       => $cvData,
            'color'    => $color,
            'template' => $template,
        ])->setPaper('a4', 'portrait');

        $filename = 'CV_' . str_replace(' ', '_', $user->name) . '.pdf';

        return $pdf->download($filename);
    }

    /**
     * Build the structured CV array from the user model.
     */
    private function buildCvData($user): array
    {
        $summary = $user->bio
            ? $user->bio
            : "Professionnel(le) dynamique specialise(e) en {$user->field_of_study}, passionne(e) par l'innovation et les nouveaux defis.";

        return [
            'personal_info' => [
                'name'      => $user->name,
                'email'     => $user->email,
                'phone'     => $user->phone ?? '',
                'city'      => $user->city ?? '',
                'title'     => $user->field_of_study ?? 'Etudiant(e)',
                'linkedin'  => $user->linkedin_url ?? '',
                'github'    => $user->github_url ?? '',
                'portfolio' => $user->portfolio_url ?? '',
                'photo_url' => null, // Skip photo for PDF (cross-origin issues with DomPDF)
            ],
            'summary' => $summary,
            'experiences' => $user->experiences->map(fn($e) => [
                'title'       => $e->titre,
                'company'     => $e->entreprise,
                'location'    => $e->lieu ?? '',
                'start_date'  => $e->date_debut ? $e->date_debut->format('m/Y') : '',
                'end_date'    => $e->actuel ? "Aujourd'hui" : ($e->date_fin ? $e->date_fin->format('m/Y') : ''),
                'description' => $e->description ?? '',
            ])->toArray(),
            'education' => $user->formations->map(fn($e) => [
                'degree'     => $e->diplome,
                'school'     => $e->etablissement,
                'start_date' => $e->date_debut ? $e->date_debut->format('Y') : '',
                'end_date'   => $e->actuel ? 'En cours' : ($e->date_fin ? $e->date_fin->format('Y') : ''),
                'description' => $e->description ?? '',
            ])->toArray(),
            'skills' => $user->competences->map(fn($s) => [
                'name'  => $s->nom,
                'level' => $s->niveau,
            ])->toArray(),
            'languages' => $user->langues->map(fn($l) => [
                'name'  => $l->langue,
                'level' => $l->niveau,
            ])->toArray(),
            'projects' => $user->projects->map(fn($p) => [
                'title'        => $p->titre,
                'description'  => $p->description ?? '',
                'link'         => $p->lien ?? '',
                'technologies' => $p->technologies ?? [],
            ])->toArray(),
            'certifications' => $user->certifications->map(fn($c) => [
                'name'   => $c->nom,
                'issuer' => $c->organisation,
                'date'   => $c->date_obtention ? $c->date_obtention->format('m/Y') : '',
            ])->toArray(),
        ];
    }
}
