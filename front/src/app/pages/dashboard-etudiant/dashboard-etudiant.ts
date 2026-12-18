import { ChangeDetectorRef, Component, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  AuthService,
  AuthUser,
  Competence,
  CompetencePayload,
  CompetencePriority,
  DashboardRecentApplication,
  DashboardRecommendedOffer,
} from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';
import { NotificationService, NotificationRecipient } from '../../services/notification.service';
import { FollowService, NetworkActivity } from '../../services/follow';
import { OffreService, Offre } from '../../services/offre';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';

type DashboardSkill = {
  id?: number;
  name: string;
  level: number;
  priority: CompetencePriority;
};

type DashboardOfferCard = {
  id: number;
  title: string;
  company: string;
  city: string;
  type: string;
  score: number;
  initials: string;
  color: string;
  createdAt: string | null;
};

type DashboardApplicationStatus = 'pending' | 'accepted' | 'rejected';

type DashboardApplicationCard = {
  id: number;
  title: string;
  company: string;
  status: DashboardApplicationStatus;
  date: string;
  initials: string;
  color: string;
  match_score?: number;
  createdAt: string | null;
};

type DashboardNotification = {
  message: string;
  time: string;
  read: boolean;
};

@Component({
  selector: 'app-dashboard-etudiant',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NotificationBellComponent],
  templateUrl: './dashboard-etudiant.html',
  styleUrls: ['./dashboard-etudiant.css'],
})
export class DashboardEtudiant implements OnInit {
  public unreadMessages = inject(UnreadMessagesService);
  private notifService = inject(NotificationService);
  private followService = inject(FollowService);

