import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { Offre, OffreService, OffreStatut } from '../../services/offre';
import { AdminSidebar } from '../../components/admin-sidebar/admin-sidebar';

@Component({
  selector: 'app-admin-offres',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminSidebar],
  templateUrl: './admin-offres.html',
  styleUrl: './admin-offres.css'
})
export class AdminOffres implements OnInit {
  private offreService = inject(OffreService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private changeDetector = inject(ChangeDetectorRef);

  offres: Offre[] = [];
  searchTerm = '';
  filterStatut = '';
  loading = true;
  error = '';
  info = '';
  deleteModal = {
    open: false,
    loading: false,
    offre: null as Offre | null,
  };

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.searchTerm = params.get('search') ?? '';
      this.filterStatut = params.get('statut') ?? '';
      this.changeDetector.detectChanges();
    });

    this.loadOffres();
  }

  loadOffres(): void {
    this.loading = true;
    this.error = '';
    this.info = '';

    this.offreService.getAdminOffres().subscribe({
      next: (offres) => {
        this.offres = offres;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        if (err.name === 'TimeoutError') {
          this.error = 'Laravel ne repond pas. Verifie que php artisan serve tourne sur http://127.0.0.1:8000.';
        } else {
          this.error = err.error?.message ?? err.message ?? 'Impossible de charger les offres admin.';
        }
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  get filteredOffres(): Offre[] {
    let list = this.offres;

    if (this.filterStatut) {
      list = list.filter(o => o.statut === this.filterStatut);
    }

    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase();
      list = list.filter(o => 
        o.titre.toLowerCase().includes(term) || 
        o.entreprise?.name.toLowerCase().includes(term) ||
        o.lieu?.toLowerCase().includes(term)
      );
    }

    return list;
  }

  updateStatut(offre: Offre, statut: OffreStatut): void {
    this.offreService.updateAdminOffre(offre.id, { statut }).subscribe({
      next: (response) => {
        offre.statut = response.offre.statut;
        this.showInfo(response.message);
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.showError(err.error?.message ?? 'Erreur lors de la mise a jour admin.');
        this.changeDetector.detectChanges();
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
    if (!offre) {
      return;
    }

    this.deleteModal.loading = true;
    this.error = '';
    this.info = '';
    this.changeDetector.detectChanges();

    this.offreService.deleteAdminOffre(offre.id).subscribe({
      next: (response) => {
        this.offres = this.offres.filter((item) => item.id !== offre.id);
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
