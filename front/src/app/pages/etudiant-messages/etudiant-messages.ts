import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { finalize, map, switchMap } from 'rxjs';
import { AuthService } from '../../services/auth';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';
import {
  ConversationDetail,
  ConversationListItem,
  ConversationMessage,
  MessagerieService,
} from '../../services/messagerie';
import { UnreadMessagesService } from '../../services/unread-messages';

@Component({
  selector: 'app-etudiant-messages',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, NotificationBellComponent, StudentTopbarComponent],
  templateUrl: './etudiant-messages.html',
  styleUrls: ['./etudiant-messages.css', '../../shared/student-sidebar.css']
})
export class EtudiantMessages implements OnInit, OnDestroy {
  private messagerieService = inject(MessagerieService);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private changeDetector = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  public unreadMessages = inject(UnreadMessagesService);

  conversations: ConversationListItem[] = [];
  activeConversation: ConversationDetail | null = null;
  selectedConversationId: number | null = null;
  pendingConversationId: number | null = null;
  currentUserName = 'Etudiant';
  loading = true;
  loadingConversation = false;
  sending = false;
  error = '';
  info = '';
  draftMessage = '';
  emojiOpen = false;
  selectedAttachment: File | null = null;
  selectedAttachmentPreviewUrl: string | null = null;
  readonly emojis = [
    '\u{1F600}',
    '\u{1F60A}',
    '\u{1F602}',
    '\u{1F60D}',
    '\u{1F44D}',
    '\u{1F44F}',
    '\u{1F389}',
    '\u{1F91D}',
    '\u{1F4BC}',
    '\u{1F680}',
    '\u{1F64F}',
    '\u{1F4C4}',
  ];

  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;
  public userData: any = null;
  public searchQuery = '';
  public isSearching = false;
  public filteredResults: any[] = [];

  ngOnInit(): void {
    this.unreadMessages.init('etudiant');
    this.userData = this.authService.getCurrentUser();
    this.currentUserName = this.userData?.name ?? this.currentUserName;

    this.route.queryParamMap.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((params) => {
      const conversationId = Number(params.get('conversation'));

      this.pendingConversationId = Number.isFinite(conversationId) && conversationId > 0
        ? conversationId
        : null;

      if (this.conversations.length > 0) {
        this.selectInitialConversation();
      }
    });

    this.loadConversations();
  }

  ngOnDestroy(): void {
    this.clearSelectedAttachment();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.em-emoji-wrap')) {
      this.emojiOpen = false;
    }

    if (!target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }

