import { Injectable, signal, inject } from '@angular/core';
import { AuthService, UserRole } from './auth';
import { MessagerieService } from './messagerie';

@Injectable({ providedIn: 'root' })
export class UnreadMessagesService {
  private authService = inject(AuthService);
  private messagerieService = inject(MessagerieService);

  readonly count = signal(0);

  private currentRole: Extract<UserRole, 'etudiant' | 'entreprise'> | null = null;
  private pollTimer: number | null = null;
  private refreshing = false;

  init(role?: UserRole | null): void {
    const nextRole = role ?? this.authService.getRole();
    const normalizedRole = nextRole === 'etudiant' || nextRole === 'entreprise'
      ? nextRole
      : null;

    if (normalizedRole === this.currentRole && this.pollTimer !== null) {
      this.refresh();
      return;
    }

    this.stopPolling();
    this.currentRole = normalizedRole;

    if (!normalizedRole) {
      this.count.set(0);
      return;
    }

    this.refresh();

    if (typeof window !== 'undefined') {
      this.pollTimer = window.setInterval(() => this.refresh(), 15000);
    }
  }

  refresh(): void {
    if (!this.currentRole || this.refreshing) {
      return;
    }

    this.refreshing = true;

    const request = this.currentRole === 'etudiant'
      ? this.messagerieService.getEtudiantConversations()
      : this.messagerieService.getEntrepriseConversations();

    request.subscribe({
      next: (response) => {
        const total = response.conversations.reduce(
          (sum, conversation) => sum + (conversation.unread_count ?? 0),
          0,
        );

        this.count.set(total);
        this.refreshing = false;
      },
      error: () => {
        this.refreshing = false;
      },
    });
  }

  consumeUnread(count: number): void {
    if (count <= 0) {
      return;
    }

    this.count.update((current) => Math.max(0, current - count));
  }

  clear(): void {
    this.stopPolling();
    this.count.set(0);
    this.currentRole = null;
  }

  private stopPolling(): void {
    if (this.pollTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.pollTimer);
    }

    this.pollTimer = null;
  }
}
