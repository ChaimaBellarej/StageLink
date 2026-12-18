<?php
use App\Http\Controllers\Admin\ModerationController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\Auth\AdminAuthController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\PasswordResetOtpController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\BadgeController;
use App\Http\Controllers\CandidatureController;
use App\Http\Controllers\CompetenceController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\CvAtsController;
use App\Http\Controllers\ProfileSectionController;
use App\Http\Controllers\OffreController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\AiController;
use App\Http\Controllers\AiCvController;
use App\Http\Controllers\SkillGapController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PublicMediaController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\ConventionController;
use Illuminate\Support\Facades\Route;
Route::post('/register', [RegisteredUserController::class, 'store']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/admin/login', [AdminAuthController::class, 'login']);
Route::post('/forgot-password/request', [PasswordResetOtpController::class, 'requestCode']);
Route::post('/forgot-password/resend', [PasswordResetOtpController::class, 'resendCode']);
Route::post('/forgot-password/verify', [PasswordResetOtpController::class, 'verifyCode']);
Route::post('/forgot-password/reset', [PasswordResetOtpController::class, 'resetPassword']);
Route::get('/media/{path}', [PublicMediaController::class, 'show'])->where('path', '.*');
Route::get('/offres', [OffreController::class, 'index']);
Route::get('/offres/{offre}', [OffreController::class, 'show']);
Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/user', [AuthController::class, 'user']);
    Route::patch('/user/profile', [AuthController::class, 'updateProfile']);
    Route::post('/user/profile/photo', [AuthController::class, 'updateProfilePhoto']);
    Route::delete('/user/profile/photo', [AuthController::class, 'deleteProfilePhoto']);
    Route::post('/user/profile/cover', [AuthController::class, 'updateProfileCoverPhoto']);
    Route::delete('/user/profile/cover', [AuthController::class, 'deleteProfileCoverPhoto']);
    Route::post('/user/profile/cv', [AuthController::class, 'uploadCv']);
    Route::delete('/user/profile/cv', [AuthController::class, 'deleteCv']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/entreprises/list', function () {
        return response()->json(\App\Models\User::where('role', 'entreprise')->pluck('name'));
    });
    Route::middleware('role:etudiant')->group(function (): void {
        Route::get('/etudiant/dashboard', [DashboardController::class, 'etudiant']);
        Route::get('/etudiant/badges', [BadgeController::class, 'index']);
        Route::get('/etudiant/cv/ats', [CvAtsController::class, 'show']);
        Route::get('/etudiant/skill-gap', [SkillGapController::class, 'show']);
        Route::get('/etudiant/offres/{offre}/matching', [OffreController::class, 'studentMatching']);
        Route::post('/etudiant/ai/generate-motivation-letter', [AiController::class, 'generateMotivationLetter']);
        Route::post('/etudiant/ai/generate-cv', [AiCvController::class, 'generateCv']);
        Route::get('/etudiant/ai/download-cv', [AiCvController::class, 'downloadPdf']);
        Route::get('/etudiant/competences', [CompetenceController::class, 'index']);
        Route::post('/etudiant/competences', [CompetenceController::class, 'store']);
        Route::patch('/etudiant/competences/{competence}', [CompetenceController::class, 'update']);
        Route::delete('/etudiant/competences/{competence}', [CompetenceController::class, 'destroy']);
        Route::get('/etudiant/candidatures', [CandidatureController::class, 'etudiantIndex']);
        Route::delete('/etudiant/candidatures/{candidature}', [CandidatureController::class, 'destroy']);
        Route::get('/etudiant/messages/conversations', [ConversationController::class, 'etudiantIndex']);
        Route::get('/etudiant/messages/conversations/{conversation}', [ConversationController::class, 'etudiantShow']);
        Route::post('/etudiant/messages/conversations/{conversation}/messages', [ConversationController::class, 'etudiantStoreMessage']);
        Route::post('/offres/{offre}/candidatures', [CandidatureController::class, 'store']);
        
        // Entreprise Vitrine
        Route::get('/etudiant/entreprises/{id}/vitrine', [\App\Http\Controllers\EntrepriseController::class, 'showVitrine']);
        Route::get('/etudiant/entreprises-suivies', [\App\Http\Controllers\FollowedEntrepriseController::class, 'index']);
        Route::get('/etudiant/reseau-activite', [\App\Http\Controllers\FollowedEntrepriseController::class, 'activity']);
        Route::post('/etudiant/entreprises/{id}/follow', [\App\Http\Controllers\FollowController::class, 'toggle']);
        Route::get('/etudiant/entreprises/{id}/follow-status', [\App\Http\Controllers\FollowController::class, 'status']);
        Route::get('/etudiant/entreprises/{id}/evaluations', [\App\Http\Controllers\EvaluationController::class, 'index']);
        Route::post('/etudiant/entreprises/{id}/rate', [\App\Http\Controllers\EvaluationController::class, 'store']);
        Route::delete('/etudiant/entreprises/{id}/rate', [\App\Http\Controllers\EvaluationController::class, 'destroy']);
        Route::get('/etudiant/entreprises/{id}/rate-status', [\App\Http\Controllers\EvaluationController::class, 'status']);
        Route::post('/etudiant/entreprises/{id}/evaluations/{evaluationId}/like', [\App\Http\Controllers\EvaluationController::class, 'toggleLike']);
        Route::post('/etudiant/entreprises/{id}/evaluations/{evaluationId}/report', [\App\Http\Controllers\EvaluationController::class, 'report']);
        Route::post('/etudiant/entreprises/{id}/report', [\App\Http\Controllers\EntrepriseController::class, 'report']);
        Route::post('/reports', [ReportController::class, 'store']);

        // Profile Sections
        Route::prefix('etudiant/profile')->group(function () {
            Route::get('experiences', [ProfileSectionController::class, 'getExperiences']);
            Route::post('experiences', [ProfileSectionController::class, 'storeExperience']);
            Route::put('experiences/{experience}', [ProfileSectionController::class, 'updateExperience']);
            Route::delete('experiences/{experience}', [ProfileSectionController::class, 'deleteExperience']);

            Route::get('formations', [ProfileSectionController::class, 'getFormations']);
            Route::post('formations', [ProfileSectionController::class, 'storeFormation']);
            Route::put('formations/{formation}', [ProfileSectionController::class, 'updateFormation']);
            Route::delete('formations/{formation}', [ProfileSectionController::class, 'deleteFormation']);

            Route::get('certifications', [ProfileSectionController::class, 'getCertifications']);
            Route::post('certifications', [ProfileSectionController::class, 'storeCertification']);
            Route::put('certifications/{certification}', [ProfileSectionController::class, 'updateCertification']);
            Route::delete('certifications/{certification}', [ProfileSectionController::class, 'deleteCertification']);

            Route::get('langues', [ProfileSectionController::class, 'getLangues']);
            Route::post('langues', [ProfileSectionController::class, 'storeLangue']);
            Route::put('langues/{langue}', [ProfileSectionController::class, 'updateLangue']);
            Route::delete('langues/{langue}', [ProfileSectionController::class, 'deleteLangue']);

            Route::get('projects', [ProfileSectionController::class, 'getProjects']);
            Route::post('projects', [ProfileSectionController::class, 'storeProject']);
            Route::put('projects/{project}', [ProfileSectionController::class, 'updateProject']);
            Route::delete('projects/{project}', [ProfileSectionController::class, 'deleteProject']);
        });
    });

    Route::middleware('role:entreprise')->group(function (): void {
        Route::get('/entreprise/dashboard', [DashboardController::class, 'entreprise']);
        Route::get('/entreprise/offres', [OffreController::class, 'entrepriseIndex']);
        Route::post('/entreprise/offres', [OffreController::class, 'store']);
        Route::put('/entreprise/offres/{offre}', [OffreController::class, 'entrepriseUpdate']);
        Route::patch('/entreprise/offres/{offre}', [OffreController::class, 'entrepriseUpdate']);
        Route::delete('/entreprise/offres/{offre}', [OffreController::class, 'entrepriseDestroy']);
        Route::get('/entreprise/candidatures', [CandidatureController::class, 'entrepriseIndex']);
        Route::get('/entreprise/candidatures/{candidature}/profil', [CandidatureController::class, 'entrepriseShowEtudiantProfil']);
        Route::patch('/entreprise/candidatures/{candidature}', [CandidatureController::class, 'entrepriseUpdate']);
        Route::get('/entreprise/messages/conversations', [ConversationController::class, 'entrepriseIndex']);
        Route::get('/entreprise/messages/conversations/{conversation}', [ConversationController::class, 'entrepriseShow']);
        Route::post('/entreprise/messages/conversations/{conversation}/messages', [ConversationController::class, 'entrepriseStoreMessage']);
        Route::get('/entreprise/candidatures/{candidature}/convention', [ConventionController::class, 'generate']);
    });

    Route::middleware('role:admin')->group(function (): void {
        Route::get('/admin/dashboard', [DashboardController::class, 'admin']);
        Route::get('/admin/search', [AdminController::class, 'search']);
        Route::get('/admin/offres', [OffreController::class, 'adminIndex']);
        Route::put('/admin/offres/{offre}', [OffreController::class, 'adminUpdate']);
        Route::patch('/admin/offres/{offre}', [OffreController::class, 'adminUpdate']);
        Route::delete('/admin/offres/{offre}', [OffreController::class, 'adminDestroy']);

        Route::get('/admin/users', [AdminController::class, 'users']);
        Route::patch('/admin/users/{user}/role', [AdminController::class, 'updateUserRole']);
        Route::post('/admin/users/{user}/toggle-status', [AdminController::class, 'toggleUserStatus']);
        Route::delete('/admin/users/{user}', [AdminController::class, 'deleteUser']);

        Route::get('/admin/candidatures', [CandidatureController::class, 'adminIndex']);
        Route::delete('/admin/candidatures/{candidature}', [CandidatureController::class, 'adminDestroy']);
        Route::get('/admin/conversations/{conversation}', [ConversationController::class, 'adminShow']);
        Route::get('/admin/moderation/reports', [ModerationController::class, 'index']);
        Route::get('/admin/moderation/reports/{id}', [ModerationController::class, 'show']);
        Route::patch('/admin/moderation/reports/{id}/status', [ModerationController::class, 'updateStatus']);
        Route::post('/admin/moderation/reports/{id}/action', [ModerationController::class, 'takeAction']);
    });

    // Global Notifications
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'getUnreadCount']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::delete('/notifications/{id}', [NotificationController::class, 'destroy']);
});
