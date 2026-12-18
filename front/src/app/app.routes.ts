import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { guestGuard } from './guards/guest.guard';
import { roleGuard } from './guards/role.guard';
import { adminAuthGuard } from './guards/admin-auth.guard';
import { adminGuestGuard } from './guards/admin-guest.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'register',
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
    canActivate: [guestGuard],
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
    canActivate: [guestGuard],
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./pages/forgot-password/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'social-callback',
    loadComponent: () =>
      import('./pages/social-callback/social-callback').then((m) => m.SocialCallbackComponent),
  },
  {
    path: 'admin/login',
    loadComponent: () => import('./pages/admin-login/admin-login').then((m) => m.AdminLogin),
    canActivate: [adminGuestGuard],
  },
  {
    path: 'offres',
    loadComponent: () => import('./pages/offres-list/offres-list').then((m) => m.OffresList),
    canActivate: [authGuard],
  },
  {
    path: 'offres/:id',
    loadComponent: () => import('./pages/offre-detail/offre-detail').then((m) => m.OffreDetail),
    canActivate: [authGuard],
  },
  {
    path: 'notifications',
    loadComponent: () =>
      import('./components/notification-list/notification-list').then(
        (m) => m.NotificationListComponent
      ),
    canActivate: [authGuard],
  },
  {
    path: 'admin/notifications',
    loadComponent: () =>
      import('./components/notification-list/notification-list').then(
        (m) => m.NotificationListComponent
      ),
    canActivate: [adminAuthGuard],
  },
  {
    path: 'etudiant/dashboard',
    loadComponent: () =>
      import('./pages/dashboard-etudiant/dashboard-etudiant').then((m) => m.DashboardEtudiant),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/candidatures',
    loadComponent: () =>
      import('./pages/etudiant-candidatures/etudiant-candidatures').then(
        (m) => m.EtudiantCandidatures
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/profil',
    loadComponent: () =>
      import('./pages/etudiant-profil/etudiant-profil').then((m) => m.EtudiantProfil),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/profil/modifier',
    loadComponent: () =>
      import('./pages/etudiant-profil-edit/etudiant-profil-edit').then(
        (m) => m.EtudiantProfilEdit
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/cv',
    loadComponent: () => import('./pages/etudiant-cv/etudiant-cv').then((m) => m.EtudiantCv),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/skill-gap',
    loadComponent: () =>
      import('./pages/etudiant-skill-gap/etudiant-skill-gap').then((m) => m.EtudiantSkillGap),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/messages',
    loadComponent: () =>
      import('./pages/etudiant-messages/etudiant-messages').then((m) => m.EtudiantMessages),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/badges',
    loadComponent: () =>
      import('./pages/etudiant-badges/etudiant-badges').then((m) => m.EtudiantBadges),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/entreprises-suivies',
    loadComponent: () =>
      import('./pages/etudiant-entreprises-suivies/etudiant-entreprises-suivies').then(
        (m) => m.EtudiantEntreprisesSuivies
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'etudiant/entreprises/:id',
    loadComponent: () =>
      import('./pages/etudiant-entreprise-vitrine/etudiant-entreprise-vitrine').then(
        (m) => m.EtudiantEntrepriseVitrineComponent
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['etudiant'] },
  },
  {
    path: 'entreprise/dashboard',
    loadComponent: () =>
      import('./pages/dashboard-entreprise/dashboard-entreprise').then(
        (m) => m.DashboardEntreprise
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'entreprise/offres',
    loadComponent: () =>
      import('./pages/entreprise-offres/entreprise-offres').then((m) => m.EntrepriseOffres),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'entreprise/offres/creer',
    loadComponent: () => import('./pages/offre-create/offre-create').then((m) => m.OffreCreate),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'entreprise/offres/:id/modifier',
    loadComponent: () => import('./pages/offre-create/offre-create').then((m) => m.OffreCreate),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'entreprise/candidatures/:id/profil',
    loadComponent: () =>
      import('./pages/entreprise-candidat-profil/entreprise-candidat-profil').then(
        (m) => m.EntrepriseCandidatProfil
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'entreprise/candidatures',
    loadComponent: () =>
      import('./pages/entreprise-candidatures/entreprise-candidatures').then(
        (m) => m.EntrepriseCandidatures
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'entreprise/messages',
    loadComponent: () =>
      import('./pages/entreprise-messages/entreprise-messages').then(
        (m) => m.EntrepriseMessages
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'entreprise/profil',
    loadComponent: () =>
      import('./pages/entreprise-profil/entreprise-profil').then((m) => m.EntrepriseProfil),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'entreprise/parametres',
    loadComponent: () =>
      import('./pages/entreprise-parametres/entreprise-parametres').then(
        (m) => m.EntrepriseParametres
      ),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['entreprise'] },
  },
  {
    path: 'admin/dashboard',
    loadComponent: () =>
      import('./pages/dashboard-admin/dashboard-admin').then((m) => m.DashboardAdmin),
    canActivate: [adminAuthGuard],
  },
  {
    path: 'admin/offres',
    loadComponent: () => import('./pages/admin-offres/admin-offres').then((m) => m.AdminOffres),
    canActivate: [adminAuthGuard],
  },
  {
    path: 'admin/users',
    loadComponent: () => import('./pages/admin-users/admin-users').then((m) => m.AdminUsers),
    canActivate: [adminAuthGuard],
  },
  {
    path: 'admin/candidatures',
    loadComponent: () =>
      import('./pages/admin-candidatures/admin-candidatures').then((m) => m.AdminCandidatures),
    canActivate: [adminAuthGuard],
  },
  {
    path: 'admin/messages/:id',
    loadComponent: () =>
      import('./pages/admin-messages/admin-messages').then((m) => m.AdminMessages),
    canActivate: [adminAuthGuard],
  },
  {
    path: 'admin/parametres',
    loadComponent: () =>
      import('./pages/admin-parametres/admin-parametres').then((m) => m.AdminParametres),
    canActivate: [adminAuthGuard],
  },
  {
    path: 'admin/moderation',
    loadComponent: () =>
      import('./pages/admin-moderation/admin-moderation.component').then((m) => m.AdminModerationComponent),
    canActivate: [adminAuthGuard],
  },
  {
    path: 'admin/moderation/reports/:id',
    loadComponent: () =>
      import('./pages/admin-moderation/report-detail/report-detail').then((m) => m.ReportDetailComponent),
    canActivate: [adminAuthGuard],
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then(m => m.NotFoundComponent),
  },
];
