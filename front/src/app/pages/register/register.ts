import { Component, DestroyRef, OnDestroy, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService, RegisterData } from '../../services/auth';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrls: ['./register.css'],
})
export class Register implements OnDestroy {
  readonly preview = location.hostname.endsWith('.github.io');
  private destroyRef = inject(DestroyRef);

  selectedRole: 'etudiant' | 'entreprise' = 'etudiant';
  showPwd = false;
  showPwd2 = false;
  loading = false;
  errorMsg = '';
  success = false;
  countdown = 3;
  private intervalId: any;

  form = {
    name: '', email: '', password: '', password_confirmation: '',
    // étudiant
    university: '', field_of_study: '', level: '',
    // entreprise
    sector: '', city: '', matricule_fiscale: '',
  };

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    this.route.queryParamMap.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((params) => {
      const roleParam = params.get('role');

      if (roleParam === 'etudiant' || roleParam === 'student') {
        this.selectedRole = 'etudiant';
      }

      if (roleParam === 'entreprise' || roleParam === 'company') {
        this.selectedRole = 'entreprise';
      }
    });
  }

  ngOnDestroy(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }

  // ── Password strength ──────────────────────────────────────────────────────
  get pwdStrength(): number {
    const p = this.form.password;
    if (!p) return 0;
    let score = 0;
    if (p.length >= 8) score += 30;
    if (p.length >= 12) score += 20;
    if (/[A-Z]/.test(p)) score += 15;
    if (/[0-9]/.test(p)) score += 20;
    if (/[^A-Za-z0-9]/.test(p)) score += 15;
    return Math.min(score, 100);
  }
  get pwdLevel(): string {
    const s = this.pwdStrength;
    return s < 40 ? 'weak' : s < 75 ? 'medium' : 'strong';
  }
  get pwdLabel(): string {
    return { weak: 'Faible', medium: 'Moyen', strong: 'Fort' }[this.pwdLevel]!;
  }

  // ── Submit ─────────────────────────────────────────────────────────────────
  onSubmit(): void {
    this.errorMsg = '';

    if (!this.selectedRole) {
      this.errorMsg = 'Veuillez choisir un rôle.'; return;
    }
    if (!this.form.name || !this.form.email || !this.form.password) {
      this.errorMsg = 'Tous les champs obligatoires doivent être remplis.'; return;
    }
    if (this.form.password !== this.form.password_confirmation) {
      this.errorMsg = 'Les mots de passe ne correspondent pas.'; return;
    }
    if (this.pwdStrength < 40) {
      this.errorMsg = 'Mot de passe trop faible.'; return;
    }

    this.loading = true;

    const payload: RegisterData = {
      name: this.form.name.trim(),
      email: this.form.email.trim().toLowerCase(),
      password: this.form.password,
      password_confirmation: this.form.password_confirmation,
      role: this.selectedRole,
      university: this.selectedRole === 'etudiant' ? this.emptyToNull(this.form.university) : null,
      field_of_study: this.selectedRole === 'etudiant' ? this.emptyToNull(this.form.field_of_study) : null,
      level: this.selectedRole === 'etudiant' ? this.emptyToNull(this.form.level) : null,
      city: this.emptyToNull(this.form.city),
      industry: this.selectedRole === 'entreprise' ? this.emptyToNull(this.form.sector) : null,
      matricule_fiscale: this.selectedRole === 'entreprise' ? this.emptyToNull(this.form.matricule_fiscale) : null,
    };

    this.authService.register(payload).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.loading = false;
      })
    ).subscribe({
      next: (response) => {
        const dashboard = this.authService.getDashboardRoute(response.user.role);
        void this.router.navigate([dashboard]);
      },
      error: (err) => {
        this.errorMsg = this.getErrorMessage(err);
      }
    });
  }

  private emptyToNull(value: string | null | undefined): string | null {
    const cleaned = value?.trim() ?? '';

    return cleaned === '' ? null : cleaned;
  }

  private getErrorMessage(err: any): string {
    const errors = err.error?.errors;

    if (errors) {
      const firstKey = Object.keys(errors)[0];
      const firstMessage = errors[firstKey]?.[0];

      if (firstMessage) {
        return firstMessage;
      }
    }

    return err.error?.message ?? 'Impossible de creer le compte pour le moment.';
  }
}
