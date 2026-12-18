import { CommonModule }                             from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink }                        from '@angular/router';
import { finalize }                                  from 'rxjs';
import { AuthService }                               from '../../services/auth';
import { Badge, BadgeService, BadgesResponse }       from '../../services/badge';
import { StudentTopbarComponent }                    from '../../components/student-topbar/student-topbar';

@Component({
  selector: 'app-etudiant-badges',
  standalone: true,
  imports: [CommonModule, RouterLink, StudentTopbarComponent],
  templateUrl: './etudiant-badges.html',
  styleUrls: ['./etudiant-badges.css', '../../shared/student-sidebar.css'],
})
export class EtudiantBadges implements OnInit {

  private badgeService   = inject(BadgeService);
  private authService    = inject(AuthService);
  private router         = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);

  // ── Data ──────────────────────────────────────────────────────────────────
  badges:          Badge[]                = [];
  summary:         BadgesResponse['summary'] = { total: 0, unlocked: 0, locked: 0 };
  currentUserName  = 'Étudiant';
  profilePhotoUrl: string | null          = null;

  // ── UI ────────────────────────────────────────────────────────────────────
  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  loading          = true;
  error            = '';

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.loadUser();
    this.loadBadges();
  }

  toggleSidebar(): void { this.sidebarCollapsed = !this.sidebarCollapsed; }
  openMobileSidebar(): void { this.mobileSidebarOpen = true; }
  closeMobileSidebar(): void { this.mobileSidebarOpen = false; }

  private loadUser(): void {
    const user = this.authService.getCurrentUser();
    if (!user) return;
    this.currentUserName = user.name || 'Étudiant';
    this.profilePhotoUrl = user.profile_photo_url ?? null;
  }

  loadBadges(): void {
    this.loading = true;
    this.error   = '';
    this.badgeService.getBadges()
      .pipe(finalize(() => { this.loading = false; this.changeDetector.detectChanges(); }))
      .subscribe({
        next: (res) => {
          this.badges  = res.badges;
          this.summary = res.summary;
          this.changeDetector.detectChanges();
        },
        error: (err) => {
          this.error = err.name === 'TimeoutError'
            ? 'Laravel ne répond pas. Vérifiez que php artisan serve est lancé.'
            : err.error?.message ?? 'Impossible de charger vos badges.';
          this.changeDetector.detectChanges();
        },
      });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  getProgressPercent(badge: Badge): number {
    if (!badge.progress) return badge.unlocked ? 100 : 0;
    const { current, total } = badge.progress;
    return total === 0 ? 0 : Math.round((current / total) * 100);
  }

  getNextBadge(): Badge | null {
    return this.badges.find(b => !b.unlocked) ?? null;
  }

  /**
   * SVG ring offset for the hero score circle.
   * Circumference = 2π × 42 ≈ 264
   */
  getScoreOffset(): number {
    const circumference = 264;
    if (this.summary.total === 0) return circumference;
    return circumference - (circumference * this.summary.unlocked) / this.summary.total;
  }

  getInitials(): string {
    return this.currentUserName
      .split(' ').filter(Boolean)
      .map(p => p[0]).join('')
      .substring(0, 2).toUpperCase() || 'ET';
  }

  logout(): void {
    const token = this.authService.getToken();
    this.authService.clearSession();
    void this.router.navigate(['/login']);
    this.authService.logout(token).subscribe({ next: () => {}, error: () => {} });
  }
}
