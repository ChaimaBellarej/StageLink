import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, ChangeDetectorRef, HostListener } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, Offre } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';

interface RequiredSkillFormItem {
  nom: string;
  niveau: number;
}

@Component({
  selector: 'app-entreprise-offres',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './entreprise-offres.html',
  styleUrls: ['./entreprise-offres.css', '../../shared/student-sidebar.css']
})
export class EntrepriseOffres implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private changeDetector = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  public offres: Offre[] = [];
  public filteredOffres: Offre[] = [];
  public loading = true;
  public error = '';
  public info = '';
  public publishToast = {
    open: false,
    title: '',
    description: '',
  };
  public userData: any = null;
  public searchQuery = '';
  private publishToastTimer: ReturnType<typeof setTimeout> | null = null;

  public editModal = {
    open: false,
    saving: false,
    offre: null as Offre | null,
  };
  public deleteModal = {
    open: false,
    loading: false,
    offre: null as Offre | null,
  };
  public editForm = {
    titre: '',
    description: '',
    lieu: '',
    type_stage: 'Stage PFE',
    date_limite: '',
    statut: 'publiee',
    remuneration: null as number | null,
    competences_requises: [] as RequiredSkillFormItem[],
  };
  public editEstRemunere = false;
  public editSkillDraft: RequiredSkillFormItem = {
    nom: '',
    niveau: 70,
  };
  // UI State
  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;

  ngOnInit(): void {
    this.unreadMessages.init('entreprise');
    this.consumeNavigationToast();
    this.route.queryParamMap.subscribe((params) => {
      this.searchQuery = params.get('search')?.trim() ?? '';
      this.filterOffres();
      this.changeDetector.detectChanges();
    });
    this.loadOffres();
    this.loadUser();
  }

  loadUser(): void {
    const cachedUser = this.authService.getCurrentUser();
    if (cachedUser) {
      this.userData = cachedUser;
      this.changeDetector.detectChanges();
    }

    this.authService.fetchCurrentUser().subscribe({
      next: (user) => {
        this.userData = user;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.changeDetector.detectChanges();
      }
    });
  }

  loadOffres(): void {
    this.loading = true;
    this.error = '';

    this.authService.getEntrepriseOffres().subscribe({
      next: (data) => {
        this.offres = data;
        this.filterOffres();
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Erreur lors du chargement de vos offres.';
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  filterOffres(): void {
    if (!this.searchQuery.trim()) {
      this.filteredOffres = [...this.offres];
    } else {
      const q = this.searchQuery.toLowerCase().trim();
      this.filteredOffres = this.offres.filter(o =>
        (o.titre || '').toLowerCase().includes(q) ||
        (o.lieu || '').toLowerCase().includes(q) ||
        (o.type_stage || '').toLowerCase().includes(q)
      );
    }
  }

  updateStatut(offre: Offre, newStatut: string): void {
    if (!offre.id) return;

    this.authService.updateOffreStatut(offre.id, newStatut).subscribe({
      next: (res) => {
        if (newStatut === 'publiee') {
          offre.statut = newStatut;
          this.showPublishToast(
            'Offre publiee',
            'Votre offre est maintenant visible par les etudiants.'
          );
          return;
        }
        this.info = res.message ?? 'Statut mis à jour.';
        offre.statut = newStatut;
        setTimeout(() => this.info = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Erreur lors de la mise à jour.';
        setTimeout(() => this.error = '', 4000);
      }
    });
  }

  openDeleteModal(offre: Offre): void {
    this.deleteModal = {
      open: true,
      loading: false,
      offre,
    };
    document.body.style.overflow = 'hidden';
    this.changeDetector.detectChanges();
  }

  closeDeleteModal(): void {
    this.deleteModal.open = false;
    this.deleteModal.loading = false;
    document.body.style.overflow = '';
    setTimeout(() => {
      this.deleteModal.offre = null;
      this.changeDetector.detectChanges();
    }, 200);
  }

  confirmDeleteOffre(): void {
    const offre = this.deleteModal.offre;
    if (!offre?.id) {
      return;
    }

    this.deleteModal.loading = true;
    this.error = '';
    this.info = '';
    this.changeDetector.detectChanges();

    this.authService.deleteOffre(offre.id).subscribe({
      next: (res) => {
        this.info = res.message ?? 'Offre supprimee.';
        this.offres = this.offres.filter((item) => item.id !== offre.id);
        this.filterOffres();
        this.closeDeleteModal();
        this.changeDetector.detectChanges();
        setTimeout(() => this.info = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Erreur lors de la suppression.';
        this.closeDeleteModal();
        this.changeDetector.detectChanges();
        setTimeout(() => this.error = '', 4000);
      }
    });
  }

  openEditModal(offre: Offre): void {
    const remunerationValue = offre.remuneration !== null && offre.remuneration !== undefined
      ? Number(offre.remuneration)
      : null;

    this.editModal = {
      open: true,
      saving: false,
      offre,
    };
    this.editForm = {
      titre: offre.titre ?? '',
      description: offre.description ?? '',
      lieu: offre.lieu ?? '',
      type_stage: offre.type_stage ?? 'Stage PFE',
      date_limite: offre.date_limite ? String(offre.date_limite).slice(0, 10) : '',
      statut: offre.statut ?? 'publiee',
      remuneration: remunerationValue !== null && remunerationValue > 0 ? remunerationValue : null,
      competences_requises: (offre.competences_requises ?? []).map((skill) => ({
        nom: skill.nom,
        niveau: Math.max(0, Math.min(100, Math.round(Number(skill.niveau) || 0))),
      })),
    };
    this.editEstRemunere = this.editForm.remuneration !== null;
    this.editSkillDraft = { nom: '', niveau: 70 };
    document.body.style.overflow = 'hidden';
    this.changeDetector.detectChanges();
  }

  closeEditModal(): void {
    this.editModal.open = false;
    this.editModal.saving = false;
    document.body.style.overflow = '';
    setTimeout(() => {
      this.editModal.offre = null;
      this.changeDetector.detectChanges();
    }, 200);
  }

  toggleEditRemuneration(): void {
    this.editEstRemunere = !this.editEstRemunere;
    if (!this.editEstRemunere) {
      this.editForm.remuneration = null;
    }
  }

  addEditSkill(): void {
    const name = this.editSkillDraft.nom.trim();

    if (!name) {
      return;
    }

    const normalized = name.toLowerCase();
    if (this.editForm.competences_requises.some((skill) => skill.nom.toLowerCase() === normalized)) {
      this.error = 'Cette competence a deja ete ajoutee.';
      this.changeDetector.detectChanges();
      return;
    }

    this.editForm.competences_requises = [
      ...this.editForm.competences_requises,
      {
        nom: name,
        niveau: Math.max(0, Math.min(100, Math.round(Number(this.editSkillDraft.niveau) || 0))),
      },
    ];

    this.editSkillDraft = { nom: '', niveau: 70 };
    this.error = '';
    this.changeDetector.detectChanges();
  }

  removeEditSkill(index: number): void {
    this.editForm.competences_requises = this.editForm.competences_requises.filter((_, i) => i !== index);
    this.changeDetector.detectChanges();
  }

  addEditSkillFromEnter(event: Event): void {
    event.preventDefault();
    this.addEditSkill();
  }

  submitEditOffre(): void {
    const offre = this.editModal.offre;

    if (!offre?.id) {
      return;
    }

    if (!this.editForm.titre.trim() || !this.editForm.description.trim()) {
      this.error = 'Le titre et la description sont obligatoires.';
      this.changeDetector.detectChanges();
      return;
    }

    if (this.editSkillDraft.nom.trim()) {
      this.addEditSkill();
    }

    this.editModal.saving = true;
    this.error = '';
    this.info = '';

    if (!this.editEstRemunere) {
      this.editForm.remuneration = null;
    }

    this.authService.updateOffre(offre.id, {
      ...this.editForm,
      titre: this.editForm.titre.trim(),
      description: this.editForm.description.trim(),
      lieu: this.editForm.lieu.trim(),
      competences_requises: this.editForm.competences_requises,
      remuneration: this.editEstRemunere ? this.editForm.remuneration : null,
    }).subscribe({
      next: (res) => {
        const updatedOffre = res.offre;
        this.offres = this.offres.map((item) => item.id === updatedOffre.id ? updatedOffre : item);
        this.filterOffres();
        this.editModal.saving = false;
        this.closeEditModal();

        if (updatedOffre.statut === 'publiee') {
          this.showPublishToast(
            'Offre publiee',
            'Les modifications ont ete enregistrees et l offre est visible par les etudiants.'
          );
          return;
        }

        this.info = res.message ?? 'Offre mise a jour avec succes.';
        this.changeDetector.detectChanges();
        setTimeout(() => this.info = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message ?? "Erreur lors de la mise a jour de l'offre.";
        this.editModal.saving = false;
        this.changeDetector.detectChanges();
        setTimeout(() => this.error = '', 4000);
      }
    });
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
    if (this.avatarMenuOpen) {
      //
    }
  }

  public getInitials(name?: string): string {
    const targetName = name || this.userData?.name || 'EN';
    return targetName.split(' ').map((n: any) => n[0]).join('').toUpperCase().substring(0, 2);
  }

  public logout(): void {
    const role = this.authService.getRole();
    const loginRoute = this.authService.getLoginRoute(role);
    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
  }

  public closePublishToast(): void {
    this.publishToast.open = false;
    if (this.publishToastTimer) {
      clearTimeout(this.publishToastTimer);
      this.publishToastTimer = null;
    }
    this.changeDetector.detectChanges();
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target && !target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }
  }

  private showPublishToast(title: string, description: string): void {
    this.info = '';
    this.publishToast = {
      open: true,
      title,
      description,
    };

    if (this.publishToastTimer) {
      clearTimeout(this.publishToastTimer);
    }

    this.publishToastTimer = setTimeout(() => {
      this.publishToast.open = false;
      this.publishToastTimer = null;
      this.changeDetector.detectChanges();
    }, 4200);

    this.changeDetector.detectChanges();
  }

  private consumeNavigationToast(): void {
    const nav = this.router.getCurrentNavigation();
    const publishToast = nav?.extras?.state?.['publishToast'] as string | undefined;
    const historyToast = history.state?.publishToast as string | undefined;
    const description = publishToast ?? historyToast;

    if (!description) {
      return;
    }

    this.showPublishToast('Offre publiee', description);

    if (history.state?.publishToast) {
      const nextState = { ...history.state };
      delete nextState.publishToast;
      history.replaceState(nextState, document.title, this.router.url);
    }
  }
}