  constructor(
    private authService: AuthService,
    private offreService: OffreService,
    private router: Router,
    private changeDetector: ChangeDetectorRef
  ) {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(query => {
        const normalizedQuery = query.trim();

        if (normalizedQuery.length < 2) {
          this.searchResults = [];
          this.isSearching = false;
          this.changeDetector.detectChanges();
          return of<Offre[]>([]);
        }

        this.isSearching = true;
        this.changeDetector.detectChanges();

        return this.offreService.getOffres().pipe(
          catchError(() => {
            this.searchResults = [];
            this.isSearching = false;
            this.changeDetector.detectChanges();
            return of<Offre[]>([]);
          })
        );
      })
    ).subscribe({
      next: (offres) => {
        const query = this.normalizeSearchTerm(this.searchQuery);

        if (query.length < 2) {
          this.searchResults = [];
          this.isSearching = false;
          this.changeDetector.detectChanges();
          return;
        }

        this.searchResults = offres
          .filter((offre) => this.matchesOfferSearch(offre, query))
          .slice(0, 6);
        this.isSearching = false;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.searchResults = [];
        this.isSearching = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  avatarMenuOpen = false;
  searchQuery = '';
  searchResults: Offre[] = [];
  isSearching = false;
  searchSubject = new Subject<string>();
  dashboardError = '';
  competenceSaving = false;
  networkActivity: NetworkActivity | null = null;

  // Calendar
  readonly dayNames = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  calendarDate = new Date();
  calendarDays: (number | null)[] = [];
  calendarMonth = '';
  calendarYear = 0;

  newCompetence: CompetencePayload = {
    nom: '',
    niveau: 50,
    priorite: 'medium',
  };

  student = {
    name: 'Etudiant',
    level: 'Etudiant',
    university: 'StageLink',
    profileScore: 0,
    profilePhotoUrl: null as string | null,
  };

  today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  stats = {
    avgScore: 0,
    totalApps: 0,
    newOffers: 0,
    badges: 0,
    matchedSkills: 0,
    totalSkills: 5,
    compatibleOffers: 0,
  };

  recommendedOffers: DashboardOfferCard[] = [];
  recentApplications: DashboardApplicationCard[] = [];
  skillGaps: DashboardSkill[] = [];
  notifications: NotificationRecipient[] = [];

  get pendingCount(): number {
    return this.recentApplications.filter((application) => application.status === 'pending').length;
  }

  ngOnInit(): void {
    this.unreadMessages.init('etudiant');
    this.loadUserFromSession();
    this.loadDashboard();
    this.loadNotifications();
    this.loadNetworkActivity();
    this.buildCalendar();
  }

  buildCalendar(): void {
    const year = this.calendarDate.getFullYear();
    const month = this.calendarDate.getMonth();
    this.calendarYear = year;
    this.calendarMonth = new Date(year, month, 1).toLocaleString('fr-FR', { month: 'long' });
    const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    this.calendarDays = Array<number | null>(startOffset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) this.calendarDays.push(d);
    while (this.calendarDays.length % 7 !== 0) this.calendarDays.push(null);
  }

  prevMonth(): void {
    this.calendarDate = new Date(this.calendarDate.getFullYear(), this.calendarDate.getMonth() - 1, 1);
    this.buildCalendar();
  }

  nextMonth(): void {
    this.calendarDate = new Date(this.calendarDate.getFullYear(), this.calendarDate.getMonth() + 1, 1);
    this.buildCalendar();
  }

  isToday(day: number | null): boolean {
    if (!day) return false;
    const now = new Date();
    return day === now.getDate()
      && this.calendarDate.getMonth() === now.getMonth()
      && this.calendarDate.getFullYear() === now.getFullYear();
  }

  loadNetworkActivity() {
    this.followService.getNetworkActivity().subscribe({
      next: (res) => {
        this.networkActivity = res;
        this.changeDetector.detectChanges();
      },
      error: () => {}
    });
  }

  private loadUserFromSession(): void {
    const currentUser = this.authService.getCurrentUser();

    if (!currentUser) {
      return;
    }

    this.student = {
      ...this.student,
      name: currentUser.name,
      level: currentUser.level ?? 'Etudiant',
      university: currentUser.university ?? currentUser.email ?? 'StageLink',
      profilePhotoUrl: currentUser.profile_photo_url ?? null,
    };

    this.changeDetector.markForCheck();
  }

  loadDashboard(): void {
    this.dashboardError = '';

    this.authService.getEtudiantDashboard().subscribe({
      next: (response) => {
        const stats = response.stats ?? {};
        const competences = response.competences ?? [];
        const recommendedOffers = response.recommended_offers ?? [];
        const recentApplications = response.recent_applications ?? [];

        this.student = {
          name: response.user.name,
          level: response.user.level ?? 'Etudiant',
          university: response.user.university ?? response.user.email ?? 'StageLink',
          profileScore: Number(stats['profile_score'] ?? this.calculateProfileScore(response.user, competences.length)),
          profilePhotoUrl: response.user.profile_photo_url ?? null,
        };

        this.stats = {
          avgScore: Number(stats['competence_moyenne'] ?? this.calculateAverageLevel(competences)),
          totalApps: Number(stats['mes_candidatures_total'] ?? 0),
          newOffers: Number(stats['offres_publiees_total'] ?? 0),
          badges: Number(stats['badges_unlocked_total'] ?? 0),
          matchedSkills: Number(stats['competences_total'] ?? competences.length),
          totalSkills: Math.max(Number(stats['competences_total'] ?? competences.length), 5),
          compatibleOffers: Number(stats['compatible_offres_total'] ?? recommendedOffers.length),
        };

        this.skillGaps = competences.map((competence) => this.mapCompetence(competence));
        this.recommendedOffers = recommendedOffers.map((offer) => this.mapRecommendedOffer(offer));
        this.recentApplications = recentApplications.map((application) => this.mapRecentApplication(application));

        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.dashboardError = err.error?.message ?? 'Impossible de charger le dashboard etudiant.';
        this.recommendedOffers = [];
        this.recentApplications = [];
        this.recentApplications = [];
        this.changeDetector.detectChanges();
      }
    });
  }

  loadNotifications(): void {
    this.notifService.getNotifications(1).subscribe({
      next: (res) => {
        this.notifications = res.data.slice(0, 5);
      },
      error: (err) => console.error('Dashboard notifications error:', err)
    });
  }

  addCompetence(): void {
    const nom = this.newCompetence.nom.trim();

    if (!nom) {
      this.dashboardError = 'Entrez le nom de la competence.';
      return;
    }

    this.competenceSaving = true;
    this.dashboardError = '';

    this.authService.addEtudiantCompetence({
      ...this.newCompetence,
      nom,
      niveau: Number(this.newCompetence.niveau),
    }).subscribe({
      next: () => {
        this.newCompetence = {
          nom: '',
          niveau: 50,
          priorite: 'medium',
        };
        this.competenceSaving = false;
        this.loadDashboard();
      },
      error: (err) => {
        this.dashboardError = err.error?.message ?? 'Impossible d ajouter cette competence.';
        this.competenceSaving = false;
      }
    });
  }

  deleteCompetence(skill: DashboardSkill): void {
    if (!skill.id) {
      return;
    }

    this.authService.deleteEtudiantCompetence(skill.id).subscribe({
      next: () => this.loadDashboard(),
      error: (err) => {
        this.dashboardError = err.error?.message ?? 'Impossible de supprimer cette competence.';
      }
    });
  }

  private mapCompetence(competence: Competence): DashboardSkill {
    return {
      id: competence.id,
      name: competence.nom,
      level: competence.niveau,
      priority: competence.priorite,
    };
  }

  private mapRecommendedOffer(offer: DashboardRecommendedOffer): DashboardOfferCard {
    return {
      id: offer.id,
      title: offer.title,
      company: offer.company,
      city: offer.city?.trim() || 'Ville non precisee',
      type: offer.type?.trim() || 'Stage',
      score: Number(offer.score ?? 0),
      initials: this.getCompanyInitials(offer.company),
      color: this.getCompanyColor(offer.company),
      createdAt: offer.created_at ?? null,
    };
  }

  private mapRecentApplication(application: DashboardRecentApplication): DashboardApplicationCard {
    return {
      id: application.id,
      title: application.title,
      company: application.company,
      status: this.normalizeApplicationStatus(application.status),
      date: this.formatShortDate(application.created_at),
      initials: this.getCompanyInitials(application.company),
      color: this.getCompanyColor(application.company),
      match_score: application.match_score,
      createdAt: application.created_at ?? null,
    };
  }

  private buildNotifications(): DashboardNotification[] {
    const notifications: DashboardNotification[] = [];

    const topOffer = this.recommendedOffers[0];
    if (topOffer) {
      notifications.push({
        message: `Nouvelle offre recommandee: ${topOffer.title} chez ${topOffer.company} (${topOffer.score}%)`,
        time: this.formatRelativeTime(topOffer.createdAt),
        read: false,
      });
    }

    this.recentApplications.slice(0, 2).forEach((application) => {
      notifications.push({
        message: this.getApplicationNotificationMessage(application),
        time: this.formatRelativeTime(application.createdAt),
        read: false,
      });
    });

    if (this.stats.badges > 0) {
      notifications.push({
        message: `Vous avez debloque ${this.stats.badges} badge${this.stats.badges > 1 ? 's' : ''} sur StageLink.`,
        time: 'Aujourd hui',
        read: false,
      });
    }

    if (notifications.length === 0) {
      notifications.push({
        message: 'Votre dashboard est a jour.',
        time: 'Maintenant',
        read: false,
      });
    }

    return notifications.slice(0, 4);
  }

  private getApplicationNotificationMessage(application: DashboardApplicationCard): string {
    if (application.status === 'accepted') {
      return `Bonne nouvelle: votre candidature chez ${application.company} a ete acceptee.`;
    }

    if (application.status === 'rejected') {
      return `Votre candidature chez ${application.company} a recu une reponse.`;
    }

    return `Votre candidature chez ${application.company} est toujours en cours.`;
  }

  private normalizeApplicationStatus(status: string): DashboardApplicationStatus {
    if (status === 'acceptee') {
      return 'accepted';
    }

    if (status === 'refusee') {
      return 'rejected';
    }

    return 'pending';
  }

  private formatShortDate(date: string | null | undefined): string {
    if (!date) {
      return 'Recemment';
    }

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Recemment';
    }

    return parsedDate.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
    });
  }

