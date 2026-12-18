<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

use App\Models\Experience;
use App\Models\Formation;
use App\Models\Certification;
use App\Models\Langue;
use App\Models\Project;
use Illuminate\Support\Facades\Auth;

class ProfileSectionController extends Controller
{
    // Experiences
    public function getExperiences()
    {
        return response()->json(Auth::user()->experiences()->orderBy('date_debut', 'desc')->get());
    }

    public function storeExperience(Request $request)
    {
        $validated = $request->validate([
            'titre' => 'required|string|max:255',
            'entreprise' => 'required|string|max:255',
            'lieu' => 'nullable|string|max:255',
            'date_debut' => 'required|date',
            'date_fin' => 'nullable|date|after_or_equal:date_debut',
            'actuel' => 'boolean',
            'description' => 'nullable|string',
        ]);

        return Auth::user()->experiences()->create($validated);
    }

    public function updateExperience(Request $request, Experience $experience)
    {
        $this->authorizeOwner($experience);
        $validated = $request->validate([
            'titre' => 'required|string|max:255',
            'entreprise' => 'required|string|max:255',
            'lieu' => 'nullable|string|max:255',
            'date_debut' => 'required|date',
            'date_fin' => 'nullable|date|after_or_equal:date_debut',
            'actuel' => 'boolean',
            'description' => 'nullable|string',
        ]);

        $experience->update($validated);
        return $experience;
    }

    public function deleteExperience(Experience $experience)
    {
        $this->authorizeOwner($experience);
        $experience->delete();
        return response()->noContent();
    }

    // Formations
    public function getFormations()
    {
        return response()->json(Auth::user()->formations()->orderBy('date_debut', 'desc')->get());
    }

    public function storeFormation(Request $request)
    {
        $validated = $request->validate([
            'diplome' => 'required|string|max:255',
            'etablissement' => 'required|string|max:255',
            'lieu' => 'nullable|string|max:255',
            'date_debut' => 'required|date',
            'date_fin' => 'nullable|date|after_or_equal:date_debut',
            'actuel' => 'boolean',
            'description' => 'nullable|string',
        ]);

        return Auth::user()->formations()->create($validated);
    }

    public function updateFormation(Request $request, Formation $formation)
    {
        $this->authorizeOwner($formation);
        $validated = $request->validate([
            'diplome' => 'required|string|max:255',
            'etablissement' => 'required|string|max:255',
            'lieu' => 'nullable|string|max:255',
            'date_debut' => 'required|date',
            'date_fin' => 'nullable|date|after_or_equal:date_debut',
            'actuel' => 'boolean',
            'description' => 'nullable|string',
        ]);

        $formation->update($validated);
        return $formation;
    }

    public function deleteFormation(Formation $formation)
    {
        $this->authorizeOwner($formation);
        $formation->delete();
        return response()->noContent();
    }

    // Certifications
    public function getCertifications()
    {
        return response()->json(Auth::user()->certifications()->orderBy('date_obtention', 'desc')->get());
    }

    public function storeCertification(Request $request)
    {
        $validated = $request->validate([
            'nom' => 'required|string|max:255',
            'organisation' => 'required|string|max:255',
            'date_obtention' => 'required|date',
            'date_expiration' => 'nullable|date|after_or_equal:date_obtention',
            'url' => 'nullable|url|max:255',
            'identifiant' => 'nullable|string|max:255',
        ]);

        return Auth::user()->certifications()->create($validated);
    }

    public function updateCertification(Request $request, Certification $certification)
    {
        $this->authorizeOwner($certification);
        $validated = $request->validate([
            'nom' => 'required|string|max:255',
            'organisation' => 'required|string|max:255',
            'date_obtention' => 'required|date',
            'date_expiration' => 'nullable|date|after_or_equal:date_obtention',
            'url' => 'nullable|url|max:255',
            'identifiant' => 'nullable|string|max:255',
        ]);

        $certification->update($validated);
        return $certification;
    }

    public function deleteCertification(Certification $certification)
    {
        $this->authorizeOwner($certification);
        $certification->delete();
        return response()->noContent();
    }

    // Langues
    public function getLangues()
    {
        return response()->json(Auth::user()->langues()->get());
    }

    public function storeLangue(Request $request)
    {
        $validated = $request->validate([
            'langue' => 'required|string|max:255',
            'niveau' => 'required|string|max:255',
        ]);

        return Auth::user()->langues()->create($validated);
    }

    public function updateLangue(Request $request, Langue $langue)
    {
        $this->authorizeOwner($langue);
        $validated = $request->validate([
            'langue' => 'required|string|max:255',
            'niveau' => 'required|string|max:255',
        ]);

        $langue->update($validated);
        return $langue;
    }

    public function deleteLangue(Langue $langue)
    {
        $this->authorizeOwner($langue);
        $langue->delete();
        return response()->noContent();
    }

    // Projects
    public function getProjects()
    {
        return response()->json(Auth::user()->projects()->get());
    }

    public function storeProject(Request $request)
    {
        $validated = $request->validate([
            'titre' => 'required|string|max:255',
            'description' => 'nullable|string',
            'lien' => 'nullable|url|max:255',
            'technologies' => 'nullable|array',
        ]);

        return Auth::user()->projects()->create($validated);
    }

    public function updateProject(Request $request, Project $project)
    {
        $this->authorizeOwner($project);
        $validated = $request->validate([
            'titre' => 'required|string|max:255',
            'description' => 'nullable|string',
            'lien' => 'nullable|url|max:255',
            'technologies' => 'nullable|array',
        ]);

        $project->update($validated);
        return $project;
    }

    public function deleteProject(Project $project)
    {
        $this->authorizeOwner($project);
        $project->delete();
        return response()->noContent();
    }

    private function authorizeOwner($model)
    {
        if ($model->user_id !== Auth::id()) {
            abort(403, 'Unauthorized');
        }
    }
}
