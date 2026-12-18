import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, finalize, of, switchMap } from 'rxjs';
import { AtsCheck, AuthService, AuthUser, Competence, CvAtsResponse, ProfileUpdateData } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { Experience, Formation, Certification, Langue, Project, ProfileService } from '../../services/profile';
import { CvGeneratorComponent } from '../../components/cv-generator/cv-generator';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

type CvProfileForm = ProfileUpdateData & {
  university: string;
  level: string;
  field_of_study: string;
  city: string;
  phone: string;
  bio: string;
  portfolio_url: string;
  cv_path: string;
};

@Component({
  selector: 'app-etudiant-cv',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CvGeneratorComponent, StudentTopbarComponent],
  templateUrl: './etudiant-cv.html',
  styleUrls: ['./etudiant-cv.css', '../../shared/student-sidebar.css'],
})
export class EtudiantCv implements OnInit {
  private authService = inject(AuthService);
  private profileService = inject(ProfileService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  showCvGenerator = false;
  loading = true;
  saving = false;
  cvSaving = false;
  skillSaving = false;
  saveDone = false;
  success = '';
  error = '';
  atsLoading = true;

  profilePhotoUrl: string | null = null;
  cvUrl: string | null = null;

  form: CvProfileForm = this.emptyForm();

  ats: CvAtsResponse = {
    message: '',
    score: 0,
    grade: 'A renforcer',
    summary: 'Ajoutez un CV PDF pour lancer l analyse ATS.',
    checks: [],
    matched_keywords: [],
    missing_keywords: [],
    tips: [],
    provider: 'ATS Parser',
    provider_version: '',
    live: false,
    analyzed_at: null,
    parsed_skills: [],
    years_experience: 0,
    confidence: null,
  };

  skills: Competence[] = [];
  experiences: Experience[] = [];
  formations: Formation[] = [];
  certifications: Certification[] = [];
  langues: Langue[] = [];
  projects: Project[] = [];

  showAddExp = false;
  showAddEdu = false;
  showAddLang = false;
  showAddProj = false;
  showAddCert = false;

  newExp: Experience = this.emptyExp();
  newEdu: Formation = this.emptyEdu();
  newLang: Langue = { langue: '', niveau: '' };
  newProj: Project = { titre: '', description: '' };
  newCert: Certification = { nom: '', organisation: '', date_obtention: '' };
  otherLang = '';

  commonLanguages = [
    'Français', 'Anglais', 'Arabe', 'Espagnol', 'Allemand',
    'Italien', 'Portugais', 'Russe', 'Chinois', 'Japonais',
    'Turc', 'Coreen', 'Indonesien', 'Hindi', 'Polonais', 'Neerlandais'
  ];
  newSkill = '';
  newSkillLevel = 70;
  suggestedSkills = [
    'Laravel',
    'Angular',
    'MySQL',
    'Docker',
    'Vue.js',
    'React',
    'Node.js',
    'Python',
    'TypeScript',
    'Redis',
  ];

  get profileCompletion(): number {
    let score = 0;
    if (this.form.name) score += 20;
    if (this.form.bio) score += 15;
    if (this.skills.length > 0) score += 20;
    if (this.form.cv_path) score += 20;
    if (this.form.linkedin_url) score += 15;
    if (this.profilePhotoUrl) score += 10;

    return score;
  }

  ngOnInit(): void {
    this.unreadMessages.init('etudiant');
    this.loadProfileFromSession();
    this.loadProfile();
    this.loadCompetences();
    this.loadCvAts();
    this.loadProfileSections();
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

  loadProfile(): void {
    const hasLocalProfile = this.form.name.trim() !== '' || this.form.email.trim() !== '';

    this.loading = !hasLocalProfile;
    this.error = '';
    this.success = '';

    this.authService.fetchCurrentUser().subscribe({
      next: (user) => {
        this.fillForm(user);
        this.loading = false;
        this.loadCvAts();
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Impossible de charger votre espace CV.';
        this.loading = false;
      },
    });
  }

  saveProfile(): void {
    this.saving = true;
    this.saveDone = false;
    this.error = '';
    this.success = '';

    const payload: ProfileUpdateData = {
      name: this.form.name.trim(),
      email: this.form.email.trim(),
      linkedin_url: this.normalizeProfileUrl(this.form.linkedin_url, 'linkedin'),
      github_url: this.normalizeProfileUrl(this.form.github_url, 'github'),
      portfolio_url: this.normalizeProfileUrl(this.form.portfolio_url, 'website'),
      university: this.emptyToNull(this.form.university),
      level: this.emptyToNull(this.form.level),
      field_of_study: this.emptyToNull(this.form.field_of_study),
      city: this.emptyToNull(this.form.city),
      phone: this.emptyToNull(this.form.phone),
      bio: this.emptyToNull(this.form.bio),
      cv_path: this.emptyToNull(this.form.cv_path),
    };

    this.authService
      .updateProfile(payload)
      .pipe(
        finalize(() => {
          this.saving = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.fillForm(response.user);
          this.success = response.message ?? 'Espace CV enregistre avec succes.';
          this.saveDone = true;
          this.loadCvAts();

          setTimeout(() => {
            this.saveDone = false;
          }, 4000);
        },
        error: (err) => {
          this.error = this.getErrorMessage(err);
          this.saveDone = false;
        },
      });
  }

  addSkill(): void {
    const skill = this.newSkill.trim();

    if (!skill || this.skillSaving) {
      return;
    }

    if (this.skills.some((item) => item.nom.toLowerCase() === skill.toLowerCase())) {
      this.error = 'Cette competence existe deja dans votre profil.';
      this.cdr.detectChanges();
      return;
    }

    this.skillSaving = true;
    this.error = '';
    this.success = '';

    this.authService
      .addEtudiantCompetence({
        nom: skill,
        niveau: this.normalizeSkillLevel(this.newSkillLevel),
        priorite: 'medium',
      })
      .pipe(
        finalize(() => {
          this.skillSaving = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (response) => {
          this.skills = this.sortSkills([response.competence, ...this.skills]);
          this.newSkill = '';
          this.newSkillLevel = 70;
          this.success = response.message ?? 'Competence ajoutee avec succes.';
        },
        error: (err) => {
          this.error = this.getErrorMessage(err);
        },
      });
  }

  removeSkill(skill: Competence): void {
    if (!skill.id) {
      this.skills = this.skills.filter((item) => item.nom !== skill.nom);
      this.cdr.detectChanges();
      return;
    }

    this.skillSaving = true;
    this.error = '';
    this.success = '';

    this.authService
      .deleteEtudiantCompetence(skill.id)
      .pipe(
        finalize(() => {
          this.skillSaving = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (response) => {
          this.skills = this.skills.filter((item) => item.id !== skill.id);
          this.success = response.message ?? 'Competence supprimee avec succes.';
        },
        error: (err) => {
          this.error = this.getErrorMessage(err);
        },
      });
  }

  addSuggestedSkill(skill: string): void {
    this.newSkill = skill;
  }

  get filteredSuggestions(): string[] {
    return this.suggestedSkills.filter(
      (skill) => !this.skills.some((item) => item.nom.toLowerCase() === skill.toLowerCase()),
    );
  }

  onCvSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    this.cvSaving = true;
    this.error = '';
    this.success = '';
    this.atsLoading = true;

    this.authService
      .uploadCV(file)
      .pipe(
        switchMap((response) => {
          this.fillForm(response.user);
          this.success = response.message ?? 'CV mis a jour avec succes.';

          return this.authService.fetchCurrentUser();
        }),
        switchMap((user) => {
          this.fillForm(user);

          return this.authService.getCvAtsScore(true);
        }),
        catchError((err) => {
          this.error = this.getErrorMessage(err);
          this.ats = this.createAtsFallback(
            err.error?.message ?? 'Impossible de recalculer le score ATS apres import.',
          );

          return of(null);
        }),
        finalize(() => {
          this.cvSaving = false;
          this.atsLoading = false;
          input.value = '';
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (ats) => {
          if (ats) {
            this.ats = ats;
          }
        },
        error: () => {},
      });
  }

  deleteCV(): void {
    if (!this.form.cv_path) {
      return;
    }

    this.cvSaving = true;
    this.error = '';
    this.success = '';
    this.atsLoading = true;

    this.authService
      .deleteCV()
      .pipe(
        switchMap((response) => {
          this.fillForm(response.user);
          this.success = response.message ?? 'CV supprime avec succes.';

          return this.authService.fetchCurrentUser();
        }),
        switchMap((user) => {
          this.fillForm(user);

          return this.authService.getCvAtsScore(true);
        }),
        catchError((err) => {
          this.error = this.getErrorMessage(err);
          this.ats = this.createAtsFallback(
            err.error?.message ?? 'Impossible de recalculer le score ATS apres suppression.',
          );

          return of(null);
        }),
        finalize(() => {
          this.cvSaving = false;
          this.atsLoading = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (ats) => {
          if (ats) {
            this.ats = ats;
          }
        },
        error: () => {},
      });
  }

  getCvName(): string {
    if (!this.form.cv_path) {
      return '';
    }

    return this.form.cv_path.split('/').pop() ?? this.form.cv_path;
  }

  getRingOffset(): number {
    return 201 - (201 * this.ats.score) / 100;
  }

  getPsOffset(): number {
    return 163 - (163 * this.profileCompletion) / 100;
  }

  getAtsScoreClass(): string {
    if (this.ats.score >= 85) {
      return 'ep-ats-score-excellent';
    }

    if (this.ats.score >= 70) {
      return 'ep-ats-score-good';
    }

    if (this.ats.score >= 55) {
      return 'ep-ats-score-medium';
    }

    return 'ep-ats-score-low';
  }

  getAtsCheckClass(check: AtsCheck): string {
    return `ep-ats-check-${check.status}`;
  }

  logout(): void {
    const token = this.authService.getToken();

    this.authService.clearSession();
    void this.router.navigate(['/login']);

    this.authService.logout(token).subscribe({
      next: () => {},
      error: () => {},
    });
  }

  getInitials(): string {
    return this.form.name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ET';
  }

  loadProfileSections(): void {
    this.profileService.getExperiences().subscribe(data => this.experiences = data);
    this.profileService.getFormations().subscribe(data => this.formations = data);
    this.profileService.getCertifications().subscribe(data => this.certifications = data);
    this.profileService.getLangues().subscribe(data => this.langues = data);
    this.profileService.getProjects().subscribe(data => this.projects = data);
  }

  // Experience Methods
  addExperience(): void {
    if (!this.newExp.titre || !this.newExp.entreprise) return;
    this.profileService.addExperience(this.newExp).subscribe(data => {
      this.experiences.unshift(data);
      this.newExp = this.emptyExp();
      this.showAddExp = false;
    });
  }
  deleteExperience(id: number): void {
    if (!confirm('Supprimer cette experience ?')) return;
    this.profileService.deleteExperience(id).subscribe(() => {
      this.experiences = this.experiences.filter(e => e.id !== id);
    });
  }

  // Formation Methods
  addFormation(): void {
    if (!this.newEdu.diplome || !this.newEdu.etablissement) return;
    this.profileService.addFormation(this.newEdu).subscribe(data => {
      this.formations.unshift(data);
      this.newEdu = this.emptyEdu();
      this.showAddEdu = false;
    });
  }
  deleteFormation(id: number): void {
    if (!confirm('Supprimer cette formation ?')) return;
    this.profileService.deleteFormation(id).subscribe(() => {
      this.formations = this.formations.filter(f => f.id !== id);
    });
  }

  // Langue Methods
  addLangue(): void {
    if (this.newLang.langue === 'Autre') {
      this.newLang.langue = this.otherLang;
    }
    if (!this.newLang.langue || !this.newLang.niveau) return;
    this.profileService.addLangue(this.newLang).subscribe(data => {
      this.langues.push(data);
      this.newLang = { langue: '', niveau: '' };
      this.otherLang = '';
      this.showAddLang = false;
    });
  }
  deleteLangue(id: number): void {
    if (!confirm('Supprimer cette langue ?')) return;
    this.profileService.deleteLangue(id).subscribe(() => {
      this.langues = this.langues.filter(l => l.id !== id);
    });
  }

  // Project Methods
  addProject(): void {
    if (!this.newProj.titre) return;
    this.profileService.addProject(this.newProj).subscribe(data => {
      this.projects.push(data);
      this.newProj = { titre: '', description: '' };
      this.showAddProj = false;
    });
  }
  deleteProject(id: number): void {
    if (!confirm('Supprimer ce projet ?')) return;
    this.profileService.deleteProject(id).subscribe(() => {
      this.projects = this.projects.filter(p => p.id !== id);
    });
  }

  // Certification Methods
  addCertification(): void {
    if (!this.newCert.nom || !this.newCert.organisation) return;
    this.profileService.addCertification(this.newCert).subscribe(data => {
      this.certifications.push(data);
      this.newCert = { nom: '', organisation: '', date_obtention: '' };
      this.showAddCert = false;
    });
  }
  deleteCertification(id: number): void {
    if (!confirm('Supprimer cette certification ?')) return;
    this.profileService.deleteCertification(id).subscribe(() => {
      this.certifications = this.certifications.filter(c => c.id !== id);
    });
  }

  private emptyExp(): Experience {
    return { titre: '', entreprise: '', date_debut: '', actuel: false };
  }
  private emptyEdu(): Formation {
    return { diplome: '', etablissement: '', date_debut: '', actuel: false };
  }

  private loadProfileFromSession(): void {
    const user = this.authService.getCurrentUser();

    if (!user) {
      return;
    }

    this.fillForm(user);
    this.loading = false;
  }

  private fillForm(user: AuthUser): void {
    this.form = {
      name: user.name ?? '',
      email: user.email ?? '',
      linkedin_url: user.linkedin_url ?? '',
      github_url: user.github_url ?? '',
      portfolio_url: user.portfolio_url ?? '',
      university: user.university ?? '',
      level: user.level ?? '',
      field_of_study: user.field_of_study ?? '',
      city: user.city ?? '',
      phone: user.phone ?? '',
      bio: user.bio ?? '',
      cv_path: user.cv_path ?? '',
    };
    if (this.skills.length === 0 && (user.skills?.length ?? 0) > 0) {
      this.skills = (user.skills ?? []).map((skill, index) => ({
        id: -1 * (index + 1),
        user_id: user.id,
        nom: skill,
        niveau: 70,
        priorite: 'medium',
      }));
    }
    this.profilePhotoUrl = user.profile_photo_url ?? null;
    this.cvUrl = user.cv_url ?? null;
  }

  private loadCompetences(): void {
    this.authService.getEtudiantCompetences().subscribe({
      next: (competences) => {
        this.skills = this.sortSkills(competences);
        this.cdr.detectChanges();
      },
      error: () => {},
    });
  }

  private loadCvAts(forceRefresh = false): void {
    this.atsLoading = true;

    this.authService
      .getCvAtsScore(forceRefresh)
      .pipe(
        finalize(() => {
          this.atsLoading = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.ats = response;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.ats = this.createAtsFallback(
            err.error?.message ?? 'Impossible de charger le score ATS reel pour le moment.',
          );
          this.cdr.detectChanges();
        },
      });
  }

  private createAtsFallback(summary: string): CvAtsResponse {
    return {
      message: '',
      score: 0,
      grade: 'En attente',
      summary,
      checks: [],
      matched_keywords: [],
      missing_keywords: [],
      tips: [],
      provider: 'ATS Parser',
      provider_version: '',
      live: false,
      analyzed_at: null,
      parsed_skills: [],
      years_experience: 0,
      confidence: null,
    };
  }

  private emptyForm(): CvProfileForm {
    return {
      name: '',
      email: '',
      linkedin_url: '',
      github_url: '',
      portfolio_url: '',
      university: '',
      level: '',
      field_of_study: '',
      city: '',
      phone: '',
      bio: '',
      cv_path: '',
    };
  }

  private emptyToNull(value: string | null | undefined): string | null {
    const cleaned = value?.trim() ?? '';

    return cleaned === '' ? null : cleaned;
  }

  private normalizeProfileUrl(
    value: string | null | undefined,
    type: 'linkedin' | 'github' | 'website',
  ): string | null {
    const cleaned = value?.trim() ?? '';

    if (!cleaned) {
      return null;
    }

    if (/^https?:\/\//i.test(cleaned)) {
      return cleaned;
    }

    const withoutPrefix = cleaned
      .replace(/^linkedin\.com\/in\//i, '')
      .replace(/^www\.linkedin\.com\/in\//i, '')
      .replace(/^github\.com\//i, '')
      .replace(/^www\.github\.com\//i, '');

    if (type === 'linkedin') {
      return `https://www.linkedin.com/in/${withoutPrefix}`;
    }

    if (type === 'github') {
      return `https://github.com/${withoutPrefix}`;
    }

    return `https://${cleaned}`;
  }

  private getErrorMessage(err: any): string {
    const errors = err.error?.errors;

    if (errors) {
      const firstKey = Object.keys(errors)[0];
      const firstMessage = errors[firstKey]?.[0];

      if (firstMessage) {
        return firstMessage;
      }
    }

    return err.error?.message ?? 'Impossible de mettre a jour votre espace CV.';
  }

  private normalizeSkillLevel(value: number): number {
    return Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  }

  private sortSkills(skills: Competence[]): Competence[] {
    return [...skills].sort((a, b) => {
      if (b.niveau !== a.niveau) {
        return b.niveau - a.niveau;
      }

      return a.nom.localeCompare(b.nom);
    });
  }
}
