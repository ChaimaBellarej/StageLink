import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth';

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isLoggedIn()) {
    return true;
  }

  const role = authService.getRole();
  if (!role) {
    authService.clearSession();
    return true;
  }

  return router.createUrlTree([authService.getDashboardRoute(role)]);
};
