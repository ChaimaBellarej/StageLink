import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { NotificationBellComponent } from '../notification-bell/notification-bell';

@Component({
  selector: 'app-student-topbar',
  standalone: true,
  imports: [CommonModule, NotificationBellComponent],
  templateUrl: './student-topbar.html',
  styleUrls: ['./student-topbar.css'],
})
export class StudentTopbarComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  @Input() currentLabel = '';
  @Input() parentLabel = 'Etudiant';
  @Input() showParentLabel = true;
  @Input() profileName = '';
  @Input() profilePhotoUrl: string | null = null;
  @Output() burgerClick = new EventEmitter<void>();

  avatarMenuOpen = false;

  get displayName(): string {
    return this.profileName?.trim() || 'Etudiant';
  }

  getInitials(): string {
    return this.displayName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ET';
  }

  emitBurgerClick(): void {
    this.burgerClick.emit();
  }

  toggleAvatarMenu(): void {
    this.avatarMenuOpen = !this.avatarMenuOpen;
  }

  goToProfile(): void {
    this.avatarMenuOpen = false;
    void this.router.navigate(['/etudiant/profil']);
  }

  logout(): void {
    const token = this.authService.getToken();

    this.authService.clearSession();
    void this.router.navigate(['/login']);
    this.authService.logout(token).subscribe({
      next: () => {},
      error: () => {},
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && !target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }
  }
}
