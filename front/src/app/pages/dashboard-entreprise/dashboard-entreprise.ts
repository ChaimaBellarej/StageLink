import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, HostListener, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, DashboardResponse } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';
import { Subject, debounceTime, distinctUntilChanged, forkJoin } from 'rxjs';
import { OffreService, Offre } from '../../services/offre';
import { CandidatureService, Candidature } from '../../services/candidature';

import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-dashboard-entreprise',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, NotificationBellComponent, FormsModule],
  templateUrl: './dashboard-entreprise.html',
  styleUrls: ['./dashboard-entreprise.css', '../../shared/student-sidebar.css']
})
export class DashboardEntreprise implements OnInit {
  private authService = inject(AuthService);
  private offreService = inject(OffreService);
  private candidatureService = inject(CandidatureService);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  public data: DashboardResponse | null = null;
  public error = '';
  public loading = true;

  @ViewChild('statsChart') statsChart!: ElementRef<HTMLCanvasElement>;
  public chart: Chart | null = null;

  // UI State
  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;

  // Search State
  public searchQuery = '';
  public searchResults: any[] = [];
  public isSearching = false;
  private searchSubject = new Subject<string>();

  // Calendar
  readonly dayNames = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  calendarDate = new Date();
  calendarDays: (number | null)[] = [];
  calendarMonth = '';
  calendarYear = 0;

  public today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  ngOnInit(): void {
    this.unreadMessages.init('entreprise');
    const cachedUser = this.authService.getCurrentUser();
    if (cachedUser) {
      this.data = {
        message: '',
        user: cachedUser,
        role: 'entreprise',
        stats: this.data?.stats ?? {},
      };
    }
    this.loadDashboard();
    this.initSearch();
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
    for (let d = 1; d <= daysInMonth; d++) {
      this.calendarDays.push(d);
    }
    while (this.calendarDays.length % 7 !== 0) {
      this.calendarDays.push(null);
    }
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
    if (!day) {
      return false;
    }

    const now = new Date();
    return day === now.getDate()
      && this.calendarDate.getMonth() === now.getMonth()
      && this.calendarDate.getFullYear() === now.getFullYear();
  }

  private initSearch(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(query => {
      if (query.length < 2) {
        this.searchResults = [];
        this.isSearching = false;
        return;
      }
      this.performSearch(query);
    });
  }

