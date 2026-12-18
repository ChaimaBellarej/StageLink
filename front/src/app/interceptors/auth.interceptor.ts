import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getToken();
  const isApiRequest =
    request.url.startsWith('/api') || request.url.startsWith('http://127.0.0.1:8000/api');

  const authenticatedRequest =
    token && isApiRequest
      ? request.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`
          }
        })
      : request;

  return next(authenticatedRequest).pipe(
    catchError((error) => {
      if (error.status === 401 && !request.url.includes('/logout')) {
        const role = authService.getRole();
        const currentUrl = router.url ?? '';
        const currentPath = currentUrl.split('?')[0] || '/';
        const isPublicRoute =
          currentPath === '/' ||
          currentPath === '/login' ||
          currentPath === '/forgot-password' ||
          currentPath === '/register' ||
          currentPath === '/admin/login' ||
          currentPath.startsWith('/social-callback');
        const loginRoute = currentPath.startsWith('/admin')
          ? '/admin/login'
          : authService.getLoginRoute(role);

        authService.clearSession();

        if (!isPublicRoute) {
          void router.navigate([loginRoute]);
        }
      }

      return throwError(() => error);
    })
  );
};
