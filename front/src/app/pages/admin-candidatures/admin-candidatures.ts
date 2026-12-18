import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { Candidature, CandidatureService } from '../../services/candidature';
import { AdminSidebar } from '../../components/admin-sidebar/admin-sidebar';

@Component({
  selector: 'app-admin-candidatures',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminSidebar],
  templateUrl: './admin-candidatures.html',
  styleUrl: './admin-candidatures.css'
})
export class AdminCandidatures implements OnInit {
  private candidatureService = inject(CandidatureService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private changeDetector = inject(ChangeDetectorRef);

  candidatures: Candidature[] = [];
  searchTerm = '';
  filterStatut = '';
  loading = true;
  error = '';
  info = '';
  deleteModal = {
    open: false,
    loading: false,
    candidature: null as Candidature | null,
  };

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.searchTerm = params.get('search') ?? '';
      this.filterStatut = params.get('statut') ?? '';
      this.changeDetector.detectChanges();
    });

    this.loadCandidatures();
  }

  loadCandidatures(): void {
    this.loading = true;
    this.candidatureService.getAdminCandidatures().subscribe({
      next: (data) => {
        this.candidatures = data;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = 'Impossible de charger les candidatures.';
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  get filteredCandidatures(): Candidature[] {
    let list = this.candidatures;

    if (this.filterStatut) {
      list = list.filter(c => c.statut === this.filterStatut);
    }

    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase();
      list = list.filter(c => 
        c.etudiant?.name.toLowerCase().includes(term) || 
        c.offre?.titre.toLowerCase().includes(term) ||
        c.offre?.entreprise?.name.toLowerCase().includes(term)
      );
    }

    return list;
  }

  openDeleteModal(candidature: Candidature): void {
    this.deleteModal = {
      open: true,
      loading: false,
      candidature,
    };
    document.body.style.overflow = 'hidden';
    this.changeDetector.detectChanges();
  }

  closeDeleteModal(): void {
    this.deleteModal.open = false;
    this.deleteModal.loading = false;
    document.body.style.overflow = '';
    setTimeout(() => {
      this.deleteModal.candidature = null;
      this.changeDetector.detectChanges();
    }, 200);
  }

  confirmDeleteCandidature(): void {
    const candidature = this.deleteModal.candidature;
    if (!candidature) {
      return;
    }

    this.deleteModal.loading = true;
    this.error = '';
    this.info = '';
    this.changeDetector.detectChanges();

    this.candidatureService.deleteAdminCandidature(candidature.id).subscribe({
      next: (response) => {
        this.candidatures = this.candidatures.filter((item) => item.id !== candidature.id);
        this.closeDeleteModal();
        this.showInfo(response.message);
      },
      error: (err) => {
        this.closeDeleteModal();
        this.showError(err.error?.message ?? 'Erreur lors de la suppression admin.');
      }
    });
  }

  logout(): void {
    this.authService.clearSession();
    void this.router.navigate(['/admin/login']);
  }

  private showInfo(msg: string): void {
    this.info = msg;
    this.changeDetector.detectChanges();
    setTimeout(() => {
      this.info = '';
      this.changeDetector.detectChanges();
    }, 4000);
  }

  private showError(msg: string): void {
    this.error = msg;
    this.changeDetector.detectChanges();
    setTimeout(() => {
      this.error = '';
      this.changeDetector.detectChanges();
    }, 4000);
  }
}
