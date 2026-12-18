import { ChangeDetectorRef, Component, HostListener, OnInit, inject } from '@angular/core';
import { NotificationService, NotificationRecipient } from '../../services/notification.service';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './notification-bell.html',
  styleUrls: ['./notification-bell.css']
})
export class NotificationBellComponent implements OnInit {
  private notifService = inject(NotificationService);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  private authService = inject(AuthService);

  isOpen = false;
  notifications: NotificationRecipient[] = [];
  unreadCount$ = this.notifService.unreadCount$;
  loading = false;

  constructor() {}

  ngOnInit(): void {
    this.notifService.init();
    this.loadLatest();

    this.notifService.newNotification$.subscribe((recipient) => {
      if (this.notifications.some(item => item.id === recipient.id)) {
        return;
      }

      this.notifications = [recipient, ...this.notifications];
      this.changeDetector.detectChanges();
    });
  }

  loadLatest() {
    this.loading = true;
    this.notifService.getNotifications(1).subscribe({
      next: (res) => {
        this.notifications = res.data;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  toggleDropdown(event?: MouseEvent) {
    event?.stopPropagation();
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.loadLatest();
    }
    this.changeDetector.detectChanges();
  }

  handleNotifClick(item: NotificationRecipient, event?: MouseEvent) {
    event?.stopPropagation();
    if (!item.is_read) {
      this.notifService.markAsRead(item.id).subscribe();
      item.is_read = true;
    }
    
    this.isOpen = false;
    
    if (item.notification?.action_url) {
      void this.router.navigateByUrl(item.notification.action_url);
    }
  }

  markAllRead(event?: MouseEvent) {
    event?.stopPropagation();
    this.notifService.markAllAsRead().subscribe(() => {
      this.notifications.forEach(n => n.is_read = true);
      this.changeDetector.detectChanges();
    });
  }

  openNotificationsPage(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isOpen = false;
    const targetRoute = this.authService.getRole() === 'admin'
      ? '/admin/notifications'
      : '/notifications';
    void this.router.navigateByUrl(targetRoute);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;

    if (target && !target.closest('.notif-wrapper')) {
      this.isOpen = false;
      this.changeDetector.detectChanges();
    }
  }

  getStars(note: number): number[] {
    return Array(5).fill(0).map((_, i) => i < note ? 1 : 0);
  }
}
