import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth';
import {
  SkillGapMarketSkill,
  SkillGapMissingSkill,
  SkillGapOfferMatch,
  SkillGapRecommendation,
  SkillGapService,
  SkillGapSkill,
  SkillGapSummary
} from '../../services/skill-gap';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

@Component({
  selector: 'app-etudiant-skill-gap',
  standalone: true,
  imports: [CommonModule, RouterLink, StudentTopbarComponent],
  templateUrl: './etudiant-skill-gap.html',
  styleUrls: ['./etudiant-skill-gap.css', '../../shared/student-sidebar.css']
})
export class EtudiantSkillGap implements OnInit {
  private skillGapService = inject(SkillGapService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);

  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  loading = true;
  error = '';

  currentUserName = 'Etudiant';
  profilePhotoUrl: string | null = null;
  note = '';

  summary: SkillGapSummary = {
    profile_score: 0,
    matching_score: 0,
    competences_total: 0,
    matching_offres: 0,
    offres_bloquees: 0,
    competences_manquantes_total: 0
  };

  masteredSkills: SkillGapSkill[] = [];
  missingSkills: SkillGapMissingSkill[] = [];
  recommendations: SkillGapRecommendation[] = [];
  offerMatches: SkillGapOfferMatch[] = [];
  marketSkills: SkillGapMarketSkill[] = [];

  ngOnInit(): void {
    this.loadUserFromSession();
    this.loadSkillGap();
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

  loadSkillGap(force = false): void {
    this.loading = true;
    this.error = '';

    this.skillGapService.getEtudiantSkillGap({ force }).pipe(
      finalize(() => {
        this.loading = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: (response) => {
        this.currentUserName = response.user.name || this.currentUserName;
        this.profilePhotoUrl = response.user.profile_photo_url ?? null;
        this.summary = response.summary;
        this.masteredSkills = response.mastered_skills;
        this.missingSkills = response.missing_skills;
        this.recommendations = response.recommendations;
        this.offerMatches = response.offer_matches;
        this.marketSkills = response.market_skills;
        this.note = response.note;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        if (err.name === 'TimeoutError') {
          this.error = 'Laravel ne repond pas. Verifiez que php artisan serve est bien lance.';
          this.changeDetector.detectChanges();
          return;
        }

        this.error = err.error?.message ?? 'Impossible de charger l analyse Skill Gap.';
        this.changeDetector.detectChanges();
      }
    });
  }

  getInitials(): string {
    return this.currentUserName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ET';
  }

  getPriorityLabel(priority: string): string {
    const labels: Record<string, string> = {
      high: 'Priorite haute',
      medium: 'Priorite moyenne',
      low: 'Priorite basse'
    };

    return labels[priority] ?? priority;
  }

  getPriorityClass(priority: string): string {
    return `sg-priority-${priority}`;
  }

  getScoreClass(score: number): string {
    if (score >= 80) {
      return 'sg-score-high';
    }

    if (score >= 60) {
      return 'sg-score-medium';
    }

    return 'sg-score-low';
  }

  trackSkill(_: number, skill: SkillGapSkill): string {
    return skill.key;
  }

  trackMissingSkill(_: number, skill: SkillGapMissingSkill): string {
    return skill.key;
  }

  trackOffer(_: number, offer: SkillGapOfferMatch): number {
    return offer.id;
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

  private loadUserFromSession(): void {
    const currentUser = this.authService.getCurrentUser();

    if (!currentUser) {
      return;
    }

    this.currentUserName = currentUser.name || this.currentUserName;
    this.profilePhotoUrl = currentUser.profile_photo_url ?? null;
  }
}
