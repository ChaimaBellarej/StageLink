import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService, AuthUser, ProfileUpdateData } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

type ProfileForm = ProfileUpdateData & {
  university: string;
  level: string;
  field_of_study: string;
  city: string;
  phone: string;
  bio: string;
};

@Component({
  selector: 'app-etudiant-profil-edit',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StudentTopbarComponent],
  templateUrl: './etudiant-profil-edit.html',
  styleUrls: ['./etudiant-profil-edit.css', '../../shared/student-sidebar.css']
})
export class EtudiantProfilEdit implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  public unreadMessages = inject(UnreadMessagesService);

  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  loading = true;
  saving = false;
  photoSaving = false;
  saveDone = false;
  success = '';
  error = '';
  profilePhotoUrl: string | null = null;

  form: ProfileForm = this.emptyForm();

  get profileCompletion(): number {
    let score = 0;
    if (this.form.name) score += 15;
    if (this.form.email) score += 10;
    if (this.form.bio) score += 15;
    if (this.form.university) score += 15;
    if (this.form.level) score += 10;
    if (this.form.field_of_study) score += 10;
    if (this.form.city) score += 10;
    if (this.form.phone) score += 10;
    if (this.profilePhotoUrl) score += 15;

    return score;
  }

  get academicCount(): number {
    return [this.form.university, this.form.level, this.form.field_of_study].filter(Boolean).length;
  }

  get contactCount(): number {
    return [this.form.email, this.form.phone, this.form.city].filter(Boolean).length;
  }

  ngOnInit(): void {
    this.unreadMessages.init('etudiant');
    this.loadProfileFromSession();
    this.loadProfile();
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  openMobileSidebar(): void {
    this.mobileSidebarOpen = true;
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen = false;
  }

  loadProfile(): void {
    const hasLocalProfile = this.form.name.trim() !== '' || this.form.email.trim() !== '';

    this.loading = !hasLocalProfile;
    this.error = '';
    this.success = '';

    this.authService.fetchCurrentUser().subscribe({
      next: (user) => {
        this.fillForm(user);
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Impossible de charger votre profil.';
        this.loading = false;
      }
    });
  }

  saveProfile(): void {
    this.saving = true;
    this.saveDone = false;
    this.error = '';
    this.success = '';

    const payload: ProfileUpdateData = {
      name: this.form.name.trim(),
      email: this.form.email.trim(),
      university: this.emptyToNull(this.form.university),
      level: this.emptyToNull(this.form.level),
      field_of_study: this.emptyToNull(this.form.field_of_study),
      city: this.emptyToNull(this.form.city),
      phone: this.emptyToNull(this.form.phone),
      bio: this.emptyToNull(this.form.bio),
    };

    if (this.form.password) {
      payload.current_password = this.form.current_password;
      payload.password = this.form.password;
      payload.password_confirmation = this.form.password_confirmation;
    }

    this.authService.updateProfile(payload).pipe(
      finalize(() => {
        this.saving = false;
      })
    ).subscribe({
      next: (response) => {
        this.fillForm(response.user);
        this.success = response.message ?? 'Profil mis a jour avec succes.';
        this.saveDone = true;

        setTimeout(() => {
          this.saveDone = false;
        }, 4000);
      },
      error: (err) => {
        this.error = this.getErrorMessage(err);
        this.saveDone = false;
      }
    });
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    this.photoSaving = true;
    this.error = '';
    this.success = '';

    this.authService.uploadProfilePhoto(file).subscribe({
      next: (response) => {
        this.fillForm(response.user);
        this.success = response.message ?? 'Photo mise a jour avec succes.';
        this.photoSaving = false;
        input.value = '';
      },
      error: (err) => {
        this.error = this.getErrorMessage(err);
        this.photoSaving = false;
        input.value = '';
      }
    });
  }

  logout(): void {
    const token = this.authService.getToken();

    this.authService.clearSession();
    void this.router.navigate(['/login']);

    this.authService.logout(token).subscribe({
      next: () => {},
      error: () => {}
    });
  }

  getInitials(): string {
    return this.form.name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ET';
  }

  private loadProfileFromSession(): void {
    const user = this.authService.getCurrentUser();

    if (!user) {
      return;
    }

    this.fillForm(user);
    this.loading = false;
  }

  private fillForm(user: AuthUser): void {
    this.form = {
      name: user.name ?? '',
      email: user.email ?? '',
      university: user.university ?? '',
      level: user.level ?? '',
      field_of_study: user.field_of_study ?? '',
      city: user.city ?? '',
      phone: user.phone ?? '',
      bio: user.bio ?? '',
      current_password: '',
      password: '',
      password_confirmation: '',
    };
    this.profilePhotoUrl = user.profile_photo_url ?? null;
  }

  private emptyForm(): ProfileForm {
    return {
      name: '',
      email: '',
      university: '',
      level: '',
      field_of_study: '',
      city: '',
      phone: '',
      bio: '',
      current_password: '',
      password: '',
      password_confirmation: '',
    };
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

    return err.error?.message ?? 'Impossible de mettre a jour votre profil.';
  }
}