    if (!target.closest('.em-sidebar-head')) {
      this.isSearching = false;
    }
  }

  public toggleAvatarMenu(): void {
    this.avatarMenuOpen = !this.avatarMenuOpen;
  }

  public toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  public openMobileSidebar(): void {
    this.mobileSidebarOpen = true;
  }

  public closeMobileSidebar(): void {
    this.mobileSidebarOpen = false;
  }

  public onSearchChange(query: string): void {
    this.searchQuery = query;
    this.isSearching = query.trim().length > 0;

    if (!this.isSearching) {
      this.filteredResults = [];
      return;
    }

    const q = query.toLowerCase();

    // Search in existing conversations
    const convResults = this.conversations.filter(c => 
      c.other_user?.name?.toLowerCase().includes(q) || 
      c.offre?.titre?.toLowerCase().includes(q)
    ).map(c => ({ ...c, type: 'conversation' }));

    this.filteredResults = convResults;
    this.changeDetector.detectChanges();
  }

  public selectResult(result: any): void {
    if (result.type === 'conversation') {
      this.openConversation(result.id);
    }
    this.searchQuery = '';
    this.isSearching = false;
  }

  loadConversations(): void {
    this.loading = true;
    this.error = '';
    this.info = '';

    this.messagerieService.getEtudiantConversations().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.loading = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: (response) => {
        this.conversations = response.conversations;
        this.selectInitialConversation();
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.name === 'TimeoutError'
          ? 'Laravel ne repond pas. Verifiez que php artisan serve est bien lance.'
          : err.error?.message ?? 'Impossible de charger la messagerie.';
        this.changeDetector.detectChanges();
      }
    });
  }

  openConversation(conversationId: number): void {
    const previousUnread = this.conversations.find((conversation) => conversation.id === conversationId)?.unread_count ?? 0;

    if (this.selectedConversationId === conversationId && this.activeConversation?.id === conversationId) {
      return;
    }

    this.loadingConversation = true;
    this.error = '';
    this.selectedConversationId = conversationId;

    this.messagerieService.getEtudiantConversation(conversationId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.loadingConversation = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: (response) => {
        this.activeConversation = response.conversation;
        this.markConversationAsRead(conversationId);
        this.unreadMessages.consumeUnread(previousUnread);
        this.unreadMessages.refresh();
        this.syncQueryParam(conversationId);
        this.scrollToBottom();
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.message ?? 'Impossible de charger cette conversation.';
        this.changeDetector.detectChanges();
      }
    });
  }

  sendMessage(): void {
    const contenu = this.draftMessage.trim();

    if (!this.activeConversation || (!contenu && !this.selectedAttachment) || this.sending) {
      return;
    }

    this.sending = true;
    this.error = '';
    this.info = '';

    const conversationId = this.activeConversation.id;

    this.messagerieService.sendEtudiantMessage(conversationId, {
      contenu,
      pieceJointe: this.selectedAttachment,
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      switchMap((response) =>
        this.messagerieService.getEtudiantConversation(conversationId).pipe(
          takeUntilDestroyed(this.destroyRef),
          map((conversationResponse) => ({
            response,
            conversation: conversationResponse.conversation,
          }))
        )
      ),
      finalize(() => {
        this.sending = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: ({ response, conversation }) => {
        this.activeConversation = conversation;
        this.markConversationAsRead(conversationId);
        this.draftMessage = '';
        this.clearSelectedAttachment();
        this.emojiOpen = false;
        this.info = response.message;
        const messages = conversation.messages ?? [];
        const latestMessage = messages.length > 0 ? messages[messages.length - 1] : response.data;
        this.updateConversationPreview(latestMessage);
        this.scrollToBottom();
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.message ?? "Impossible d'envoyer le message.";
        this.changeDetector.detectChanges();
      }
    });
  }

  totalUnread(): number {
    return this.conversations.reduce((sum, conversation) => sum + (conversation.unread_count ?? 0), 0);
  }

  getInitials(name: string | null | undefined): string {
    return (name ?? 'ST')
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST';
  }

  getConversationSubtitle(item: ConversationListItem): string {
    const location = item.offre.lieu ? ` · ${item.offre.lieu}` : '';

    return `${item.offre.titre ?? 'Offre de stage'}${location}`;
  }

  getConversationPreview(message: ConversationListItem['last_message'] | ConversationMessage | null | undefined): string {
    if (!message) {
      return 'Conversation ouverte. Envoyez le premier message.';
    }

    const contenu = (message.contenu ?? '').trim();

    if (contenu !== '') {
      return contenu;
    }

    if (message.attachment?.is_image) {
      return 'Photo envoyee';
    }

    if (message.attachment?.is_pdf) {
      return `PDF joint${message.attachment.name ? ` : ${message.attachment.name}` : ''}`;
    }

    if (message.attachment) {
      return `Piece jointe${message.attachment.name ? ` : ${message.attachment.name}` : ''}`;
    }

    return 'Nouveau message';
  }

  formatConversationDate(value: string | null): string {
    if (!value) return 'Nouveau';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return 'Nouveau';

    const diffHours = Math.round((Date.now() - date.getTime()) / 3600000);

    if (diffHours < 24) {
      return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    }

    if (diffHours < 168) {
      return date.toLocaleDateString('fr-FR', { weekday: 'short' });
    }

    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
  }

  openProfile(): void {
    void this.router.navigate(['/etudiant/profil']);
  }

  toggleEmojiPicker(event?: Event): void {
    event?.stopPropagation();
    this.emojiOpen = !this.emojiOpen;
  }

  appendEmoji(emoji: string): void {
    this.draftMessage = `${this.draftMessage}${emoji}`;
    this.emojiOpen = false;
  }

  onAttachmentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (!file) {
      return;
    }

    const isAllowed = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ].includes(file.type);

    if (!isAllowed || file.size > 5 * 1024 * 1024) {
      this.error = 'Ajoutez une image JPG/PNG/WEBP ou un PDF de 5 Mo maximum.';
      input.value = '';

      return;
    }

    this.clearSelectedAttachment();
    this.selectedAttachment = file;
    this.error = '';

    if (file.type.startsWith('image/')) {
      this.selectedAttachmentPreviewUrl = URL.createObjectURL(file);
    }

    input.value = '';
  }

  removeAttachment(): void {
    this.clearSelectedAttachment();
  }

  canSendMessage(): boolean {
    return !this.sending && (this.draftMessage.trim() !== '' || this.selectedAttachment !== null);
  }

  formatFileSize(size: number | null | undefined): string {
    if (!size || size <= 0) {
      return '';
    }

    if (size < 1024 * 1024) {
      return `${Math.max(1, Math.round(size / 1024))} Ko`;
    }

    return `${(size / (1024 * 1024)).toFixed(1)} Mo`;
  }

  logout(): void {
    const token = this.authService.getToken();

    this.authService.clearSession();
    void this.router.navigate(['/login']);

    this.authService.logout(token).subscribe({ next: () => {}, error: () => {} });
  }

  private selectInitialConversation(): void {
    if (this.conversations.length === 0) {
      this.activeConversation = null;
      this.selectedConversationId = null;

      return;
    }

    const targetId = this.pendingConversationId
      ?? this.selectedConversationId
      ?? this.conversations[0]?.id
      ?? null;

    if (targetId === null) {
      return;
    }

    const exists = this.conversations.some((conversation) => conversation.id === targetId);
    this.openConversation(exists ? targetId : this.conversations[0].id);
  }

  private syncQueryParam(conversationId: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { conversation: conversationId },
      replaceUrl: true,
    });
  }

  private markConversationAsRead(conversationId: number): void {
    this.conversations = this.conversations.map((conversation) =>
      conversation.id === conversationId ? { ...conversation, unread_count: 0 } : conversation
    );
  }

  private updateConversationPreview(message: ConversationMessage): void {
    if (!this.activeConversation) {
      return;
    }

    const updatedConversations = this.conversations.map((conversation) => {
      if (conversation.id !== this.activeConversation!.id) {
        return conversation;
      }

      return {
        ...conversation,
        last_message: {
          id: message.id,
          contenu: message.contenu,
          sender_id: message.sender_id,
          created_at: message.created_at ?? new Date().toISOString(),
          attachment: message.attachment,
        },
        last_message_at: message.created_at,
      };
    });

    const currentConversation = updatedConversations.find((conversation) => conversation.id === this.activeConversation!.id);
    const otherConversations = updatedConversations.filter((conversation) => conversation.id !== this.activeConversation!.id);

    this.conversations = currentConversation ? [currentConversation, ...otherConversations] : updatedConversations;
  }

  private scrollToBottom(): void {
    window.setTimeout(() => {
      const element = document.querySelector('.em-messages-body') as HTMLElement | null;
      element?.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
    }, 50);
  }

  private clearSelectedAttachment(): void {
    if (this.selectedAttachmentPreviewUrl) {
      URL.revokeObjectURL(this.selectedAttachmentPreviewUrl);
    }

    this.selectedAttachment = null;
    this.selectedAttachmentPreviewUrl = null;
  }
}
