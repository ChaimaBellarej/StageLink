import { CommonModule }                                    from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject }    from '@angular/core';
import { ActivatedRoute, Router, RouterLink }              from '@angular/router';
import { finalize, forkJoin }                              from 'rxjs';
import { AuthService }                                     from '../../services/auth';
import { CandidatureService }                              from '../../services/candidature';
import { Offre, OffreService }                             from '../../services/offre';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-offre-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, StudentTopbarComponent],
  templateUrl: './offre-detail.html',
  styleUrl: './offre-detail.css'
})
export class OffreDetail implements OnInit {

  private route              = inject(ActivatedRoute);
  private offreService       = inject(OffreService);
  private candidatureService = inject(CandidatureService);
  private authService        = inject(AuthService);
  private router             = inject(Router);
  private changeDetector     = inject(ChangeDetectorRef);

  // ── Data ──────────────────────────────────────────────────────────────────
  offre:           Offre | null = null;
  hasApplied       = false;
  currentUserName  = 'Utilisateur';
  profilePhotoUrl: string | null = null;
  role             = this.authService.getRole();

  // ── UI ────────────────────────────────────────────────────────────────────
  sidebarCollapsed     = false;
  mobileSidebarOpen    = false;
  loading              = true;
  submitting           = false;
  showApplyModal       = false;
  generatingAiLetter   = false;
  motivationLetter     = '';
  error                = '';
  success              = '';
  applySuccess         = false;

  // AI Wizard Phases
  aiPhases = [
    { label: 'Analyse de l\'offre et de l\'entreprise', icon: 'fa-magnifying-glass', active: false },
    { label: 'Vérification de votre profil étudiant', icon: 'fa-user-graduate', active: false },
    { label: 'Rédaction d\'une lettre structurée', icon: 'fa-pen-nib', active: false }
  ];
  currentPhaseIndex = -1;

