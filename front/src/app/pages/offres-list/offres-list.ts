import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../../services/auth';
import { CandidatureService } from '../../services/candidature';
import { Offre, OffreService } from '../../services/offre';
import { UnreadMessagesService } from '../../services/unread-messages';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

@Component({
  selector: 'app-offres-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StudentTopbarComponent],
  templateUrl: './offres-list.html',
  styleUrls: ['./offres-list.css', '../../shared/student-sidebar.css']
})
export class OffresList implements OnInit {
  private readonly tunisianCities = [
    'Tunis',
    'Ariana',
    'Ben Arous',
    'Manouba',
    'Nabeul',
    'Hammamet',
    'Sousse',
    'Monastir',
    'Mahdia',
    'Sfax',
    'Bizerte',
    'Beja',
    'Jendouba',
    'Le Kef',
    'Siliana',
    'Zaghouan',
    'Kairouan',
    'Kasserine',
    'Sidi Bouzid',
    'Gabes',
    'Medenine',
    'Djerba',
    'Tataouine',
    'Gafsa',
    'Tozeur',
    'Kebili',
  ];

  private readonly technologyCatalog = [
    'JavaScript',
    'TypeScript',
    'Python',
    'Java',
    'PHP',
    'C',
    'C++',
    'C#',
    '.NET',
    'ASP.NET Core',
    'Go',
    'Rust',
    'Swift',
    'Kotlin',
    'Dart',
    'Ruby',
    'Scala',
    'R',
    'MATLAB',
    'SQL',
    'HTML',
    'CSS',
    'Sass',
    'Less',
    'Bootstrap',
    'Tailwind CSS',
    'Angular',
    'React',
    'Vue.js',
    'Next.js',
    'Nuxt.js',
    'Svelte',
    'jQuery',
    'Node.js',
    'Express.js',
    'NestJS',
    'Laravel',
    'Symfony',
    'Django',
    'Flask',
    'FastAPI',
    'Spring Boot',
    'Hibernate',
    'JPA',
    'ASP.NET MVC',
    'Blazor',
    'React Native',
    'Flutter',
    'Android',
    'iOS',
    'Firebase',
    'Supabase',
    'REST API',
    'GraphQL',
    'MySQL',
    'PostgreSQL',
    'SQLite',
    'SQL Server',
    'Oracle',
    'MongoDB',
    'Redis',
    'Elasticsearch',
    'Docker',
    'Kubernetes',
    'Git',
    'GitHub',
    'GitLab',
    'Bitbucket',
    'Linux',
    'Bash',
    'PowerShell',
    'CI/CD',
    'Jenkins',
    'GitHub Actions',
    'GitLab CI',
    'Azure DevOps',
    'AWS',
    'Microsoft Azure',
    'Google Cloud',
    'Terraform',
    'Ansible',
    'Figma',
    'Adobe XD',
    'Canva',
    'WordPress',
    'Shopify',
    'Odoo',
    'SAP',
    'Tableau',
    'Power BI',
    'Excel',
    'Machine Learning',
    'Deep Learning',
    'TensorFlow',
    'PyTorch',
    'Pandas',
    'NumPy',
    'Scikit-learn',
    'OpenCV',
    'NLP',
    'Selenium',
    'Cypress',
    'Playwright',
    'JUnit',
    'PHPUnit',
    'Jest',
    'Mocha',
    'Postman',
    'Swagger',
    'RabbitMQ',
    'Kafka',
    'Socket.IO',
    'WebSockets',
    'Microservices',
    'UML',
    'Agile',
    'Scrum',
    'UI/UX',
  ];

