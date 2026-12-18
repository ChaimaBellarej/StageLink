import { ChangeDetectorRef, Component, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { FollowService, FollowedEntreprise } from '../../services/follow';
import { FollowButtonComponent } from '../../components/follow-button/follow-button';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { AuthService, AuthUser, Competence } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

@Component({
  selector: 'app-etudiant-entreprises-suivies',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, FollowButtonComponent, NotificationBellComponent, StudentTopbarComponent],
  templateUrl: './etudiant-entreprises-suivies.html',
  styleUrls: ['./etudiant-entreprises-suivies.css', '../../shared/student-sidebar.css']
})
export class EtudiantEntreprisesSuivies implements OnInit {
  private followService = inject(FollowService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  avatarMenuOpen = false;

  companies: FollowedEntreprise[] = [];
  filters: any = { industries: [] };
  
  loading = true;
  searchTerm = '';
  selectedIndustry = '';
  currentPage = 1;
  lastPage = 1;
  total = 0;

  student = {
    name: 'Étudiant',
    profilePhotoUrl: null as string | null,
    initials: 'ET',
    profileScore: 0
  };

  private searchSubject = new Subject<string>();

  ngOnInit() {
    this.unreadMessages.init('etudiant');
    this.loadUserFromSession();
    this.loadDashboardData(); // To get the profile score
    this.loadCompanies();

    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(() => {
      this.currentPage = 1;
      this.loadCompanies();
    });
  }

  private loadUserFromSession(): void {
    const user = this.authService.getCurrentUser();
    if (user) {
      this.student = {
        ...this.student,
        name: user.name,
        profilePhotoUrl: user.profile_photo_url ?? null,
        initials: this.getInitials(user.name)
      };
    }
  }

  private loadDashboardData(): void {
    this.authService.getEtudiantDashboard().subscribe({
      next: (response) => {
        const stats = response.stats ?? {};
        const competences = response.competences ?? [];
        this.student.profileScore = Number(stats['profile_score'] ?? this.calculateProfileScore(response.user, competences.length));
        this.changeDetector.detectChanges();
      }
    });
  }

  public getInitials(name?: string): string {
    const val = name || this.student.name;
    return val.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) || 'ET';
  }

  onSearchChange(term: string) {
    this.searchSubject.next(term);
  }

  onFilterChange() {
    this.currentPage = 1;
    this.loadCompanies();
  }

  loadCompanies(page = this.currentPage) {
    this.loading = true;
    const params: any = { page };
    if (this.searchTerm) params.search = this.searchTerm;
    if (this.selectedIndustry) params.industry = this.selectedIndustry;

    this.followService.getFollowedEntreprises(params).subscribe({
      next: (res: any) => {
        this.companies = res.data.data;
        this.filters = res.filters;
        this.currentPage = res.data.current_page;
        this.lastPage = res.data.last_page;
        this.total = res.data.total;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  onFollowStatusChanged(status: boolean, id: number) {
    if (!status) {
      this.companies = this.companies.filter(c => c.id !== id);
      this.total--;
      this.changeDetector.detectChanges();
    }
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
  }

  goToProfile(): void {
    this.avatarMenuOpen = false;
    void this.router.navigate(['/etudiant/profil']);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target && !target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }
  }

  logout(): void {
    const token = this.authService.getToken();
    this.authService.clearSession();
    void this.router.navigate(['/login']);
    this.authService.logout(token).subscribe();
  }

  private calculateProfileScore(user: AuthUser, competenceCount: number): number {
    let score = 20;
    const optionalFields = [user.university, user.level, user.bio, user.profile_photo_url];
    optionalFields.forEach(field => { if (field) score += 10; });
    score += Math.min(competenceCount * 8, 40);
    return Math.min(score, 100);
  }

  @HostListener('window:resize')
  onResize(): void {
    if (window.innerWidth > 1024 && this.mobileSidebarOpen) {
      this.closeMobileSidebar();
    }
  }
}
