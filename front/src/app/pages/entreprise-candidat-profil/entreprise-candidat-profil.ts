import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, AuthUser, Candidature, EntrepriseCandidateProfileResponse } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';

@Component({
  selector: 'app-entreprise-candidat-profil',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './entreprise-candidat-profil.html',
  styleUrls: ['./entreprise-candidat-profil.css', '../../shared/student-sidebar.css']
})
export class EntrepriseCandidatProfil implements OnInit {
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  loading = true;
  error = '';
  userData: AuthUser | null = null;
  etudiant: AuthUser | null = null;
  candidature: Candidature | null = null;

  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  avatarMenuOpen = false;

  ngOnInit(): void {
    this.unreadMessages.init('entreprise');
    this.loadUser();
    this.route.paramMap.subscribe((params) => {
      const candidatureId = Number(params.get('id'));
      this.loadProfile(candidatureId);
    });
  }

  loadUser(): void {
    const cachedUser = this.authService.getCurrentUser();
    if (cachedUser) {
      this.userData = cachedUser;
      this.changeDetector.detectChanges();
    }

    this.authService.fetchCurrentUser().subscribe({
      next: (user) => {
        this.userData = user;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.changeDetector.detectChanges();
      }
    });
  }

  loadProfile(candidatureId: number): void {
    this.loading = true;
    this.error = '';
    this.etudiant = null;
    this.candidature = null;

    if (!candidatureId) {
      this.error = 'Candidature introuvable.';
      this.loading = false;
      this.changeDetector.detectChanges();
      return;
    }

    this.authService.getEntrepriseCandidatureProfil(candidatureId).subscribe({
      next: (response: EntrepriseCandidateProfileResponse) => {
        this.etudiant = response.etudiant;
        this.candidature = response.candidature;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Impossible de charger le profil de cet etudiant.';
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  openConversation(): void {
    if (this.candidature?.conversation?.id) {
      void this.router.navigate(['/entreprise/messages'], {
        queryParams: { conversation_id: this.candidature.conversation.id }
      });
    }
  }

  getInitials(name?: string): string {
    const targetName = name || this.etudiant?.name || this.userData?.name || 'ET';

    return targetName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

  getSkillCount(): number {
    return this.etudiant?.skills?.length ?? 0;
  }

  hasProfessionalLinks(): boolean {
    return !!(this.etudiant?.linkedin_url || this.etudiant?.github_url || this.etudiant?.portfolio_url);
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

  toggleAvatarMenu(): void {
    this.avatarMenuOpen = !this.avatarMenuOpen;
    if (this.avatarMenuOpen) {
      //
    }
  }

  logout(): void {
    const role = this.authService.getRole();
    const loginRoute = this.authService.getLoginRoute(role);
    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;

    if (!target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }
  }
}
