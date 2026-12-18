import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, Conversation, Message, Candidature } from '../../services/auth';
import { EchoService } from '../../services/echo.service';
import { UnreadMessagesService } from '../../services/unread-messages';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';

@Component({
  selector: 'app-entreprise-messages',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './entreprise-messages.html',
  styleUrls: ['./entreprise-messages.css', '../../shared/student-sidebar.css']
})
export class EntrepriseMessages implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private echoService = inject(EchoService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private changeDetector = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  public unreadMessages = inject(UnreadMessagesService);

  public conversations: Conversation[] = [];
  public candidatures: Candidature[] = [];
  public searchQuery = '';
  public filteredResults: any[] = [];
  public isSearching = false;
  public activeConversation: Conversation | null = null;
  public selectedConversationId: number | null = null;
  public draftMessage = '';
  public loading = true;
  public loadingConversation = false;
  public sending = false;
  public error = '';
  public info = '';
  public userData: any = null;
  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;
  public emojiOpen = false;
  public selectedAttachment: File | null = null;
  public selectedAttachmentPreviewUrl: string | null = null;
  public readonly emojis = [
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

  ngOnInit(): void {
    this.unreadMessages.init('entreprise');
    this.userData = this.authService.getCurrentUser();
    this.loadConversations();
    this.loadCandidatures();
    this.loadUser();

    this.route.queryParams.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((params) => {
      const conversationId = Number(params['conversation_id']);

      if (Number.isFinite(conversationId) && conversationId > 0) {
        this.openConversation(conversationId);
      }
    });
  }

  ngOnDestroy(): void {
    this.clearSelectedAttachment();

    if (this.selectedConversationId) {
      this.echoService.getEcho().leave(`conversation.${this.selectedConversationId}`);
    }
  }

  loadUser(): void {
    this.authService.fetchCurrentUser().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (response) => {
        this.userData = response;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.changeDetector.detectChanges();
      }
    });
  }

  loadConversations(): void {
    this.loading = true;
    this.error = '';

    this.authService.getConversations().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (data) => {
        this.conversations = data;
        this.loading = false;

        if (!this.selectedConversationId && this.conversations.length > 0) {
          this.openConversation(this.conversations[0].id);
        }

        this.changeDetector.detectChanges();
      },
      error: () => {
        this.error = 'Erreur lors du chargement des conversations.';
        this.loading = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  loadCandidatures(): void {
    this.authService.getEntrepriseCandidatures().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (data) => {
        this.candidatures = data;
        this.changeDetector.detectChanges();
      },
      error: () => {
        console.error('Erreur lors du chargement des candidatures.');
      }
    });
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

    // Search in candidatures (only those without conversations yet)
    const candResults = this.candidatures.filter(c => 
      !c.conversation && (
        c.etudiant?.name?.toLowerCase().includes(q) || 
        c.offre?.titre?.toLowerCase().includes(q)
      )
    ).map(c => ({ ...c, type: 'candidature' }));

    this.filteredResults = [...convResults, ...candResults];
    this.changeDetector.detectChanges();
  }

  public selectResult(result: any): void {
    if (result.type === 'conversation') {
      this.openConversation(result.id);
    } else if (result.type === 'candidature') {
      // Navigate to candidate profile to start conversation or accept
      void this.router.navigate(['/entreprise/candidatures', result.id, 'profil']);
    }
    this.searchQuery = '';
    this.isSearching = false;
  }

  openConversation(id: number): void {
    const previousUnread = this.conversations.find((conversation) => conversation.id === id)?.unread_count ?? 0;

    if (this.selectedConversationId === id && this.activeConversation?.id === id) {
      return;
    }

    if (this.selectedConversationId) {
      this.echoService.getEcho().leave(`conversation.${this.selectedConversationId}`);
    }

    this.selectedConversationId = id;
    this.loadingConversation = true;
    this.error = '';
    this.syncConversationQuery(id);
    this.unreadMessages.consumeUnread(previousUnread);
    this.refreshActiveConversation();
  }

  refreshActiveConversation(): void {
    if (!this.selectedConversationId) {
      return;
    }

    const conversationId = this.selectedConversationId;

    this.authService.getConversationMessages(conversationId).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (data) => {
        this.activeConversation = data;
        this.loadingConversation = false;
        this.markConversationAsRead(conversationId);
        this.unreadMessages.refresh();
        this.scrollToBottom();
        this.changeDetector.detectChanges();

        this.echoService.getEcho()
          .private(`conversation.${conversationId}`)
          .listen('.message.sent', (event: { message: Message }) => {
            if (this.activeConversation?.id !== conversationId) {
              return;
            }

            const newMessage: Message = {
              ...event.message,
              is_mine: event.message.sender_id === this.authService.getCurrentUser()?.id,
            };

            if (this.activeConversation.messages?.some((message) => message.id === newMessage.id)) {
              return;
            }

            this.activeConversation.messages = [...(this.activeConversation.messages ?? []), newMessage];
            this.updateConversationPreview(newMessage);
            this.scrollToBottom();
            this.changeDetector.detectChanges();
          });
      },
      error: () => {
        this.loadingConversation = false;
        this.error = 'Impossible de charger cette conversation.';
        this.changeDetector.detectChanges();
      }
    });
  }

  onEnter(event: any): void {
    if (!event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  sendMessage(): void {
    if (!this.selectedConversationId || (!this.draftMessage.trim() && !this.selectedAttachment) || this.sending) {
      return;
    }

    this.sending = true;
    this.error = '';

    this.authService.sendMessage(this.selectedConversationId, {
      contenu: this.draftMessage.trim(),
      pieceJointe: this.selectedAttachment,
    }).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (message) => {
        if (this.activeConversation) {
          this.activeConversation.messages = [...(this.activeConversation.messages ?? []), message];
          this.updateConversationPreview(message);
        }

        this.draftMessage = '';
        this.clearSelectedAttachment();
        this.emojiOpen = false;
        this.sending = false;
        this.scrollToBottom();
        this.changeDetector.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.message ?? "Impossible d'envoyer le message.";
        this.sending = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  public getInitials(name?: string): string {
    if (!name) {
      return '??';
    }

    return name.split(' ').map((part) => part[0]).join('').toUpperCase().substring(0, 2);
  }

  public formatConversationDate(dateStr?: string | null): string {
    if (!dateStr) return 'Nouveau';

    const date = new Date(dateStr);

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

  public getConversationSubtitle(item: Conversation): string {
    const location = item.offre?.lieu ? ` · ${item.offre.lieu}` : '';

    return `${item.offre?.titre ?? 'Offre de stage'}${location}`;
  }

  public totalUnread(): number {
    return this.conversations.reduce((sum, conversation) => sum + (conversation.unread_count ?? 0), 0);
  }

  public getMessagePreview(message?: Message | null): string {
    if (!message) {
      return 'Nouvelle conversation';
    }

    const contenu = (message.contenu ?? '').trim();

    if (contenu) {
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

    return 'Nouvelle conversation';
  }

  public toggleEmojiPicker(event?: Event): void {
    event?.stopPropagation();
    this.emojiOpen = !this.emojiOpen;
  }

  public appendEmoji(emoji: string): void {
    this.draftMessage = `${this.draftMessage}${emoji}`;
    this.emojiOpen = false;
  }

  public onAttachmentSelected(event: Event): void {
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
      this.changeDetector.detectChanges();

      return;
    }

    this.clearSelectedAttachment();
    this.selectedAttachment = file;
    this.error = '';

    if (file.type.startsWith('image/')) {
      this.selectedAttachmentPreviewUrl = URL.createObjectURL(file);
    }

    input.value = '';
    this.changeDetector.detectChanges();
  }

  public removeAttachment(): void {
    this.clearSelectedAttachment();
    this.changeDetector.detectChanges();
  }

  public canSendMessage(): boolean {
    return !this.sending && (this.draftMessage.trim() !== '' || this.selectedAttachment !== null);
  }

  public formatFileSize(size: number | null | undefined): string {
    if (!size || size <= 0) {
      return '';
    }

    if (size < 1024 * 1024) {
      return `${Math.max(1, Math.round(size / 1024))} Ko`;
    }

    return `${(size / (1024 * 1024)).toFixed(1)} Mo`;
  }

  public logout(): void {
    const role = this.authService.getRole();
    const loginRoute = this.authService.getLoginRoute(role);

    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
  }

  public toggleAvatarMenu(): void {
    this.avatarMenuOpen = !this.avatarMenuOpen;

    if (this.avatarMenuOpen) {
      //
    }
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    if (!target.closest('.ds-avatar-menu-wrap')) {
      this.avatarMenuOpen = false;
    }

    if (!target.closest('.em-emoji-wrap')) {
      this.emojiOpen = false;
    }

    if (!target.closest('.em-sidebar-head')) {
      this.isSearching = false;
    }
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

  private markConversationAsRead(conversationId: number): void {
    this.conversations = this.conversations.map((conversation) =>
      conversation.id === conversationId ? { ...conversation, unread_count: 0 } : conversation
    );
  }

  private updateConversationPreview(message: Message): void {
    this.conversations = this.conversations.map((conversation) => {
      if (conversation.id !== this.selectedConversationId) {
        return conversation;
      }

      return {
        ...conversation,
        last_message: message,
        last_message_at: message.created_at ?? new Date().toISOString(),
      };
    });
  }

  private syncConversationQuery(conversationId: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { conversation_id: conversationId },
      replaceUrl: true,
    });
  }

  private scrollToBottom(): void {
    window.setTimeout(() => {
      const element = document.querySelector('.em-messages') as HTMLElement | null;
      element?.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
    }, 60);
  }

  private clearSelectedAttachment(): void {
    if (this.selectedAttachmentPreviewUrl) {
      URL.revokeObjectURL(this.selectedAttachmentPreviewUrl);
    }

    this.selectedAttachment = null;
    this.selectedAttachmentPreviewUrl = null;
  }
}
