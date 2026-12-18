import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, LoginData } from '../../services/auth';
import { RouteWarmupService } from '../../services/route-warmup';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.css'
})
export class AdminLogin {
  readonly preview = location.hostname.endsWith('.github.io');
  private authService = inject(AuthService);
  private router      = inject(Router);
  private destroyRef  = inject(DestroyRef);
  private routeWarmup = inject(RouteWarmupService);

  form: LoginData = { email: '', password: '' };
  error       = '';
  loading     = false;
  showPassword = false;
  rememberMe  = false;

  login(): void {
    this.error   = '';
    this.loading = true;

    this.authService.adminLogin(this.form).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (response) => {
        this.loading = false;
        this.routeWarmup.warmRoutesForRole(response.user.role);
        void this.router.navigate([this.authService.getDashboardRoute(response.user.role)]);
      },
      error: (err) => {
        if (err.name === 'TimeoutError') {
          this.error = 'Le backend Laravel ne répond pas. Relance php artisan serve puis ng serve.';
        } else if (typeof err.error === 'string' && err.error.includes('Cannot POST /api/admin/login')) {
          this.error = 'Le proxy Angular ne répond pas. Relance ng serve.';
        } else if (err.error?.errors) {
          this.error = Object.values(err.error.errors as Record<string, string[]>)
            .flat().join(' ');
        } else if (err.error?.message) {
          this.error = err.error.message;
        } else {
          this.error = 'Erreur lors de la connexion administrateur.';
        }
        this.loading = false;
      }
    });
  }
}
