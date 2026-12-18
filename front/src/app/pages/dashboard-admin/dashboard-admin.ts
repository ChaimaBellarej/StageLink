import { CommonModule }                             from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, HostListener, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule }                             from '@angular/forms';
import { Router, RouterLink }                      from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, of, Subject, switchMap } from 'rxjs';
import { AdminSearchItem, AdminSearchResponse, AuthService, DashboardResponse } from '../../services/auth';
import { AdminSidebar }                            from '../../components/admin-sidebar/admin-sidebar';
import { NotificationBellComponent }                 from '../../components/notification-bell/notification-bell';

@Component({
  selector: 'app-dashboard-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminSidebar, NotificationBellComponent],
  templateUrl: './dashboard-admin.html',
  styleUrl: './dashboard-admin.css'
})
export class DashboardAdmin implements OnInit {
  private authService    = inject(AuthService);
  private router         = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  private destroyRef     = inject(DestroyRef);
  private searchInput$   = new Subject<string>();
  private searchBlurTimer: ReturnType<typeof setTimeout> | null = null;

  data:        DashboardResponse | null = null;
  error        = '';
  loading      = true;
  searchQuery  = '';
  searching    = false;
  searchOpen   = false;
  searchError  = '';
  userMenuOpen = false;
  searchResults: AdminSearchResponse['results'] = this.emptySearchResults();

  today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short'
  });

  ngOnInit(): void {
    this.bindSearch();
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading = true;
    this.error   = '';

    this.authService.getAdminDashboard().subscribe({
      next: (response) => {
        this.data    = response;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.name === 'TimeoutError'
          ? 'Laravel ne répond pas. Vérifiez que php artisan serve tourne sur http://127.0.0.1:8000.'
          : err.error?.message ?? 'Erreur lors du chargement du dashboard admin.';
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  getRolePct(key: string): number {
    if (!this.data?.stats) return 0;
    const total = Number(this.data.stats['users_total'] ?? 1);
    const val   = Number(this.data.stats[key] ?? 0);
    return total > 0 ? Math.round((val / total) * 100) : 0;
  }

  getInitials(): string {
    const name = this.data?.user?.name ?? 'AD';
    return name.split(' ').filter(Boolean)
      .map((p: string) => p[0]).join('')
      .substring(0, 2).toUpperCase() || 'AD';
  }

  get hasSearchResults(): boolean {
    return this.searchResults.users.length > 0
      || this.searchResults.offres.length > 0
      || this.searchResults.candidatures.length > 0;
  }

  onSearchChange(value: string): void {
    this.searchQuery = value;
    this.searchInput$.next(value);

    if (!value.trim()) {
      this.searching = false;
      this.searchOpen = false;
      this.searchError = '';
      this.searchResults = this.emptySearchResults();
      this.changeDetector.detectChanges();
    }
  }

  onSearchFocus(): void {
    if (this.searchBlurTimer) {
      clearTimeout(this.searchBlurTimer);
      this.searchBlurTimer = null;
    }

    if (this.searchQuery.trim().length >= 2 || this.searching || this.hasSearchResults) {
      this.searchOpen = true;
      this.changeDetector.detectChanges();
    }
  }

  onSearchBlur(): void {
    this.searchBlurTimer = setTimeout(() => {
      this.searchOpen = false;
      this.changeDetector.detectChanges();
    }, 180);
  }

  keepSearchOpen(): void {
    if (this.searchBlurTimer) {
      clearTimeout(this.searchBlurTimer);
      this.searchBlurTimer = null;
    }
  }

  clearSearch(event?: Event): void {
    event?.preventDefault();
    this.searchQuery = '';
    this.searching = false;
    this.searchOpen = false;
    this.searchError = '';
    this.searchResults = this.emptySearchResults();
    this.changeDetector.detectChanges();
  }

  openFirstSearchResult(event?: Event): void {
    event?.preventDefault();
    const [first] = this.flattenSearchResults();

    if (first) {
      this.openSearchResult(first);
    }
  }

  openSearchResult(result: AdminSearchItem): void {
    this.searchOpen = false;
    this.userMenuOpen = false;
    this.searchQuery = result.search;
    void this.router.navigate([result.route], {
      queryParams: { search: result.search }
    });
  }

  toggleUserMenu(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.userMenuOpen = !this.userMenuOpen;
  }

  closeUserMenu(): void {
    if (!this.userMenuOpen) {
      return;
    }

    this.userMenuOpen = false;
    this.changeDetector.detectChanges();
  }

  logout(): void {
    this.userMenuOpen = false;
    const role       = this.authService.getRole();
    const token      = this.authService.getToken();
    const loginRoute = this.authService.getLoginRoute(role);
    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
    this.authService.logout(token).subscribe({ next: () => {}, error: () => {} });
  }

  private bindSearch(): void {
    this.searchInput$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((rawTerm) => {
          const term = rawTerm.trim();

          if (term.length < 2) {
            this.searching = false;
            this.searchError = '';
            this.searchResults = this.emptySearchResults();
            this.searchOpen = false;
            this.changeDetector.detectChanges();

            return of<AdminSearchResponse | null>(null);
          }

          this.searching = true;
          this.searchOpen = true;
          this.searchError = '';
          this.changeDetector.detectChanges();

          return this.authService.searchAdmin(term).pipe(
            catchError((err) => {
              this.searching = false;
              this.searchError = err.error?.message ?? 'Recherche admin indisponible.';
              this.searchResults = this.emptySearchResults();
              this.searchOpen = true;
              this.changeDetector.detectChanges();

              return of<AdminSearchResponse | null>(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((response) => {
        if (!response) {
          return;
        }

        this.searchResults = response.results ?? this.emptySearchResults();
        this.searching = false;
        this.searchOpen = true;
        this.changeDetector.detectChanges();
      });
  }

  private flattenSearchResults(): AdminSearchItem[] {
    return [
      ...this.searchResults.users,
      ...this.searchResults.offres,
      ...this.searchResults.candidatures,
    ];
  }

  private emptySearchResults(): AdminSearchResponse['results'] {
    return {
      users: [],
      offres: [],
      candidatures: [],
    };
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;

    if (target?.closest('.adm-user-menu')) {
      return;
    }

    if (this.userMenuOpen) {
      this.userMenuOpen = false;
      this.changeDetector.detectChanges();
    }
  }
}
