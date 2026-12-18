import { CommonModule }                        from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule }                          from '@angular/forms';
import { Router, RouterLink }                   from '@angular/router';
import { finalize }                             from 'rxjs';
import { AuthService }                          from '../../services/auth';
import { Candidature, CandidatureService }      from '../../services/candidature';
import { UnreadMessagesService }                from '../../services/unread-messages';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

@Component({
  selector: 'app-etudiant-candidatures',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StudentTopbarComponent],
  templateUrl: './etudiant-candidatures.html',
  styleUrls: ['./etudiant-candidatures.css', '../../shared/student-sidebar.css']
})
export class EtudiantCandidatures implements OnInit {

  private candidatureService = inject(CandidatureService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  // ── Data ──────────────────────────────────────────────────────────────────
  candidatures: Candidature[] = [];
  filtered:     Candidature[] = [];
  currentUserName = 'Etudiant';
  profilePhotoUrl: string | null = null;
  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  loading = true;
  error   = '';
  success = '';

  // ── UI ────────────────────────────────────────────────────────────────────
  activeFilter: 'all' | 'en_attente' | 'acceptee' | 'refusee' = 'all';
  searchQuery  = '';
  viewMode: 'cards' | 'list' = 'cards';

  // ── Delete modal ──────────────────────────────────────────────────────────
  deleteModal: {
    open:         boolean;
    candidature:  Candidature | null;
    loading:      boolean;
  } = { open: false, candidature: null, loading: false };

  feedbackModal: {
    open: boolean;
    candidature: Candidature | null;
  } = { open: false, candidature: null };

  // ── Company color palette ─────────────────────────────────────────────────
  private colorPalette = [
    'linear-gradient(135deg,#853953,#612D53)',
    'linear-gradient(135deg,#612D53,#853953)',
    'linear-gradient(135deg,#1e40af,#3b82f6)',
    'linear-gradient(135deg,#1a6b5a,#2a9d7c)',
    'linear-gradient(135deg,#7c3aed,#a78bfa)',
    'linear-gradient(135deg,#c2410c,#fb923c)',
    'linear-gradient(135deg,#0f766e,#2dd4bf)',
    'linear-gradient(135deg,#1d4ed8,#60a5fa)',
  ];

  // ─────────────────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.unreadMessages.init('etudiant');
    this.loadUserFromSession();
    this.loadCandidatures();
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

  loadCandidatures(): void {
    this.loading = true;
    this.error   = '';
    this.success = '';
    this.filtered = [];

    this.candidatureService.getEtudiantCandidatures().pipe(
      finalize(() => {
        this.loading = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: (list) => {
        this.candidatures = list;
        this.applyFilters();
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        if (err.name === 'TimeoutError') {
          this.error = 'Laravel ne repond pas. Verifiez que php artisan serve est lance.';
          this.changeDetector.detectChanges();
          return;
        }

        this.error = err.error?.message ?? 'Impossible de charger vos candidatures.';
        this.changeDetector.detectChanges();
      }
    });
  }

  // ── Filters ───────────────────────────────────────────────────────────────

  setFilter(f: typeof this.activeFilter): void {
    this.activeFilter = f;
    this.applyFilters();
  }

  applyFilters(): void {
    let result = [...this.candidatures];

    // Status filter
    if (this.activeFilter !== 'all') {
      result = result.filter(c => c.statut === this.activeFilter);
    }

    // Search filter
    const q = this.searchQuery.toLowerCase().trim();
    if (q) {
      result = result.filter(c =>
        (c.offre?.titre        ?? '').toLowerCase().includes(q) ||
        (c.offre?.entreprise?.name ?? '').toLowerCase().includes(q) ||
        (c.offre?.lieu         ?? '').toLowerCase().includes(q)
      );
    }

    this.filtered = result;
    this.changeDetector.detectChanges();
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  openDeleteModal(c: Candidature): void {
    this.deleteModal = { open: true, candidature: c, loading: false };
    document.body.style.overflow = 'hidden';
  }

  closeDeleteModal(): void {
    this.deleteModal.open = false;
    document.body.style.overflow = '';
    setTimeout(() => { this.deleteModal.candidature = null; }, 400);
  }

  openFeedbackModal(candidature: Candidature): void {
    if (!candidature.refusal_reason) {
      return;
    }

    this.feedbackModal = { open: true, candidature };
    document.body.style.overflow = 'hidden';
    this.changeDetector.detectChanges();
  }

  closeFeedbackModal(): void {
    this.feedbackModal.open = false;
    document.body.style.overflow = '';
    setTimeout(() => {
      this.feedbackModal.candidature = null;
      this.changeDetector.detectChanges();
    }, 300);
  }

  confirmDelete(): void {
    const c = this.deleteModal.candidature;
    if (!c?.id) return;

    this.error = '';
    this.success = '';
    this.deleteModal.loading = true;
    this.changeDetector.detectChanges();

    this.candidatureService.deleteCandidature(c.id).pipe(
      finalize(() => {
        this.deleteModal.loading = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: () => {
        this.candidatures = this.candidatures.filter(x => x.id !== c.id);
        this.applyFilters();
        this.success = 'Candidature supprimee avec succes.';
        this.closeDeleteModal();
        this.clearSuccessMessageLater();
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Impossible de supprimer la candidature.';
        this.closeDeleteModal();
        this.changeDetector.detectChanges();
      }
    });
  }

  private clearSuccessMessageLater(): void {
    window.setTimeout(() => {
      this.success = '';
      this.changeDetector.detectChanges();
    }, 4500);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  countByStatus(status: string): number {
    return this.candidatures.filter(c => c.statut === status).length;
  }

  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      en_attente: 'En attente',
      acceptee:   'Acceptée',
      refusee:    'Refusée',
    };
    return map[status] ?? status;
  }

  getStatusIcon(status: string): string {
    const map: Record<string, string> = {
      en_attente: 'fa-solid fa-clock',
      acceptee:   'fa-solid fa-circle-check',
      refusee:    'fa-solid fa-circle-xmark',
    };
    return map[status] ?? 'fa-solid fa-circle';
  }

  getCompanyInitial(c: Candidature): string {
    const name = c.offre?.entreprise?.name ?? c.offre?.titre ?? '?';
    return name.charAt(0).toUpperCase();
  }

  getCompanyColor(c: Candidature): string {
    const id = c.offre?.entreprise?.id ?? c.id ?? 0;
    return this.colorPalette[id % this.colorPalette.length];
  }

  getDaysAgo(dateStr: string | Date | undefined): string {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "Aujourd'hui";
    if (days === 1) return 'Hier';
    if (days < 7)  return `Il y a ${days} jours`;
    if (days < 30) return `Il y a ${Math.floor(days/7)} semaine${Math.floor(days/7)>1?'s':''}`;
    return `Il y a ${Math.floor(days/30)} mois`;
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

  canDelete(candidature: Candidature): boolean {
    return candidature.statut !== 'acceptee' && !candidature.conversation?.id;
  }

  openConversation(candidature: Candidature): void {
    const conversationId = candidature.conversation?.id;

    if (!conversationId) {
      return;
    }

    void this.router.navigate(['/etudiant/messages'], {
      queryParams: { conversation: conversationId },
    });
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
}
