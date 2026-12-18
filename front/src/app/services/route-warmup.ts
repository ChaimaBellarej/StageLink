import { Injectable, inject } from '@angular/core';
import { AuthService, UserRole } from './auth';

type ChunkLoader = () => Promise<unknown>;

@Injectable({ providedIn: 'root' })
export class RouteWarmupService {
  private authService = inject(AuthService);

  private readonly warmedRoles = new Set<UserRole>();
  private readonly scheduledRoles = new Set<UserRole>();

  warmCurrentUserRoutes(): void {
    this.warmRoutesForRole(this.authService.getRole());
  }

  warmRoutesForRole(role: UserRole | null): void {
    if (!role || typeof window === 'undefined') {
      return;
    }

    if (this.warmedRoles.has(role) || this.scheduledRoles.has(role)) {
      return;
    }

    this.scheduledRoles.add(role);

    const runWarmup = () => {
      const loaders = this.getLoadersForRole(role);

      void Promise.allSettled(loaders.map((loader) => loader())).finally(() => {
        this.scheduledRoles.delete(role);
        this.warmedRoles.add(role);
      });
    };

    const requestIdle = (window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
    }).requestIdleCallback;

    if (typeof requestIdle === 'function') {
      requestIdle(runWarmup, { timeout: 2000 });
      return;
    }

    window.setTimeout(runWarmup, 800);
  }

  private getLoadersForRole(role: UserRole): ChunkLoader[] {
    const shared: ChunkLoader[] = [
      () => import('../pages/offres-list/offres-list'),
      () => import('../pages/offre-detail/offre-detail'),
    ];

    switch (role) {
      case 'etudiant':
        return [
          ...shared,
          () => import('../pages/etudiant-candidatures/etudiant-candidatures'),
          () => import('../pages/etudiant-messages/etudiant-messages'),
          () => import('../pages/etudiant-skill-gap/etudiant-skill-gap'),
          () => import('../pages/etudiant-profil/etudiant-profil'),
          () => import('../pages/etudiant-cv/etudiant-cv'),
        ];
      case 'entreprise':
        return [
          ...shared,
          () => import('../pages/entreprise-offres/entreprise-offres'),
          () => import('../pages/entreprise-candidatures/entreprise-candidatures'),
          () => import('../pages/entreprise-messages/entreprise-messages'),
          () => import('../pages/entreprise-profil/entreprise-profil'),
          () => import('../pages/offre-create/offre-create'),
        ];
      case 'admin':
        return [
          () => import('../pages/admin-offres/admin-offres'),
          () => import('../pages/admin-users/admin-users'),
          () => import('../pages/admin-candidatures/admin-candidatures'),
          () => import('../pages/admin-parametres/admin-parametres'),
        ];
      default:
        return shared;
    }
  }
}
