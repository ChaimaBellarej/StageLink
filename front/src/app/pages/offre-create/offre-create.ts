import { CommonModule } from '@angular/common';
import { Component, inject, ChangeDetectorRef, HostListener, OnDestroy, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth';
import { Offre, OffrePayload, OffreService } from '../../services/offre';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';

interface RequiredSkillFormItem {
  nom: string;
  niveau: number;
}

type OffreFormData = Omit<OffrePayload, 'competences_requises'> & {
  competences_requises: RequiredSkillFormItem[];
};

@Component({
  selector: 'app-offre-create',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './offre-create.html',
  styleUrls: ['./offre-create.css', '../../shared/student-sidebar.css']
})
export class OffreCreate implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private offreService = inject(OffreService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  public unreadMessages = inject(UnreadMessagesService);
  private redirectTimer: ReturnType<typeof setTimeout> | null = null;

  public formData: OffreFormData = {
    titre: '',
    description: '',
    lieu: '',
    type_stage: 'Stage PFE',
    date_limite: '',
    statut: 'publiee',
    remuneration: null as number | null,
    competences_requises: [] as RequiredSkillFormItem[]
  };

  /** Toggle UI : true = stage rémunéré, false = non rémunéré */
  public estRemunere = false;
  public skillDraft: RequiredSkillFormItem = {
    nom: '',
    niveau: 70
  };

  public loading = false;
  public pageLoading = false;
  public error = '';
  public info = '';
  public userData: any = null;
  public isEditMode = false;
  public editingOffreId: number | null = null;

  // UI State
  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;

  ngOnInit(): void {
    this.unreadMessages.init('entreprise');
    this.loadUser();
    this.route.paramMap.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((params) => {
      const idParam = params.get('id');
      const offreId = idParam ? Number(idParam) : null;

      if (offreId && Number.isFinite(offreId) && offreId > 0) {
        this.isEditMode = true;
        this.editingOffreId = offreId;
        this.loadOfferForEdit(offreId);
        return;
      }

      this.isEditMode = false;
      this.editingOffreId = null;
      this.resetForm();
      this.changeDetector.detectChanges();
    });
  }

  ngOnDestroy(): void {
    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
      this.redirectTimer = null;
    }
  }

  loadUser(): void {
    const cachedUser = this.authService.getCurrentUser();
    if (cachedUser) {
      this.userData = cachedUser;
      this.changeDetector.detectChanges();
    }

    this.authService.fetchCurrentUser().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (user) => {
        this.userData = user;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.changeDetector.detectChanges();
      }
    });
  }

  /** Appelé quand le toggle rémunération change */
  public toggleRemuneration(): void {
    this.estRemunere = !this.estRemunere;
    if (!this.estRemunere) {
      this.formData.remuneration = null;
    }
  }

  onSubmit(): void {
    if (!this.formData.titre || !this.formData.description) {
      this.error = 'Le titre et la description sont obligatoires.';
      return;
    }

    // Si non rémunéré, on force null
    if (!this.estRemunere) {
      this.formData.remuneration = null;
    }

    if (this.skillDraft.nom.trim() !== '') {
      this.addRequiredSkill();
    }

    this.loading = true;
    this.error = '';
    this.info = '';

    const request$ = this.isEditMode && this.editingOffreId
      ? this.offreService.updateEntrepriseOffre(this.editingOffreId, this.formData)
      : this.offreService.createEntrepriseOffre(this.formData);

    request$.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => {
        if (this.formData.statut === 'publiee') {
          this.loading = false;
          this.changeDetector.detectChanges();
          void this.router.navigate(['/entreprise/offres'], {
            state: {
              publishToast: this.isEditMode
                ? 'Les modifications ont ete enregistrees et l offre est visible par les etudiants.'
                : 'Votre offre a ete publiee avec succes.'
            }
          });
          return;
        }

        this.info = this.isEditMode
          ? 'Offre mise a jour avec succes !'
          : 'Offre creee avec succes !';
        this.loading = false;
        this.changeDetector.detectChanges();

        this.redirectTimer = setTimeout(() => {
          void this.router.navigate(['/entreprise/offres']);
        }, 1500);
      },
      error: (err) => {
        this.error = this.extractErrorMessage(err);
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  get breadcrumbLabel(): string {
    return this.isEditMode ? "Modifier l'offre" : 'Nouvelle Offre';
  }

  get heroTitlePrefix(): string {
    return this.isEditMode ? 'Modifier' : 'Nouvelle';
  }

  get heroSubtitle(): string {
    return this.isEditMode
      ? "Mettez a jour votre offre meme apres publication."
      : 'Remplissez les details pour publier votre annonce de stage.';
  }

  get submitLabel(): string {
    if (this.loading) {
      return this.isEditMode ? 'Enregistrement...' : 'Publication...';
    }

    return this.isEditMode ? 'Enregistrer les modifications' : "Publier l'offre";
  }

  public addRequiredSkill(): void {
    const name = this.skillDraft.nom.trim();

    if (!name) {
      return;
    }

    const normalized = name.toLowerCase();

    if (this.formData.competences_requises.some((skill) => skill.nom.toLowerCase() === normalized)) {
      this.error = 'Cette competence a deja ete ajoutee.';
      this.changeDetector.detectChanges();
      return;
    }

    this.formData.competences_requises = [
      ...this.formData.competences_requises,
      {
        nom: name,
        niveau: this.normalizeLevel(this.skillDraft.niveau)
      }
    ];

    this.skillDraft = {
      nom: '',
      niveau: 70
    };
    this.error = '';
    this.changeDetector.detectChanges();
  }

  public removeRequiredSkill(index: number): void {
    this.formData.competences_requises = this.formData.competences_requises.filter((_, i) => i !== index);
    this.changeDetector.detectChanges();
  }

  public addSkillFromEnter(event: Event): void {
    event.preventDefault();
    this.addRequiredSkill();
  }

  // UI Toggles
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
  }

  public getInitials(name?: string): string {
    const targetName = name || this.userData?.name || 'EN';
    return targetName.split(' ').map((n:any) => n[0]).join('').toUpperCase().substring(0, 2);
  }

  public logout(): void {
    const role = this.authService.getRole();
    const loginRoute = this.authService.getLoginRoute(role);
    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target && !target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }
  }

  private normalizeLevel(value: number): number {
    return Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  }

  private loadOfferForEdit(offreId: number): void {
    this.pageLoading = true;
    this.error = '';
    this.info = '';

    this.offreService.getOffre(offreId).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (offre) => {
        this.hydrateForm(offre);
        this.pageLoading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = this.extractErrorMessage(err) || "Impossible de charger l'offre a modifier.";
        this.pageLoading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  private hydrateForm(offre: Offre): void {
    const remunerationValue = offre.remuneration !== null && offre.remuneration !== undefined
      ? Number(offre.remuneration)
      : null;

    this.formData = {
      titre: offre.titre ?? '',
      description: offre.description ?? '',
      lieu: offre.lieu ?? '',
      type_stage: offre.type_stage ?? 'Stage PFE',
      date_limite: offre.date_limite ? String(offre.date_limite).slice(0, 10) : '',
      statut: offre.statut ?? 'publiee',
      remuneration: remunerationValue !== null && remunerationValue > 0 ? remunerationValue : null,
      competences_requises: (offre.competences_requises ?? []).map((skill) => ({
        nom: skill.nom,
        niveau: this.normalizeLevel(skill.niveau)
      }))
    };

    this.estRemunere = this.formData.remuneration !== null;
    this.skillDraft = {
      nom: '',
      niveau: 70
    };
  }

  private resetForm(): void {
    this.formData = {
      titre: '',
      description: '',
      lieu: '',
      type_stage: 'Stage PFE',
      date_limite: '',
      statut: 'publiee',
      remuneration: null,
      competences_requises: []
    };
    this.estRemunere = false;
    this.skillDraft = {
      nom: '',
      niveau: 70
    };
    this.pageLoading = false;
    this.loading = false;
    this.error = '';
    this.info = '';
  }

  private extractErrorMessage(err: any): string {
    const validationErrors = err?.error?.errors;

    if (validationErrors && typeof validationErrors === 'object') {
      const firstError = Object.values(validationErrors)[0];

      if (Array.isArray(firstError) && firstError.length > 0) {
        return String(firstError[0]);
      }
    }

    return err?.error?.message ?? "Erreur lors de l'enregistrement de l'offre.";
  }
}
