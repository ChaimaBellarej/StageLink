import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, timer, of, Subject } from 'rxjs';
import { switchMap, tap, catchError, map, takeUntil } from 'rxjs/operators';
import { EchoService } from './echo.service';
import { AuthService } from './auth';
import { AppToastService } from './app-toast';

export interface NotificationType {
  id: number;
  name: string;
  label: string;
  icon: string;
  color: string;
}

export interface Notification {
  id: number;
  sender_id: number | null;
  type_id: number;
  title: string;
  content: string;
  action_url: string | null;
  metadata: any;
  created_at: string;
  type?: NotificationType;
  sender?: any;
}

export interface NotificationRecipient {
  id: number;
  notification_id: number;
  user_id: number;
  is_read: boolean;
  read_at: string | null;
  is_archived: boolean;
  created_at: string;
  notification?: Notification;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService implements OnDestroy {
  private apiUrl = '/api/notifications';
  private unreadCountSubject = new BehaviorSubject<number>(0);
  unreadCount$ = this.unreadCountSubject.asObservable();
  
  private newNotificationSubject = new Subject<NotificationRecipient>();
  newNotification$ = this.newNotificationSubject.asObservable();

  private destroy$ = new Subject<void>();
  private channelDestroy$ = new Subject<void>();
  private listeningUserId: number | null = null;
  private pollingStarted = false;
  private seeded = false;
  private knownUnreadCount = 0;
  private announcedRecipientIds = new Set<number>();

  constructor(
    private http: HttpClient,
    private echoService: EchoService,
    private authService: AuthService,
    private toastService: AppToastService
  ) {
    this.init();
  }

  init(): void {
    this.initGlobalListeners();
    this.initPolling();
  }

  private initGlobalListeners(): void {
    const user = this.authService.getCurrentUser();
    if (!user || this.listeningUserId === user.id) {
      return;
    }

    this.channelDestroy$.next();
    this.listeningUserId = user.id;

    this.echoService.listenToPrivateChannel(`App.Models.User.${user.id}`, '.notification.sent')
      .pipe(takeUntil(this.destroy$), takeUntil(this.channelDestroy$))
      .subscribe(() => {
        this.refreshNotifications(true);
      });
  }

  private initPolling(): void {
    if (this.pollingStarted) {
      return;
    }

    this.pollingStarted = true;

    timer(0, 5000).pipe(
      takeUntil(this.destroy$),
      switchMap(() => this.getUnreadCount().pipe(catchError(() => of(0))))
    ).subscribe(count => {
      const previousCount = this.knownUnreadCount;
      this.knownUnreadCount = count;
      this.unreadCountSubject.next(count);
      this.initGlobalListeners();

      if (!this.seeded || count > previousCount) {
        this.refreshNotifications(count > previousCount && this.seeded);
      }
    });
  }

  private refreshNotifications(announceNew: boolean): void {
    this.getNotifications(1, 'all', '').pipe(
      catchError(() => of({ data: [] }))
    ).subscribe((res: any) => {
      const items = Array.isArray(res?.data) ? res.data as NotificationRecipient[] : [];

      if (!this.seeded) {
        items.forEach((item) => this.announcedRecipientIds.add(item.id));
        this.seeded = true;
        return;
      }

      if (!announceNew) {
        return;
      }

      const newItems = items
        .filter((item) => !item.is_read && !this.announcedRecipientIds.has(item.id))
        .reverse();

      newItems.forEach((item) => {
        this.announcedRecipientIds.add(item.id);
        this.newNotificationSubject.next(item);
        this.showToastNotification(item);
      });
    });
  }

  private showToastNotification(item: NotificationRecipient): void {
    const notif = item.notification;
    if (!notif) {
      return;
    }

    const title = notif.title || 'Nouvelle notification';
    const content = notif.content || 'Vous avez recu une nouvelle notification.';
    const typeName = notif.type?.name || '';
    const note = Number(notif.metadata?.note ?? 0);
    const haystack = `${title} ${content}`.toLowerCase();
    const isNegativeReview = typeName === 'nouvel_avis' && note > 0 && note <= 2;
    const isNegative = isNegativeReview || /(refus|rejete|rejetee|refuse|refusee|erreur|signalement|supprimee|supprime|fermee|suspendue|suspendu)/.test(haystack);

    if (isNegative) {
      this.toastService.error(content, title, 5600);
      return;
    }

    this.toastService.success(content, title, 4600);
  }

  getNotifications(page: number = 1, filter: string = 'all', search: string = ''): Observable<any> {
    let url = `${this.apiUrl}?page=${page}&filter=${filter}`;
    if (search) {
      url += `&search=${encodeURIComponent(search)}`;
    }
    return this.http.get<any>(url);
  }

  getUnreadCount(): Observable<number> {
    return this.http.get<{count: number}>(`${this.apiUrl}/unread-count`).pipe(
      map(res => res.count),
      tap(count => this.unreadCountSubject.next(count))
    );
  }

  markAsRead(id: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/read`, {}).pipe(
      tap(() => {
        const current = this.unreadCountSubject.value;
        if (current > 0) {
          const nextCount = current - 1;
          this.unreadCountSubject.next(nextCount);
          this.knownUnreadCount = nextCount;
        }
      })
    );
  }

  markAllAsRead(): Observable<any> {
    return this.http.post(`${this.apiUrl}/read-all`, {}).pipe(
      tap(() => {
        this.unreadCountSubject.next(0);
        this.knownUnreadCount = 0;
      })
    );
  }

  deleteNotification(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  ngOnDestroy(): void {
    this.channelDestroy$.next();
    this.channelDestroy$.complete();
    this.destroy$.next();
    this.destroy$.complete();
    
    const user = this.authService.getCurrentUser();
    if (user) {
      this.echoService.getEcho().leave(`App.Models.User.${user.id}`);
    }
  }
}
