import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { RouteWarmupService } from '../../services/route-warmup';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
})
export class Login {
  readonly preview = location.hostname.endsWith('.github.io');
  private destroyRef = inject(DestroyRef);
  private routeWarmup = inject(RouteWarmupService);

  showPwd    = false;
  rememberMe = false;
  loading    = false;
  errorMsg   = '';
  touched    = false;

  form = {
    email:    '',
    password: '',
  };

  constructor(
    private router: Router,
    private authService: AuthService
  ) {}

  onSubmit(): void {
    this.touched  = true;
    this.errorMsg = '';

    if (!this.form.email || !this.form.password) {
      this.errorMsg = 'Veuillez remplir tous les champs.';
      return;
    }

    this.loading = true;

    this.authService.login({
      email: this.form.email,
      password: this.form.password,
    }).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (response) => {
        this.loading = false;
        this.routeWarmup.warmRoutesForRole(response.user.role);
        void this.router.navigate([this.authService.getDashboardRoute(response.user.role)]);
      },
      error: (err) => {
        this.loading = false;

        if (err.name === 'TimeoutError') {
          this.errorMsg = 'Le serveur ne repond pas. Verifie que Laravel est lance avec php artisan serve.';
        } else if (err.status === 0) {
          this.errorMsg = 'Impossible de contacter Laravel. Relance php artisan serve et ng serve.';
        } else if (err.status === 403) {
          this.errorMsg = err.error?.message ?? 'Ce compte ne peut pas se connecter depuis cette page.';
        } else if (err.error?.errors) {
          this.errorMsg = Object.values(err.error.errors as Record<string, string[]>)
            .flat()
            .join(' ');
        } else if (err.error?.message) {
          this.errorMsg = err.error.message;
        } else {
          this.errorMsg = 'Email ou mot de passe incorrect.';
        }
      }
    });
  }

  loginWith(provider: string): void {
    const apiUrl = 'http://localhost:8000'; // Or use environment.apiUrl
    window.location.href = `${apiUrl}/auth/${provider}/redirect`;
  }
}
