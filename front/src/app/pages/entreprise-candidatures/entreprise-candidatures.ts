import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, ChangeDetectorRef, HostListener } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, Candidature } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';

@Component({
  selector: 'app-entreprise-candidatures',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './entreprise-candidatures.html',
  styleUrls: ['./entreprise-candidatures.css', '../../shared/student-sidebar.css']
})
export class EntrepriseCandidatures implements OnInit {
  private readonly TOP_CANDIDATURE_THRESHOLD = 60;
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private changeDetector = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  public candidatures: Candidature[] = [];
  public filteredCandidatures: Candidature[] = [];
  public loading = true;
  public error = '';
  public info = '';
  public userData: any = null;
  public downloadingId: number | null = null;
  public searchQuery = '';

  // UI State
  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;

  get profilePhotoUrl(): string | null {
    return this.userData?.profile_photo_url || null;
  }

  get currentUserName(): string {
    return this.userData?.name || 'Entreprise';
  }

  ngOnInit(): void {
    this.unreadMessages.init('entreprise');
    this.route.queryParamMap.subscribe((params) => {
      this.searchQuery = params.get('search')?.trim() ?? '';
      this.filterCandidatures();
      this.changeDetector.detectChanges();
    });
    this.loadCandidatures();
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

  loadCandidatures(): void {
    this.loading = true;
    this.error = '';

    this.authService.getEntrepriseCandidatures().subscribe({
      next: (data) => {
        this.candidatures = data;
        this.filterCandidatures();
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Erreur lors du chargement des candidatures.';
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  filterCandidatures(): void {
    let result: Candidature[];

    if (!this.searchQuery.trim()) {
      result = [...this.candidatures];
    } else {
      const q = this.searchQuery.toLowerCase().trim();
      result = this.candidatures.filter(c =>
        (c.etudiant?.name || '').toLowerCase().includes(q) ||
        (c.etudiant?.email || '').toLowerCase().includes(q) ||
        (c.offre?.titre || '').toLowerCase().includes(q)
      );
    }

    this.filteredCandidatures = this.sortCandidatures(result);
  }

  isTopCandidature(candidature: Candidature): boolean {
    return Boolean(
      candidature.top_candidature
      || (
        (candidature.match_score ?? 0) >= this.TOP_CANDIDATURE_THRESHOLD
        && candidature.required_skills_mastered === true
      )
    );
  }

  private sortCandidatures(candidatures: Candidature[]): Candidature[] {
    return [...candidatures].sort((left, right) => {
      const leftTop = this.isTopCandidature(left);
      const rightTop = this.isTopCandidature(right);

      if (leftTop !== rightTop) {
        return Number(rightTop) - Number(leftTop);
      }

      const scoreDiff = (right.match_score ?? 0) - (left.match_score ?? 0);
      if (scoreDiff !== 0) {
        return scoreDiff;
      }

      return new Date(right.created_at ?? 0).getTime() - new Date(left.created_at ?? 0).getTime();
    });
  }

  // Refusal Modal State
  public showRefusalModal = false;
  public selectedCandidature: Candidature | null = null;
  public refusalReason = '';
  public isSubmittingRefusal = false;
  
  public predefinedRefusalReasons = [
    { label: 'Compétence manquante', value: "Votre profil est intéressant, mais il vous manque certaines compétences techniques clés requises pour ce poste." },
    { label: 'Maîtrise insuffisante', value: "La maîtrise des compétences techniques demandées est jugée insuffisante pour les besoins actuels de l'équipe." },
    { label: 'Places limitées (Complet)', value: "Nous avons atteint le nombre maximum de stagiaires pour cette période. Nous ne pouvons malheureusement pas accepter plus de candidatures." },
    { label: 'Profil non correspondant', value: "Votre profil et vos expériences ne correspondent pas exactement aux attentes spécifiques de cette offre de stage." },
    { label: 'Autre motif...', value: "" }
  ];

  public onPredefinedReasonChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const value = select.value;
    if (value) {
      this.refusalReason = value;
    }
  }

  updateStatut(candidature: Candidature, newStatut: string): void {
    if (!candidature.id) return;

    if (newStatut === 'refusee') {
      this.selectedCandidature = candidature;
      this.refusalReason = '';
      this.showRefusalModal = true;
      return;
    }

    this.confirmUpdateStatut(candidature, newStatut);
  }

  confirmUpdateStatut(candidature: Candidature, newStatut: string, reason?: string): void {
    if (!candidature.id) return;
    
    this.authService.updateCandidatureStatut(candidature.id, newStatut, reason).subscribe({
      next: (res) => {
        this.info = res.message ?? 'Statut mis à jour.';
        candidature.statut = newStatut;
        if (reason) candidature.refusal_reason = reason;
        
        if (newStatut === 'acceptee') {
          this.loadCandidatures();
        }
        
        this.showRefusalModal = false;
        this.selectedCandidature = null;
        this.changeDetector.detectChanges();
        
        setTimeout(() => this.info = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Erreur lors de la mise à jour.';
        this.showRefusalModal = false;
        this.changeDetector.detectChanges();
        setTimeout(() => this.error = '', 4000);
      }
    });
  }

  submitRefusal(): void {
    if (!this.selectedCandidature) return;
    this.isSubmittingRefusal = true;
    
    this.authService.updateCandidatureStatut(this.selectedCandidature.id, 'refusee', this.refusalReason).subscribe({
      next: (res) => {
        this.info = res.message ?? 'Statut mis à jour.';
        if (this.selectedCandidature) {
          this.selectedCandidature.statut = 'refusee';
          this.selectedCandidature.refusal_reason = this.refusalReason;
        }
        this.showRefusalModal = false;
        this.selectedCandidature = null;
        this.isSubmittingRefusal = false;
        this.changeDetector.detectChanges();
        setTimeout(() => this.info = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Erreur lors de la mise à jour.';
        this.isSubmittingRefusal = false;
        this.changeDetector.detectChanges();
        setTimeout(() => this.error = '', 4000);
      }
    });
  }

  closeRefusalModal(): void {
    this.showRefusalModal = false;
    this.selectedCandidature = null;
    this.refusalReason = '';
  }

  generateConvention(candidature: Candidature): void {
    if (!candidature.id) return;
    
    this.downloadingId = candidature.id;
    this.authService.downloadConvention(candidature.id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Convention_${candidature.etudiant?.name?.replace(/\s+/g, '_') || 'Stage'}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        this.downloadingId = null;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = 'Erreur lors de la génération de la convention.';
        this.downloadingId = null;
        this.changeDetector.detectChanges();
        setTimeout(() => this.error = '', 4000);
      }
    });
  }

  openConversation(candidature: Candidature): void {
    if (candidature.conversation?.id) {
      void this.router.navigate(['/entreprise/messages'], {
        queryParams: { conversation_id: candidature.conversation.id }
      });
    }
  }

  viewCandidatProfil(candidature: Candidature): void {
    if (!candidature.id) {
      return;
    }

    void this.router.navigate(['/entreprise/candidatures', candidature.id, 'profil']);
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
    if (!target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }
  }
}
