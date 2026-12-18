import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService, ManagedUser, UserRole } from '../../services/auth';
import { AdminSidebar } from '../../components/admin-sidebar/admin-sidebar';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminSidebar],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.css'
})
export class AdminUsers implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private changeDetector = inject(ChangeDetectorRef);

  users: ManagedUser[] = [];
  searchTerm = '';
  filterRole = '';
  loading = true;
  error = '';
  info = '';
  deleteModal = {
    open: false,
    loading: false,
    user: null as ManagedUser | null,
  };

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.searchTerm = params.get('search') ?? '';
      this.filterRole = params.get('role') ?? '';
      this.changeDetector.detectChanges();
    });

    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.authService.getAdminUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Impossible de charger les utilisateurs.';
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  get filteredUsers(): ManagedUser[] {
    let list = this.users;

    if (this.filterRole) {
      list = list.filter(u => u.role === this.filterRole);
    }

    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase();
      list = list.filter(u => 
        u.name.toLowerCase().includes(term) || 
        u.email.toLowerCase().includes(term)
      );
    }

    return list;
  }

  changeRole(user: ManagedUser, role: UserRole): void {
    this.authService.updateUserRole(user.id, role).subscribe({
      next: (response) => {
        user.role = response.user.role;
        this.showInfo(response.message);
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.showError(err.error?.message ?? 'Erreur lors de la mise a jour du role.');
        this.changeDetector.detectChanges();
      }
    });
  }

  toggleStatus(user: ManagedUser): void {
    this.authService.toggleUserStatus(user.id).subscribe({
      next: (response) => {
        user.is_active = response.is_active;
        this.showInfo(response.message);
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.showError(err.error?.message ?? 'Erreur lors de la modification du statut.');
        this.changeDetector.detectChanges();
      }
    });
  }

  openDeleteModal(user: ManagedUser): void {
    this.deleteModal = {
      open: true,
      loading: false,
      user,
    };
    document.body.style.overflow = 'hidden';
    this.changeDetector.detectChanges();
  }

  closeDeleteModal(): void {
    this.deleteModal.open = false;
    this.deleteModal.loading = false;
    document.body.style.overflow = '';
    setTimeout(() => {
      this.deleteModal.user = null;
      this.changeDetector.detectChanges();
    }, 200);
  }

  confirmDeleteUser(): void {
    const user = this.deleteModal.user;
    if (!user) {
      return;
    }

    this.deleteModal.loading = true;
    this.error = '';
    this.info = '';
    this.changeDetector.detectChanges();

    this.authService.deleteUser(user.id).subscribe({
      next: (response) => {
        this.users = this.users.filter((item) => item.id !== user.id);
        this.closeDeleteModal();
        this.showInfo(response.message);
      },
      error: (err) => {
        this.closeDeleteModal();
        this.showError(err.error?.message ?? 'Erreur lors de la suppression.');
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
