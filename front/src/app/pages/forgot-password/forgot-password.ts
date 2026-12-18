import { CommonModule, DOCUMENT } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, OnDestroy, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AuthService,
  ForgotPasswordRequestResponse,
  ForgotPasswordVerifyResponse,
} from '../../services/auth';

type ForgotPasswordStep = 1 | 2 | 3 | 4;

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrls: ['./forgot-password.css'],
})
export class ForgotPassword implements OnDestroy {
  readonly preview = location.hostname.endsWith('.github.io');
  private destroyRef = inject(DestroyRef);
  private document = inject(DOCUMENT);
  private cdr = inject(ChangeDetectorRef);

  step: ForgotPasswordStep = 1;
  loading = false;
  errorMsg = '';
  successMsg = '';
  showPassword = false;
  showPasswordConfirmation = false;
  otpExpiresInMinutes = 15;
  resendCooldown = 0;
  private resendIntervalId: ReturnType<typeof setInterval> | null = null;
  private redirectIntervalId: ReturnType<typeof setInterval> | null = null;
  private resetToken = '';
  redirectCountdown = 4;

  form = {
    email: '',
    code: '',
    password: '',
    password_confirmation: '',
  };

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
  ) {}

  ngOnDestroy(): void {
    this.clearResendTimer();
    this.clearRedirectTimer();
  }

  submitEmail(): void {
    this.errorMsg = '';
    this.successMsg = '';

    if (!this.form.email.trim()) {
      this.errorMsg = 'Veuillez saisir votre adresse email.';
      return;
    }

    this.loading = true;

    this.authService.requestPasswordResetCode(this.normalizedEmail())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.applyRequestResponse(response);
          this.successMsg = response.message;
          this.goToStep(2);
        },
        error: (error) => {
          this.errorMsg = this.extractError(error, 'Impossible d envoyer le code pour le moment.');
        },
      });
  }

  submitCode(): void {
    this.errorMsg = '';
    this.successMsg = '';

    if (!/^\d{6}$/.test(this.form.code.trim())) {
      this.errorMsg = 'Veuillez saisir un code de verification a 6 chiffres.';
      return;
    }

    this.loading = true;

    this.authService.verifyPasswordResetCode(this.normalizedEmail(), this.form.code.trim())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.applyVerifyResponse(response);
          this.clearResendTimer();
          this.successMsg = response.message;
          this.goToStep(3);
        },
        error: (error) => {
          this.errorMsg = this.extractError(error, 'Le code est invalide ou expire.');
        },
      });
  }

  resendCode(): void {
    if (this.resendCooldown > 0 || this.loading) {
      return;
    }

    this.errorMsg = '';
    this.successMsg = '';
    this.loading = true;

    this.authService.resendPasswordResetCode(this.normalizedEmail())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.applyRequestResponse(response);
          this.form.code = '';
          this.successMsg = 'Un nouveau code a ete envoye a votre adresse email.';
        },
        error: (error) => {
          this.errorMsg = this.extractError(error, 'Impossible de renvoyer le code pour le moment.');
        },
      });
  }

  submitPassword(): void {
    this.errorMsg = '';
    this.successMsg = '';

    if (!this.form.password || !this.form.password_confirmation) {
      this.errorMsg = 'Veuillez remplir les deux champs de mot de passe.';
      return;
    }

    if (this.form.password.length < 8) {
      this.errorMsg = 'Le mot de passe doit contenir au moins 8 caracteres.';
      return;
    }

    if (this.form.password !== this.form.password_confirmation) {
      this.errorMsg = 'Les mots de passe ne correspondent pas.';
      return;
    }

    if (!this.resetToken) {
      this.errorMsg = 'La verification n est plus valide. Recommencez la procedure.';
      this.step = 1;
      return;
    }

    this.loading = true;

    this.authService.resetPassword(
      this.normalizedEmail(),
      this.resetToken,
      this.form.password,
      this.form.password_confirmation,
    )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.successMsg = response.message;
          this.clearResendTimer();
          this.goToStep(4);
          this.startRedirectCountdown();
        },
        error: (error) => {
          this.errorMsg = this.extractError(error, 'Impossible de mettre a jour le mot de passe.');
        },
      });
  }

  backToEmailStep(): void {
    this.errorMsg = '';
    this.successMsg = '';
    this.form.code = '';
    this.form.password = '';
    this.form.password_confirmation = '';
    this.resetToken = '';
    this.clearResendTimer();
    this.goToStep(1);
  }

  get canResend(): boolean {
    return this.resendCooldown <= 0 && !this.loading;
  }

  private applyRequestResponse(response: ForgotPasswordRequestResponse): void {
    this.otpExpiresInMinutes = response.expires_in_minutes;
    this.startResendCountdown(response.resend_available_in_seconds);
  }

  private applyVerifyResponse(response: ForgotPasswordVerifyResponse): void {
    this.resetToken = response.reset_token;
  }

  private goToStep(step: ForgotPasswordStep): void {
    this.step = step;
    this.cdr.detectChanges();

    requestAnimationFrame(() => {
      this.scrollFormTop();
      this.focusStepField(step);
    });
  }

  private normalizedEmail(): string {
    return this.form.email.trim().toLowerCase();
  }

  private startResendCountdown(seconds: number): void {
    this.clearResendTimer();
    this.resendCooldown = Math.max(seconds, 0);

    if (this.resendCooldown <= 0) {
      return;
    }

    this.resendIntervalId = setInterval(() => {
      if (this.resendCooldown <= 1) {
        this.resendCooldown = 0;
        this.clearResendTimer();
        return;
      }

      this.resendCooldown -= 1;
    }, 1000);
  }

  private startRedirectCountdown(): void {
    this.clearRedirectTimer();
    this.redirectCountdown = 4;

    this.redirectIntervalId = setInterval(() => {
      if (this.redirectCountdown <= 1) {
        this.clearRedirectTimer();
        void this.router.navigate(['/login']);
        return;
      }

      this.redirectCountdown -= 1;
    }, 1000);
  }

  private clearResendTimer(): void {
    if (this.resendIntervalId) {
      clearInterval(this.resendIntervalId);
      this.resendIntervalId = null;
    }
  }

  private clearRedirectTimer(): void {
    if (this.redirectIntervalId) {
      clearInterval(this.redirectIntervalId);
      this.redirectIntervalId = null;
    }
  }

  private scrollFormTop(): void {
    const target = this.document.querySelector('.fp-form-wrap') as HTMLElement | null;

    target?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
      inline: 'nearest',
    });
  }

  private focusStepField(step: ForgotPasswordStep): void {
    const selector =
      step === 2
        ? 'input[name="code"]'
        : step === 3
          ? 'input[name="password"]'
          : step === 1
            ? 'input[name="email"]'
            : null;

    if (!selector) {
      return;
    }

    const input = this.document.querySelector(selector) as HTMLInputElement | null;
    input?.focus();
  }

  private extractError(error: any, fallback: string): string {
    if (error?.name === 'TimeoutError') {
      return 'Le serveur ne repond pas. Verifiez que Laravel est lance.';
    }

    if (error?.status === 0) {
      return 'Impossible de contacter le serveur. Verifiez que l API Laravel est disponible.';
    }

    if (error?.error?.errors) {
      return Object.values(error.error.errors as Record<string, string[]>)
        .flat()
        .join(' ');
    }

    return error?.error?.message ?? fallback;
  }
}
