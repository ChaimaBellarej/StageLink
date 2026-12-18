import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth';

/**
 * AdminAuthGuard — protège toutes les routes /admin/*
 * Redirige vers /admin/login si non connecté ou si le rôle n'est pas 'admin'.
 */
export const adminAuthGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isLoggedIn()) {
    return router.createUrlTree(['/admin/login']);
  }

  if (authService.getRole() !== 'admin') {
    // Redirige vers le dashboard approprié si l'utilisateur est connecté mais n'est pas admin
    const role = authService.getRole();
    return router.createUrlTree([authService.getDashboardRoute(role)]);
  }

  return true;
};
