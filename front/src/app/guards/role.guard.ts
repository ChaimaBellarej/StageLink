import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService, UserRole } from '../services/auth';

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const currentRole = authService.getRole();
  const allowedRoles = (route.data['roles'] as UserRole[] | undefined) ?? [];

  if (!currentRole) {
    return router.createUrlTree(['/login']);
  }

  if (allowedRoles.includes(currentRole)) {
    return true;
  }

  return router.createUrlTree([authService.getDashboardRoute(currentRole)]);
};
