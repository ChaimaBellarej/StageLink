import { ChangeDetectorRef, Component, OnInit, inject, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { NotificationService, NotificationRecipient } from '../../services/notification.service';
import { EchoService } from '../../services/echo.service';
import { AuthService, AuthUser } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';
import { AdminSidebar } from '../admin-sidebar/admin-sidebar';

import { FormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';

@Component({
  selector: 'app-notification-list',
  standalone: true,
  imports: [CommonModule, RouterModule, NotificationBellComponent, FormsModule, AdminSidebar],
  templateUrl: './notification-list.html',
  styleUrls: ['./notification-list.css']
})
export class NotificationListComponent implements OnInit {
  notifications: NotificationRecipient[] = [];
  loading = false;
  private echoService = inject(EchoService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  public unreadMessages = inject(UnreadMessagesService);

  page = 1;
  hasMore = true;
  currentFilter: 'all' | 'unread' | 'positive' | 'negative' | 'recent' = 'all';
  searchQuery = '';
  private searchSubject = new Subject<string>();

  // Layout Properties
  public user: AuthUser | null = null;
  public role: string | null = null;
  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;
  public profilePhotoUrl: string | null = null;
  public currentUserName = '';

  constructor(private notifService: NotificationService) {}

  ngOnInit(): void {
    this.user = this.authService.getCurrentUser();
    this.role = this.authService.getRole();
    this.notifService.init();

    if (this.role === 'entreprise') {
      this.unreadMessages.init('entreprise');
    } else if (this.role === 'etudiant') {
      this.unreadMessages.init('etudiant');
    }

    this.loadNotifications();
    this.initRealTimeListener();

    if (this.user) {
      this.currentUserName = this.user.name;
      this.profilePhotoUrl = this.user.profile_photo_url || null;
    }

    this.changeDetector.detectChanges();

    this.searchSubject.pipe(
      debounceTime(350),
      distinctUntilChanged()
    ).subscribe(query => {
      this.searchQuery = query;
      this.page = 1;
      this.notifications = [];
      this.loadNotifications();
      this.changeDetector.detectChanges();
    });
  }

  onSearchChange(query: string): void {
    this.searchSubject.next(query);
  }

  setFilter(filter: 'all' | 'unread' | 'positive' | 'negative' | 'recent'): void {
    this.currentFilter = filter;
    this.page = 1;
    this.notifications = [];
    this.hasMore = true;
    this.loadNotifications();
  }

  initRealTimeListener(): void {
    this.notifService.newNotification$.subscribe((recipient: NotificationRecipient) => {
      if (this.notifications.some(n => n.id === recipient.id)) {
        return;
      }

      if (this.currentFilter === 'all' || (this.currentFilter === 'unread' && !recipient.is_read)) {
        this.notifications = [recipient, ...this.notifications];
        this.changeDetector.detectChanges();
      }
    });
  }

  loadNotifications(append = false) {
    if (this.loading) return;
    this.loading = true;
    
    // We reuse getNotifications but apply local filtering for stars/positive/negative
    // in a real app, the API should handle this. For now we'll simulate or just load 'all'
    // and filter in the frontend if the API doesn't support it yet.
    // However, looking at the backend, it only supports 'unread'.
    // Let's load 'all' for specialized filters and do it in TS for now to be "fluide".
    
    const apiFilter = (this.currentFilter === 'unread') ? 'unread' : 'all';

    this.notifService.getNotifications(this.page, apiFilter, this.searchQuery).subscribe({
      next: (res: any) => {
        let newData = res.data;

        // Specialized frontend filtering for the "Premium" feel
        if (this.currentFilter === 'positive') {
          newData = newData.filter((n: any) => 
            n.notification?.type?.name === 'nouvel_avis' && (n.notification?.metadata?.note >= 4)
          );
        } else if (this.currentFilter === 'negative') {
          newData = newData.filter((n: any) => 
            n.notification?.type?.name === 'nouvel_avis' && (n.notification?.metadata?.note <= 2)
          );
        } else if (this.currentFilter === 'recent') {
          // Sort by date desc (already default from backend, but explicit here)
          newData = newData.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        }

        if (append) {
          this.notifications = [...this.notifications, ...newData];
        } else {
          this.notifications = newData;
        }
        this.hasMore = res.next_page_url !== null;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  getStars(note: number): number[] {
    return Array(5).fill(0).map((_, i) => i < note ? 1 : 0);
  }

  loadMore() {
    this.page++;
    this.loadNotifications(true);
  }

  markAsRead(item: NotificationRecipient) {
    if (!item.is_read) {
      this.notifService.markAsRead(item.id).subscribe(() => {
        item.is_read = true;
        if (this.currentFilter === 'unread') {
          // Remove from list or fade out if we are in unread view
          setTimeout(() => {
            this.notifications = this.notifications.filter(n => n.id !== item.id);
            this.changeDetector.detectChanges();
          }, 300); // Wait for transition
        }
        this.changeDetector.detectChanges();
      });
    }
  }

  deleteNotif(item: NotificationRecipient, event: Event) {
    event.stopPropagation();
    this.notifService.deleteNotification(item.id).subscribe(() => {
      this.notifications = this.notifications.filter(n => n.id !== item.id);
      this.changeDetector.detectChanges();
    });
  }

  markAllRead() {
    this.notifService.markAllAsRead().subscribe(() => {
      this.notifications.forEach(n => n.is_read = true);
      if (this.currentFilter === 'unread') {
        this.notifications = [];
      }
      this.changeDetector.detectChanges();
    });
  }

  // UI Methods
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
  }

  public getInitials(): string {
    const targetName = this.user?.name || 'US';
    return targetName.split(' ').map((n: any) => n[0]).join('').toUpperCase().substring(0, 2);
  }

  public logout(): void {
    const loginRoute = this.authService.getLoginRoute(this.role as any);
    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target && !target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }
  }
}