  private offreService = inject(OffreService);
  private authService = inject(AuthService);
  private candidatureService = inject(CandidatureService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private changeDetector = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  // ── Data ─────────────────────────────────────────────────────────────────
  offres: Offre[] = [];
  filtered: Offre[] = [];
  /** Offres recommandées selon la règle métier backend */
  recommended: Offre[] = [];
  /** Offres restantes */
  others: Offre[] = [];
  readonly RECOMMENDATION_THRESHOLD = 70;
  appliedOffreIds = new Set<number>();
  currentUserName = 'Utilisateur';
  profilePhotoUrl: string | null = null;

  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  loading = true;
  error = '';
  info = '';
  submittingOffreId: number | null = null;
  successOffreId: number | null = null;

  role = this.authService.getRole();

  // ── Filters ───────────────────────────────────────────────────────────────
  searchQuery = '';
  skillSearchQuery = '';
  sortBy: 'recent' | 'alpha' | 'deadline' = 'recent';
  viewMode: 'grid' | 'list' = 'grid';

  filters = {
    type_stage: 'all' as string,
    ville: 'all' as string,
    applied: false,
  };

  // Dynamic filter options (populated after load)
  typeStageOptions: string[] = ['all'];
  villeOptions: string[] = ['all'];
  skillOptions: string[] = ['all'];

  ngOnInit(): void {
    if (this.role === 'etudiant') {
      this.unreadMessages.init('etudiant');
    }
    this.route.queryParamMap.subscribe((params) => {
      this.searchQuery = params.get('search')?.trim() ?? '';
      this.applyFilters();
      this.changeDetector.detectChanges();
    });
    this.loadUserFromSession();
    this.loadOffres();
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

  private loadUserFromSession(): void {
    const currentUser = this.authService.getCurrentUser();

    if (!currentUser) {
      return;
    }

    this.currentUserName = currentUser.name || this.currentUserName;
    this.profilePhotoUrl = currentUser.profile_photo_url ?? null;
  }

  loadOffres(force = false): void {
    this.loading = true;
    this.error = '';
    this.info = '';
    this.changeDetector.detectChanges();

    if (this.role === 'etudiant') {
      forkJoin({
        offres: this.offreService.getOffres({ force }),
        candidatures: this.candidatureService.getEtudiantCandidatures({ force }),
      }).pipe(
        finalize(() => {
          this.loading = false;
          this.changeDetector.detectChanges();
        })
      ).subscribe({
        next: ({ offres, candidatures }) => {
          this.offres = offres;
          this.appliedOffreIds = new Set(candidatures.map(c => c.offre_id));
          this.buildFilterOptions();
          this.applyFilters();
          this.changeDetector.detectChanges();
        },
        error: (err) => { this.handleError(err); }
      });
      return;
    }

    this.offreService.getOffres({ force }).pipe(
      finalize(() => {
        this.loading = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: (offres) => {
        this.offres = offres;
        this.buildFilterOptions();
        this.applyFilters();
        this.changeDetector.detectChanges();
      },
      error: (err) => { this.handleError(err); }
    });
  }

  // ── Apply candidature ─────────────────────────────────────────────────────

  showSkillGapModal = false;
  pendingOffreToApply: Offre | null = null;

  apply(offre: Offre): void {
    if (this.role !== 'etudiant' || this.hasApplied(offre.id)) return;

    if (offre.missing_skills && offre.missing_skills.length > 0) {
      this.pendingOffreToApply = offre;
      this.showSkillGapModal = true;
      this.changeDetector.detectChanges();
      return;
    }

    this.proceedToApply(offre);
  }

  proceedToApply(offre: Offre | null = this.pendingOffreToApply): void {
    if (!offre) return;
    this.showSkillGapModal = false;
    this.pendingOffreToApply = null;
    this.changeDetector.detectChanges();
    void this.router.navigate(['/offres', offre.id], { queryParams: { openApply: 'true' } });
  }

  cancelApply(): void {
    this.showSkillGapModal = false;
    this.pendingOffreToApply = null;
    this.changeDetector.detectChanges();
  }

  isSkillMissing(offre: Offre, skillName: string): boolean {
    if (!offre.missing_skills) return false;
    const normalized = skillName.toLowerCase().trim();
    return offre.missing_skills.some(s => s.toLowerCase().trim() === normalized);
  }

  hasApplied(offreId: number): boolean {
    return this.appliedOffreIds.has(offreId);
  }

  // ── Filters ───────────────────────────────────────────────────────────────

  buildFilterOptions(): void {
    const types = [
      ...new Set(
        this.offres
          .map((o) => this.normalizeStageType(o.type_stage))
          .filter((type): type is string => Boolean(type))
      )
    ];
    this.typeStageOptions = ['all', ...types];

    const villesOffres = this.offres
      .map(o => o.lieu)
      .filter((ville): ville is string => Boolean(ville))
      .map((ville) => ville.trim());

    const mergedCities = [...new Set([...this.tunisianCities, ...villesOffres])]
      .sort((a, b) => a.localeCompare(b, 'fr'));

    this.villeOptions = ['all', ...mergedCities];

    const allSkills = [
      ...this.technologyCatalog,
      ...this.offres
        .flatMap((o) => this.getRequiredSkillNames(o))
        .filter((s) => Boolean(s))
        .map((s) => s.trim()),
    ];

    const uniqueSkills = this.getUniqueTechnologyLabels(allSkills);
    this.skillOptions = ['all', ...uniqueSkills];
  }

  setTypeFilter(t: string): void {
    this.filters.type_stage = t;
    this.applyFilters();
  }

  setVilleFilter(v: string): void {
    this.filters.ville = v;
    this.applyFilters();
  }

  setSkillFilter(s: string): void {
    this.skillSearchQuery = s === 'all' ? '' : s;
    this.applyFilters();
  }

  toggleAppliedFilter(): void {
    this.filters.applied = !this.filters.applied;
    this.applyFilters();
  }

  applyFilters(): void {
    let result = [...this.offres];

    if (this.filters.type_stage !== 'all') {
      result = result.filter((o) => this.normalizeStageType(o.type_stage) === this.filters.type_stage);
    }

    if (this.filters.ville !== 'all') {
      const selectedCity = this.normalizeLocation(this.filters.ville);
      result = result.filter((o) => this.normalizeLocation(o.lieu).includes(selectedCity));
    }

    if (this.filters.applied) {
      result = result.filter(o => this.hasApplied(o.id));
    }

    const q = this.normalizeSearchText(this.searchQuery);
    if (q) {
      result = result.filter((o) =>
        this.normalizeSearchText(o.titre).includes(q) ||
        this.normalizeSearchText(o.description).includes(q) ||
        this.normalizeSearchText(o.entreprise?.name).includes(q) ||
        this.normalizeSearchText(o.lieu).includes(q) ||
        this.normalizeSearchText(this.normalizeStageType(o.type_stage)).includes(q) ||
        this.getRequiredSkillNames(o).some((skill) => {
          const normalizedSkill = this.normalizeTechnology(skill);
          return normalizedSkill.includes(this.normalizeTechnology(q))
            || this.normalizeSearchText(skill).includes(q);
        })
      );
    }

    const sq = this.normalizeTechnology(this.skillSearchQuery);
    if (sq) {
      result = result.filter((o) => {
        const skills = this.getRequiredSkillNames(o);
        return skills.some((skill) => {
          const normalizedSkill = this.normalizeTechnology(skill);
          return normalizedSkill.includes(sq) || sq.includes(normalizedSkill);
        });
      });
    }

    if (this.sortBy === 'alpha') {
      result.sort((a, b) => (a.titre ?? '').localeCompare(b.titre ?? ''));
    } else if (this.sortBy === 'deadline') {
      result.sort((a, b) => {
        if (!a.date_limite) return 1;
        if (!b.date_limite) return -1;
        return new Date(a.date_limite).getTime() - new Date(b.date_limite).getTime();
      });
    } else {
      result.sort((a, b) =>
        new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
      );
    }

    this.filtered = result;

    // ── Split en recommandées / autres (pour étudiants uniquement) ──────────
    if (this.role === 'etudiant') {
      this.recommended = result.filter((o) => this.isRecommendedOffer(o));
      this.others = result.filter((o) => !this.isRecommendedOffer(o));
    } else {
      this.recommended = [];
      this.others = result;
    }
  }

  hasActiveFilters(): boolean {
    return this.filters.type_stage !== 'all'
      || this.filters.ville !== 'all'
      || this.filters.applied
      || this.searchQuery.trim() !== ''
      || this.skillSearchQuery.trim() !== '';
  }

  resetFilters(): void {
    this.filters = { type_stage: 'all', ville: 'all', applied: false };
    this.searchQuery = '';
    this.skillSearchQuery = '';
    this.sortBy = 'recent';
    this.applyFilters();
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  countByType(type: string): number {
    return this.offres.filter((o) => this.normalizeStageType(o.type_stage) === type).length;
  }

  getCompanyInitial(o: Offre): string {
    const name = o.entreprise?.name ?? o.titre ?? '?';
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

  getCompanyColor(o: Offre): string {
    const id = (o.entreprise as any)?.id ?? o.id ?? 0;
    return this.colorPalette[id % this.colorPalette.length];
  }

  getStatutLabel(statut: string): string {
    return { publiee: 'Publiée', brouillon: 'Brouillon', fermee: 'Fermée' }[statut] ?? statut;
  }

  getRequiredSkillNames(offre: Offre): string[] {
    if (Array.isArray(offre.competences_requises) && offre.competences_requises.length > 0) {
      return offre.competences_requises
        .map((skill) => skill?.nom?.trim())
        .filter((skill): skill is string => Boolean(skill));
    }

    return offre.competences ?? [];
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

  getMatchingHint(offre: Offre): string {
    const matched = offre.matched_skills?.length ?? 0;
    const missing = offre.missing_skills?.length ?? 0;

    if (matched > 0 && missing === 0) {
      return `${matched} competence(s) deja couvertes.`;
    }

    if (matched > 0) {
      return `${matched} competence(s) alignees, ${missing} a renforcer.`;
    }

    return offre.matching_summary ?? 'Le score compare votre profil et les competences demandees.';
  }

  private isRecommendedOffer(offre: Offre): boolean {
    if (offre.is_recommended !== undefined) {
      return offre.is_recommended === true;
    }

    const score = offre.matching_score ?? null;
    const requiredSkillsMastered = offre.required_skills_mastered
      ?? ((offre.missing_skills?.length ?? 0) === 0);

    return score !== null && score > this.RECOMMENDATION_THRESHOLD && requiredSkillsMastered;
  }

  getTypeClass(type: string | null | undefined): string {
    const normalizedType = this.normalizeStageType(type);

    if (!normalizedType) {
      return 'default';
    }

    return normalizedType
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase() || 'default';
  }

  truncate(text: string | undefined | null, max: number): string {
    if (!text) return '';
    return text.length > max ? text.substring(0, max) + '…' : text;
  }

  getDaysRemaining(dateLimit: string | undefined | null): string {
    if (!dateLimit) return 'Pas de limite';
    const diff = new Date(dateLimit).getTime() - Date.now();
    const days = Math.ceil(diff / 86400000);
    if (days < 0) return 'Expirée';
    if (days === 0) return 'Expire aujourd\'hui';
    if (days === 1) return '1 jour restant';
    return `${days} jours restants`;
  }

  getInitials(): string {
    return this.currentUserName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST';
  }

  goBack(): void {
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
      : err.error?.message ?? 'Impossible de charger les offres.';
    this.loading = false;
    this.changeDetector.detectChanges();
  }

  private clearSuccessMessageLater(offreId: number): void {
    window.setTimeout(() => {
      if (this.successOffreId === offreId) {
        this.successOffreId = null;
        this.changeDetector.detectChanges();
      }
    }, 4500);
  }

  private normalizeLocation(value: string | null | undefined): string {
    return (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private normalizeSearchText(value: string | null | undefined): string {
    return (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9+#.\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private normalizeTechnology(value: string | null | undefined): string {
    return this.normalizeSearchText(value)
      .replace(/c\s*\+\+/g, 'cpp')
      .replace(/c\s*#/g, 'csharp')
      .replace(/\bnode\s*\.?\s*js\b/g, 'nodejs')
      .replace(/\bnext\s*\.?\s*js\b/g, 'nextjs')
      .replace(/\bnuxt\s*\.?\s*js\b/g, 'nuxtjs')
      .replace(/\bvue\s*\.?\s*js\b/g, 'vuejs')
      .replace(/\bexpress\s*\.?\s*js\b/g, 'expressjs')
      .replace(/\breact\s*native\b/g, 'reactnative')
      .replace(/\btailwind\s*css\b/g, 'tailwindcss')
      .replace(/\basp\s*\.?\s*net(\s*core)?\b/g, 'aspnetcore')
      .replace(/\.net/g, 'dotnet')
      .replace(/\bscikit\s*learn\b/g, 'scikitlearn')
      .replace(/\bmachine\s*learning\b/g, 'machinelearning')
      .replace(/\bdeep\s*learning\b/g, 'deeplearning')
      .replace(/\bpower\s*bi\b/g, 'powerbi')
      .replace(/\bgoogle\s*cloud\b/g, 'googlecloud')
      .replace(/\bgithub\s*actions\b/g, 'githubactions')
      .replace(/\bgitlab\s*ci\b/g, 'gitlabci')
      .replace(/\bci\s*\/\s*cd\b/g, 'cicd')
      .replace(/\brest\s*api\b/g, 'restapi')
      .replace(/\s+/g, '');
  }

  private getUniqueTechnologyLabels(values: string[]): string[] {
    const seen = new Set<string>();
    const uniqueValues: string[] = [];

    for (const value of values) {
      const label = value.trim();
      const normalized = this.normalizeTechnology(label);

      if (!label || !normalized || seen.has(normalized)) {
        continue;
      }

      seen.add(normalized);
      uniqueValues.push(label);
    }

    return uniqueValues.sort((a, b) => a.localeCompare(b, 'fr'));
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