  // ─────────────────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.loadUser();

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      void this.router.navigate(['/offres']);
      return;
    }

    this.loadData(id);

    // Auto-open modal if requested via query param
    this.route.queryParams.subscribe(params => {
      if (params['openApply'] === 'true') {
        // We wait a bit for data to load
        setTimeout(() => {
          if (this.offre) this.openApplyModal();
        }, 500);
      }
    });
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

  private loadUser(): void {
    const user = this.authService.getCurrentUser();
    if (!user) return;
    this.currentUserName = user.name || 'Utilisateur';
    this.profilePhotoUrl = user.profile_photo_url ?? null;
  }

  private loadData(id: number): void {
    this.loading = true;
    this.error   = '';

    if (this.role === 'etudiant') {
      forkJoin({
        offre:        this.offreService.getOffre(id),
        candidatures: this.candidatureService.getEtudiantCandidatures(),
      }).pipe(
        finalize(() => { this.loading = false; this.changeDetector.detectChanges(); })
      ).subscribe({
        next: ({ offre, candidatures }) => {
          this.offre      = offre;
          this.hasApplied = candidatures.some(c => c.offre_id === offre.id);
          this.changeDetector.detectChanges();
        },
        error: (err) => { this.handleError(err); }
      });
      return;
    }

    this.offreService.getOffre(id).pipe(
      finalize(() => { this.loading = false; this.changeDetector.detectChanges(); })
    ).subscribe({
      next: (offre) => { this.offre = offre; this.changeDetector.detectChanges(); },
      error: (err)  => { this.handleError(err); }
    });
  }

  showSkillGapModal = false;

  openApplyModal(): void {
    if (this.hasApplied || this.isExpired()) return;
    
    const user = this.authService.getCurrentUser();
    if (user && !user.cv_path) {
      this.error = 'Veuillez uploader votre CV dans votre profil avant de postuler.';
      this.changeDetector.detectChanges();
      setTimeout(() => this.error = '', 5000);
      return;
    }

    if (this.offre?.missing_skills && this.offre.missing_skills.length > 0) {
      this.showSkillGapModal = true;
      this.changeDetector.detectChanges();
      return;
    }

    this.proceedToApplyModal();
  }

  proceedToApplyModal(): void {
    this.showSkillGapModal = false;
    this.showApplyModal = true;
    this.changeDetector.detectChanges();
  }

  closeSkillGapModal(): void {
    this.showSkillGapModal = false;
    this.changeDetector.detectChanges();
  }

  closeApplyModal(): void {
    this.showApplyModal = false;
    this.changeDetector.detectChanges();
  }

  generateAiLetter(): void {
    if (!this.offre || this.generatingAiLetter) return;

    this.generatingAiLetter = true;
    this.error = '';
    this.motivationLetter = ''; // Clear previous
    this.currentPhaseIndex = 0;
    this.aiPhases.forEach(p => p.active = false);
    this.changeDetector.detectChanges();

    // Premium Wizard Flow
    const runPhases = async () => {
      for (let i = 0; i < this.aiPhases.length; i++) {
        this.currentPhaseIndex = i;
        this.aiPhases[i].active = true;
        this.changeDetector.detectChanges();
        await new Promise(resolve => setTimeout(resolve, 800)); // Delay for each phase
      }
      
      // Call API after phases
      this.candidatureService.generateMotivationLetter(this.offre!.id).subscribe({
        next: (res) => {
          this.generatingAiLetter = false;
          this.currentPhaseIndex = -1; // Reset phases
          if (res && res.letter) {
            this.typewriterEffect(res.letter);
          } else {
            this.error = 'La réponse de l\'IA est vide.';
          }
          this.changeDetector.detectChanges();
        },
        error: (err) => {
          this.generatingAiLetter = false;
          this.currentPhaseIndex = -1;
          this.error = err.error?.message ?? 'Échec de la génération par l\'IA.';
          this.changeDetector.detectChanges();
        }
      });
    };

    void runPhases();
  }

  private typewriterEffect(text: string): void {
    this.motivationLetter = '';
    let i = 0;
    const speed = 5; // Speed in ms per character
    
    const type = () => {
      if (i < text.length) {
        this.motivationLetter += text.charAt(i);
        i++;
        this.changeDetector.detectChanges();
        setTimeout(type, speed);
      }
    };
    
    type();
  }

  apply(): void {
    if (!this.offre || this.hasApplied || this.submitting || this.role !== 'etudiant') return;

    if (!this.motivationLetter || this.motivationLetter.length < 50) {
      this.error = 'Veuillez rédiger une lettre de motivation d\'au moins 50 caractères.';
      this.changeDetector.detectChanges();
      return;
    }

    this.submitting = true;
    this.error      = '';
    this.success    = '';
    this.changeDetector.detectChanges();

    const payload = {
      motivation: this.motivationLetter
    };
    console.log('Applying with payload:', payload);

    this.candidatureService.createCandidature(this.offre.id, payload).pipe(
      finalize(() => {
        this.submitting = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: (res) => {
        this.applySuccess = true;
        this.hasApplied = true;
        this.success = res.message || 'Candidature envoyée avec succès !';
        this.changeDetector.detectChanges();
        
        // Wait 1.5s then close
        setTimeout(() => {
          this.showApplyModal = false;
          this.applySuccess = false;
          this.changeDetector.detectChanges();
        }, 1500);
      },
      error: (err) => {
        const msg = err.error?.message ?? 'Impossible d\'envoyer la candidature.';
        if (msg.toLowerCase().includes('deja postule')) {
          this.hasApplied = true;
          this.success = msg;
          this.showApplyModal = false;
        } else {
          this.error = msg;
        }
        this.changeDetector.detectChanges();
      }
    });
  }


  // ── Helpers ───────────────────────────────────────────────────────────────

  getCompanyInitial(): string {
    const name = this.offre?.entreprise?.name ?? this.offre?.titre ?? '?';
    return name.charAt(0).toUpperCase();
  }

  private colorPalette = [
    'linear-gradient(135deg,#853953,#612D53)',
    'linear-gradient(135deg,#612D53,#853953)',
    'linear-gradient(135deg,#1e40af,#3b82f6)',
    'linear-gradient(135deg,#1a6b5a,#2a9d7c)',
    'linear-gradient(135deg,#7c3aed,#a78bfa)',
    'linear-gradient(135deg,#c2410c,#fb923c)',
    'linear-gradient(135deg,#0f766e,#2dd4bf)',
  ];

  getCompanyColor(): string {
    const id = (this.offre?.entreprise as any)?.id ?? this.offre?.id ?? 0;
    return this.colorPalette[id % this.colorPalette.length];
  }

  getTypeClass(type: string | null | undefined): string {
    const normalizedType = this.normalizeStageType(type);
    if (!normalizedType) return 'default';
    return normalizedType
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
      .toLowerCase() || 'default';
  }

  getRequiredSkillNames(): string[] {
    if (!this.offre) {
      return [];
    }

    if (Array.isArray(this.offre.competences_requises) && this.offre.competences_requises.length > 0) {
      return this.offre.competences_requises
        .map((skill) => skill?.nom?.trim())
        .filter((skill): skill is string => Boolean(skill));
    }

    return this.offre.competences ?? [];
  }

  isSkillMissing(skillName: string): boolean {
    if (!this.offre?.missing_skills) return false;
    const normalized = skillName.toLowerCase().trim();
    return this.offre.missing_skills.some(s => s.toLowerCase().trim() === normalized);
  }

  getMatchingClass(score: number | null | undefined): string {
    if (score === null || score === undefined) {
      return 'match-unknown';
    }

    if (score >= 85) {
      return 'match-excellent';
    }

    if (score >= 70) {
      return 'match-strong';
    }

    if (score >= 50) {
      return 'match-good';
    }

    return 'match-low';
  }

  getDaysRemaining(): string {
    const dateLimit = this.offre?.date_limite;
    if (!dateLimit) return 'Pas de date limite';
    const diff = new Date(dateLimit).getTime() - Date.now();
    const days = Math.ceil(diff / 86400000);
    if (days < 0)   return 'Expirée';
    if (days === 0) return 'Expire aujourd\'hui';
    if (days === 1) return '1 jour restant';
    return `${days} jours restants`;
  }

  isExpired(): boolean {
    const d = this.offre?.date_limite;
    return !!d && new Date(d).getTime() < Date.now();
  }

  getInitials(): string {
    return this.currentUserName
      .split(' ').filter(Boolean)
      .map(p => p[0]).join('')
      .substring(0, 2).toUpperCase() || 'ST';
  }

  goBack(): void {
    void this.router.navigate(['/offres']);
  }

  goToDashboard(): void {
    void this.router.navigate([this.authService.getDashboardRoute(this.role)]);
  }

  logout(): void {
    const token = this.authService.getToken();
    this.authService.clearSession();
    void this.router.navigate(['/login']);
    this.authService.logout(token).subscribe({ next: () => {}, error: () => {} });
  }

  private handleError(err: any): void {
    this.error = err.name === 'TimeoutError'
      ? 'Laravel ne répond pas. Vérifiez que php artisan serve tourne sur http://127.0.0.1:8000.'
      : err.error?.message ?? 'Impossible de charger cette offre.';
    this.changeDetector.detectChanges();
  }
  private normalizeStageType(type: string | null | undefined): string {
    const rawType = (type ?? '').trim();

    if (!rawType) {
      return '';
    }

    const normalized = rawType
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (normalized === 'pfe' || normalized === 'stage pfe') {
      return 'Stage PFE';
    }

    if (normalized === 'pfa' || normalized === 'stage pfa') {
      return 'Stage PFA';
    }

    if (
      normalized === 'ete' ||
      normalized === 'stage d ete' ||
      normalized === 'stage dete' ||
      normalized === 'stage ete'
    ) {
      return 'Stage d\'été';
    }

    return rawType;
  }
}
