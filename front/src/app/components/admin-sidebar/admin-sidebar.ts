import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './admin-sidebar.html',
  styleUrl: './admin-sidebar.css'
})
export class AdminSidebar {
  private authService = inject(AuthService);
  private router = inject(Router);

  collapsed = false;
  readonly exactActive = { exact: true };

  get currentUser() {
    return this.authService.getCurrentUser();
  }

  get userInitials(): string {
    const name = this.currentUser?.name ?? 'Admin';
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }

  toggleCollapse(): void {
    this.collapsed = !this.collapsed;
  }

  navigateOnMouseDown(event: MouseEvent, path: string): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    void this.router.navigateByUrl(path);
  }

  logout(): void {
    const token = this.authService.getToken();
    const role = this.authService.getRole();
    const loginRoute = this.authService.getLoginRoute(role);
    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
    this.authService.logout(token).subscribe({ next: () => { }, error: () => { } });
  }
}
