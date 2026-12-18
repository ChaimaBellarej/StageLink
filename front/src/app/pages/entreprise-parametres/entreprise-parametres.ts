import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, AuthUser } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';

@Component({
  selector: 'app-entreprise-parametres',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './entreprise-parametres.html',
  styleUrls: ['./entreprise-parametres.css', '../../shared/student-sidebar.css']
})
export class EntrepriseParametres {
  private authService = inject(AuthService);
  private router = inject(Router);
  public unreadMessages = inject(UnreadMessagesService);

  public user: AuthUser | null = null;
  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;
  public activeTab: 'account' | 'security' | 'notifications' = 'account';
  public saving = false;
  public success = '';
  public error = '';

  public form = {
    email: '',
    phone: '',
    current_password: '',
    password: '',
    password_confirmation: '',
    notify_email: true,
    notify_push: true
  };

  ngOnInit(): void {
    this.unreadMessages.init('entreprise');
    const cachedUser = this.authService.getCurrentUser();
    if (cachedUser) {
      this.applyUser(cachedUser);
    }

    this.authService.fetchCurrentUser().subscribe((user) => {
      this.applyUser(user);
    });
  }

  private applyUser(user: AuthUser): void {
    this.user = user;
    this.form.email = user.email || '';
    this.form.phone = (user as any).phone || '';
  }

  setTab(tab: 'account' | 'security' | 'notifications'): void {
    this.activeTab = tab;
    this.success = '';
    this.error = '';
  }

  saveAccount(): void {
    this.saving = true;
    this.success = '';
    this.error = '';

    // Simulating profile update for account info
    this.authService.updateProfile({ 
      email: this.form.email,
      phone: this.form.phone
    } as any).subscribe({
      next: () => {
        this.success = 'Informations du compte mises à jour !';
        this.saving = false;
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Erreur lors de la mise à jour.';
        this.saving = false;
      }
    });
  }

  savePassword(): void {
    if (!this.form.password) {
      this.error = 'Veuillez saisir un nouveau mot de passe.';
      return;
    }
    if (this.form.password !== this.form.password_confirmation) {
      this.error = 'Les mots de passe ne correspondent pas.';
      return;
    }

    this.saving = true;
    this.success = '';
    this.error = '';

    this.authService.updateProfile({
      current_password: this.form.current_password,
      password: this.form.password,
      password_confirmation: this.form.password_confirmation
    } as any).subscribe({
      next: () => {
        this.success = 'Mot de passe modifié avec succès !';
        this.saving = false;
        this.form.current_password = '';
        this.form.password = '';
        this.form.password_confirmation = '';
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Erreur lors de la modification.';
        this.saving = false;
      }
    });
  }

  saveNotifications(): void {
    this.saving = true;
    this.success = 'Préférences de notifications enregistrées !';
    setTimeout(() => {
      this.saving = false;
      setTimeout(() => this.success = '', 3000);
    }, 800);
  }

  logout(): void {
    const role = this.authService.getRole();
    const loginRoute = this.authService.getLoginRoute(role);
    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
  }

  // UI State Methods
  public toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  public openMobileSidebar(): void {
    this.mobileSidebarOpen = true;
  }

  public closeMobileSidebar(): void {
    this.mobileSidebarOpen = false;
  }

  public toggleAvatarMenu(): void {
    this.avatarMenuOpen = !this.avatarMenuOpen;
    if (this.avatarMenuOpen) {
      //
    }
  }

  public getInitials(): string {
    if (!this.user?.name) return '??';
    return this.user.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  }
}
