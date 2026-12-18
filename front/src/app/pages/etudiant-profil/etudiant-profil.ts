import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService, AuthUser } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

type StudentProfileView = {
  name: string;
  email: string;
  university: string;
  level: string;
  field_of_study: string;
  city: string;
  phone: string;
  bio: string;
};

@Component({
  selector: 'app-etudiant-profil',
  standalone: true,
  imports: [CommonModule, RouterLink, StudentTopbarComponent],
  templateUrl: './etudiant-profil.html',
  styleUrls: ['./etudiant-profil.css', '../../shared/student-sidebar.css']
})
export class EtudiantProfil implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  public unreadMessages = inject(UnreadMessagesService);

  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  loading = true;
  error = '';
  profilePhotoUrl: string | null = null;
  skillsCount = 0;

  form: StudentProfileView = this.emptyForm();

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

  get contactCount(): number {
    return [this.form.email, this.form.phone, this.form.city].filter(Boolean).length;
  }

  get academicCount(): number {
    return [this.form.university, this.form.level, this.form.field_of_study].filter(Boolean).length;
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
    };
    this.profilePhotoUrl = user.profile_photo_url ?? null;
    this.skillsCount = user.skills?.length ?? 0;
  }

  private emptyForm(): StudentProfileView {
    return {
      name: '',
      email: '',
      university: '',
      level: '',
      field_of_study: '',
      city: '',
      phone: '',
      bio: '',
    };
  }
}
