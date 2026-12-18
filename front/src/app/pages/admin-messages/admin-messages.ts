import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminSidebar } from '../../components/admin-sidebar/admin-sidebar';
import { AuthService } from '../../services/auth';
import { MessagerieService, ConversationDetail } from '../../services/messagerie';

@Component({
  selector: 'app-admin-messages',
  standalone: true,
  imports: [CommonModule, RouterLink, AdminSidebar],
  templateUrl: './admin-messages.html',
  styleUrl: './admin-messages.css'
})
export class AdminMessages implements OnInit {
  private messagerieService = inject(MessagerieService);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);

  conversation: ConversationDetail | null = null;
  loading = true;
  error = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = Number(params.get('id'));
      if (id) this.loadConversation(id);
    });
  }

  loadConversation(id: number): void {
    this.loading = true;
    this.messagerieService.getAdminConversation(id).subscribe({
      next: (res) => {
        this.conversation = res.conversation;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = 'Impossible de charger la conversation.';
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  logout(): void {
    this.authService.clearSession();
    void this.router.navigate(['/admin/login']);
  }
}
