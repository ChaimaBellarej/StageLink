<?php

namespace App\Http\Controllers;

use App\Models\Candidature;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ConventionController extends Controller
{
    /**
     * Generate and download the internship convention PDF.
     */
    public function generate(Request $request, Candidature $candidature)
    {
        // Security check: Only the employer who owns the offer can generate it
        if ($candidature->offre->entreprise_id !== $request->user()->id) {
            return response()->json(['message' => 'Non autorisé.'], 403);
        }

        // Only accepted candidatures can have a convention
        if ($candidature->statut !== Candidature::STATUT_ACCEPTEE) {
            return response()->json(['message' => 'La candidature doit être acceptée pour générer une convention.'], 400);
        }

        // Load necessary relations
        $candidature->load(['etudiant', 'offre.entreprise']);

        // Generate PDF
        $pdf = Pdf::loadView('pdf.convention', compact('candidature'));

        $filename = 'Convention_' . str_replace(' ', '_', $candidature->etudiant->name) . '_' . date('Ymd') . '.pdf';

        return $pdf->download($filename);
    }
}