  private performSearch(query: string): void {
    this.isSearching = true;
    const term = this.normalizeSearchTerm(query);

    forkJoin({
      offres: this.offreService.getEntrepriseOffres(),
      candidatures: this.candidatureService.getEntrepriseCandidatures()
    }).subscribe({
      next: ({ offres, candidatures }) => {
        const filteredOffres = offres
          .filter((offre) => this.matchesEntrepriseOffreSearch(offre, term))
          .map((offre) => ({ ...offre, searchType: 'offre' }));

        const filteredCandidatures = candidatures
          .filter((candidature) => this.matchesEntrepriseCandidatureSearch(candidature, term))
          .map((candidature) => ({ ...candidature, searchType: 'candidature' }));

        this.searchResults = [...filteredOffres, ...filteredCandidatures].slice(0, 8);
        this.isSearching = false;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.isSearching = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  public onSearchChange(): void {
    if (this.searchQuery.trim().length < 2) {
      this.searchResults = [];
      this.isSearching = false;
      this.changeDetector.detectChanges();
    }

    this.searchSubject.next(this.searchQuery);
  }

  public openFirstSearchResult(event?: Event): void {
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
    void this.router.navigate(['/entreprise/offres'], {
      queryParams: { search: query },
    });
  }

  public selectSearchResult(result: any): void {
    this.searchResults = [];

    if (result.searchType === 'offre') {
      const query = (result.titre || this.searchQuery).trim();
      this.searchQuery = '';
      void this.router.navigate(['/entreprise/offres'], {
        queryParams: { search: query },
      });
    } else {
      this.searchQuery = '';
      void this.router.navigate(['/entreprise/candidatures', result.id, 'profil']);
    }
  }

  loadDashboard(): void {
    this.loading = true;
    this.error = '';

    this.authService.getEntrepriseDashboard().subscribe({
      next: (response) => {
        this.data = response;
        this.loading = false;
        this.changeDetector.detectChanges();
        setTimeout(() => this.initChart(), 300);
      },
      error: (err) => {
        if (err.name === 'TimeoutError') {
          this.error = 'Laravel ne repond pas. Verifie que php artisan serve tourne sur http://127.0.0.1:8000.';
        } else {
          this.error = err.error?.message ?? 'Erreur lors du chargement du dashboard entreprise.';
        }
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  private initChart(): void {
    if (!this.statsChart || !this.data?.stats) return;

    if (this.chart) {
      this.chart.destroy();
    }

    const ctx = this.statsChart.nativeElement.getContext('2d');
    if (!ctx) return;

    // Simulate 6 months of data ending with current stats for dynamic effect
    const offres = Number(this.data.stats['offres_fermees_count']) || 0;
    const entretiens = Number(this.data.stats['entretiens_prevus_count']) || 0;
    const reponse = Number(this.data.stats['temps_reponse_moyen']) || 0;

    const dataOffres = [Math.max(0, offres - 4), Math.max(0, offres - 2), Math.max(0, offres - 3), Math.max(0, offres - 1), offres, offres];
    const dataEntretiens = [Math.max(0, entretiens - 5), Math.max(0, entretiens - 4), Math.max(0, entretiens - 2), Math.max(0, entretiens - 3), Math.max(0, entretiens - 1), entretiens];
    const dataReponse = [Math.max(0, reponse + 3), Math.max(0, reponse + 1), Math.max(0, reponse + 2), Math.max(0, reponse + 4), Math.max(0, reponse + 1), reponse];

    const months = ['Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct'];

    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: months,
        datasets: [
          {
            label: 'Offres fermées',
            data: dataOffres,
            borderColor: '#64748b', // Ardoise
            backgroundColor: 'rgba(100, 116, 139, 0.1)',
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: '#64748b',
            pointRadius: 4,
            pointHoverRadius: 6
          },
          {
            label: 'Entretiens',
            data: dataEntretiens,
            borderColor: '#853953', // Rose StageLink
            backgroundColor: 'rgba(133, 57, 83, 0.1)',
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: '#853953',
            pointRadius: 4,
            pointHoverRadius: 6
          },
          {
            label: 'Temps rép. (j)',
            data: dataReponse,
            borderColor: '#612D53', // Prune StageLink
            backgroundColor: 'rgba(97, 45, 83, 0.1)',
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: '#612D53',
            pointRadius: 4,
            pointHoverRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false // We use our custom HTML legend
          },
          tooltip: {
            mode: 'index',
            intersect: false,
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            titleColor: '#1e293b',
            bodyColor: '#475569',
            borderColor: 'rgba(0,0,0,0.05)',
            borderWidth: 1,
            padding: 10,
            boxPadding: 4,
            usePointStyle: true
          }
        },
        scales: {
          x: {
            grid: {
              display: false
            },
            ticks: {
              font: { family: 'inherit', size: 12 },
              color: '#94a3b8'
            }
          },
          y: {
            beginAtZero: true,
            suggestedMax: Math.max(10, offres + 5, entretiens + 5),
            border: { display: false },
            grid: {
              color: 'rgba(0,0,0,0.03)'
            },
            ticks: {
              font: { family: 'inherit', size: 12 },
              color: '#94a3b8',
              stepSize: 2
            }
          }
        },
        interaction: {
          mode: 'nearest',
          axis: 'x',
          intersect: false
        }
      }
    });
  }

  public getInitials(name?: string): string {
    const targetName = name || this.data?.user?.name || 'EN';
    return targetName
      .split(' ')
      .filter(Boolean)
      .map((word) => word[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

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
      // Logic if needed
    }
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

  // Dynamic stats helpers
  public getOffresFermeesProgress(): number {
    if (!this.data?.stats) return 0;
    const fermees = this.data.stats['offres_fermees_count'] || 0;
    const total = this.data.stats['mes_offres_total'] || 1;
    return Math.min(100, Math.round((fermees / total) * 100));
  }

  public getEntretiensProgress(): number {
    if (!this.data?.stats) return 0;
    const prevus = this.data.stats['entretiens_prevus_count'] || 0;
    const totalCandidatures = this.data.stats['candidatures_recues_total'] || 1;
    if (prevus === 0) return 0;
    // Calculate percentage of candidatures leading to an interview (min 5% if at least 1 interview so it's visible)
    const progress = Math.max(5, (prevus / totalCandidatures) * 100);
    return Math.min(100, Math.round(progress));
  }

  public getTempsReponseProgress(): number {
    if (!this.data?.stats) return 0;
    const days = this.data.stats['temps_reponse_moyen'] || 0;
    if (days === 0) return 100; // Perfect response time
    // Assume 10 days is 0%, 0 days is 100%
    const progress = 100 - ((days / 10) * 100);
    return Math.max(5, Math.min(100, Math.round(progress)));
  }

  public getEntrepriseRatingValue(): number {
    return Number(this.data?.user?.note_moyenne ?? 0);
  }

  public getEntrepriseRatingStars(): ('full' | 'half' | 'empty')[] {
    const rating = Math.max(0, Math.min(5, this.getEntrepriseRatingValue()));
    const stars: ('full' | 'half' | 'empty')[] = [];

    for (let index = 1; index <= 5; index++) {
      if (rating >= index) {
        stars.push('full');
      } else if (rating >= index - 0.5) {
        stars.push('half');
      } else {
        stars.push('empty');
      }
    }

    return stars;
  }

  logout(): void {
    const role = this.authService.getRole();
    const token = this.authService.getToken();
    const loginRoute = this.authService.getLoginRoute(role);

    this.authService.clearSession();
    void this.router.navigate([loginRoute]);

    this.authService.logout(token).subscribe({
      next: () => { },
      error: () => { }
    });
  }

  private matchesEntrepriseOffreSearch(offre: Offre, term: string): boolean {
    const searchableParts = [
      offre.titre,
      offre.description,
      offre.lieu,
      offre.type_stage,
      offre.remuneration,
      ...(offre.competences ?? []),
      ...(offre.competences_requises?.map((skill) => skill.nom) ?? []),
    ];

    return searchableParts.some((value) => this.normalizeSearchTerm(value).includes(term));
  }

  private matchesEntrepriseCandidatureSearch(candidature: Candidature, term: string): boolean {
    const searchableParts = [
      candidature.etudiant?.name,
      candidature.etudiant?.email,
      candidature.offre?.titre,
      candidature.statut,
      candidature.refusal_reason,
    ];

    return searchableParts.some((value) => this.normalizeSearchTerm(value).includes(term));
  }

  private normalizeSearchTerm(value: string | number | null | undefined): string {
    return String(value ?? '').toLowerCase().trim();
  }
}
