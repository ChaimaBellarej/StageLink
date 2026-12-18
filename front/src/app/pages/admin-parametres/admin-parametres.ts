import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { AdminSidebar } from '../../components/admin-sidebar/admin-sidebar';

@Component({
  selector: 'app-admin-parametres',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminSidebar],
  templateUrl: './admin-parametres.html',
  styleUrl: './admin-parametres.css'
})
export class AdminParametres implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);

  public user: any = null;
  public saving = false;
  public success = '';
  public error = '';

  public form = {
    name: '',
    email: '',
    current_password: '',
    password: '',
    password_confirmation: ''
  };

  ngOnInit(): void {
    this.user = this.authService.getCurrentUser();
    if (this.user) {
      this.form.name = this.user.name;
      this.form.email = this.user.email;
    }
    this.changeDetector.detectChanges();
  }

  saveSettings(): void {
    this.saving = true;
    this.success = '';
    this.error = '';

    const payload: any = {
      name: this.form.name,
      email: this.form.email
    };

    if (this.form.password) {
      if (this.form.password !== this.form.password_confirmation) {
        this.error = 'Les mots de passe ne correspondent pas.';
        this.saving = false;
        this.changeDetector.detectChanges();
        return;
      }
      payload.password = this.form.password;
      payload.password_confirmation = this.form.password_confirmation;
      payload.current_password = this.form.current_password;
    }

    this.authService.updateProfile(payload).subscribe({
      next: (response) => {
        this.success = 'Profil admin mis à jour avec succès !';
        this.saving = false;
        this.form.current_password = '';
        this.form.password = '';
        this.form.password_confirmation = '';
        this.changeDetector.detectChanges();
        setTimeout(() => {
          this.success = '';
          this.changeDetector.detectChanges();
        }, 4000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Erreur lors de la mise à jour.';
        this.saving = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  logout(): void {
    this.authService.clearSession();
    void this.router.navigate(['/admin/login']);
  }
}
