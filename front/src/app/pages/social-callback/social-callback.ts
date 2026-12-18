import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-social-callback',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="callback-container">
      <div class="loader-box">
        <i class="fas fa-circle-notch fa-spin"></i>
        <p>Finalisation de la connexion...</p>
      </div>
    </div>
  `,
  styles: [`
    .callback-container {
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f8fafc;
    }
    .loader-box {
      text-align: center;
      color: #853953;
    }
    .loader-box i {
      font-size: 3rem;
      margin-bottom: 1rem;
    }
    .loader-box p {
      font-weight: 600;
      font-size: 1.1rem;
    }
  `]
})
export class SocialCallbackComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(AuthService);

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const token = params['token'];
      const role = params['role'];

      if (token && role) {
        this.authService.handleSocialLogin(token).subscribe({
          next: (user) => {
            void this.router.navigate([this.authService.getDashboardRoute(user.role)]);
          },
          error: (err) => {
            console.error('Erreur lors du chargement du profil social:', err);
            this.authService.clearSession();
            void this.router.navigate(['/login'], { queryParams: { error: 'social_auth_failed' } });
          }
        });
      } else {
        // Error case
        void this.router.navigate(['/login'], { queryParams: { error: 'social_auth_failed' } });
      }
    });
  }
}