  public formatRelativeTime(date: string | null | undefined): string {
    if (!date) {
      return 'Maintenant';
    }

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Maintenant';
    }

    const diffMs = Date.now() - parsedDate.getTime();
    const diffMinutes = Math.max(1, Math.round(diffMs / 60000));

    if (diffMinutes < 60) {
      return `il y a ${diffMinutes} min`;
    }

    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24) {
      return `il y a ${diffHours} h`;
    }

    const diffDays = Math.round(diffHours / 24);
    if (diffDays <= 7) {
      return `il y a ${diffDays} j`;
    }

    return parsedDate.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
    });
  }

  public getCompanyInitials(company: string): string {
    return company
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST';
  }

  public getCompanyColor(company: string): string {
    const gradients = [
      'linear-gradient(135deg,#853953,#612D53)',
      'linear-gradient(135deg,#612D53,#853953)',
      'linear-gradient(135deg,#1a6b5a,#2a9d7c)',
      'linear-gradient(135deg,#1e40af,#3b82f6)',
      'linear-gradient(135deg,#ea580c,#f97316)',
      'linear-gradient(135deg,#7c3aed,#a855f7)',
    ];

    const hash = company
      .split('')
      .reduce((total, char) => total + char.charCodeAt(0), 0);

    return gradients[hash % gradients.length];
  }

  private calculateAverageLevel(competences: Competence[]): number {
    if (competences.length === 0) {
      return 0;
    }

    const total = competences.reduce((sum, competence) => sum + competence.niveau, 0);

    return Math.round(total / competences.length);
  }

  private calculateProfileScore(user: AuthUser, competenceCount: number): number {
    let score = 20;

    const optionalFields = [
      user.university,
      user.level,
      user.field_of_study,
      user.city,
      user.phone,
      user.bio,
      user.linkedin_url,
      user.github_url,
      user.portfolio_url,
    ];

    optionalFields.forEach((field) => {
      if (field) {
        score += 7;
      }
    });

    if (user.profile_photo_url) {
      score += 8;
    }

    if (user.cv_url) {
      score += 9;
    }

    score += Math.min(20, competenceCount * 4);

    return Math.min(100, score);
  }

  getInitials(): string {
    return this.student.name
      .split(' ')
      .filter(Boolean)
      .map((word) => word[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ET';
  }

  getCircleOffset(): number {
    const circumference = 314;
    return circumference - (circumference * this.stats.avgScore) / 100;
  }

  getScoreClass(score: number): string {
    if (score >= 85) {
      return 'score-high';
    }

    if (score >= 70) {
      return 'score-medium';
    }

    return 'score-low';
  }

  getStatusIcon(status: string): string {
    const icons: Record<string, string> = {
      pending: 'fa-solid fa-clock',
      accepted: 'fa-solid fa-check',
      rejected: 'fa-solid fa-xmark',
    };

    return icons[status] ?? 'fa-solid fa-circle';
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      pending: 'En attente',
      accepted: 'Acceptee',
      rejected: 'Refusee',
    };

    return labels[status] ?? status;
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
    if (target && !target.closest('.ds-search')) {
      this.searchResults = [];
    }
  }

  onSearchChange(): void {
    if (this.searchQuery.trim().length < 2) {
      this.searchResults = [];
      this.isSearching = false;
      this.changeDetector.detectChanges();
    }

    this.searchSubject.next(this.searchQuery);
  }

  openFirstSearchResult(event?: Event): void {
    event?.preventDefault();

    if (this.searchResults.length > 0) {
      this.selectSearchResult(this.searchResults[0]);
      return;
    }

    const query = this.searchQuery.trim();

    if (query.length < 2) {
      return;
    }

    this.searchResults = [];
    void this.router.navigate(['/offres'], {
      queryParams: { search: query },
    });
  }

  selectSearchResult(result: Offre): void {
    this.searchResults = [];
    this.searchQuery = '';
    void this.router.navigate(['/offres', result.id]);
  }

  logout(): void {
    const token = this.authService.getToken();
    this.avatarMenuOpen = false;

    this.authService.clearSession();
    void this.router.navigate(['/login']);

    this.authService.logout(token).subscribe({
      next: () => {},
      error: () => {}
    });
  }

  private matchesOfferSearch(offre: Offre, query: string): boolean {
    const searchableParts = [
      offre.titre,
      offre.description,
      offre.entreprise?.name,
      offre.lieu,
      offre.type_stage,
      ...(offre.competences ?? []),
      ...(offre.competences_requises?.map((skill) => skill.nom) ?? []),
      ...(offre.matched_skills ?? []),
    ];

    return searchableParts.some((value) => this.normalizeSearchTerm(value).includes(query));
  }

  private normalizeSearchTerm(value: string | null | undefined): string {
    return (value ?? '').toLowerCase().trim();
  }
}
