import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, throwError, timeout } from 'rxjs';
import { UserRole } from './auth';

export interface ConversationUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  profile_photo_url?: string | null;
}

export interface ConversationAttachment {
  name: string | null;
  mime: string | null;
  size: number | null;
  url: string;
  is_image: boolean;
  is_pdf: boolean;
}

export interface ConversationListItem {
  id: number;
  candidature_id: number;
  offre: {
    id: number | null;
    titre: string | null;
    lieu: string | null;
    type_stage: string | null;
  };
  other_user: ConversationUser | null;
  last_message: {
    id: number;
    contenu: string;
    sender_id: number;
    created_at: string;
    attachment: ConversationAttachment | null;
  } | null;
  unread_count: number;
  last_message_at: string | null;
  created_at: string | null;
}

export interface ConversationMessage {
  id: number;
  conversation_id: number;
  contenu: string;
  sender_id: number;
  is_mine: boolean;
  lu_le: string | null;
  created_at: string | null;
  sender: ConversationUser | null;
  attachment: ConversationAttachment | null;
}

export interface ConversationDetail {
  id: number;
  candidature_id: number;
  offre: {
    id: number | null;
    titre: string | null;
    lieu: string | null;
    type_stage: string | null;
  };
  candidature: {
    id: number | null;
    statut: string | null;
    created_at: string | null;
  };
  other_user: ConversationUser | null;
  etudiant: ConversationUser | null | undefined;
  entreprise: ConversationUser | null | undefined;
  messages: ConversationMessage[];
  last_message_at: string | null;
  created_at: string | null;
}

export type Conversation = ConversationDetail;

export interface ConversationListResponse {
  conversations: ConversationListItem[];
}

export interface ConversationDetailResponse {
  conversation: ConversationDetail;
}

export interface SendMessageResponse {
  message: string;
  data: ConversationMessage;
}

type RoleWithMessaging = Extract<UserRole, 'etudiant' | 'entreprise'>;

@Injectable({ providedIn: 'root' })
export class MessagerieService {
  private http = inject(HttpClient);
  private apiUrl = '/api';
  private readonly listCacheTtlMs = 15000;
  private readonly detailCacheTtlMs = 10000;

  private etudiantConversationsCache: {
    expiresAt: number;
    value$: Observable<ConversationListResponse>;
  } | null = null;

  private entrepriseConversationsCache: {
    expiresAt: number;
    value$: Observable<ConversationListResponse>;
  } | null = null;

  private etudiantConversationCache = new Map<
    number,
    { expiresAt: number; value$: Observable<ConversationDetailResponse> }
  >();

  private entrepriseConversationCache = new Map<
    number,
    { expiresAt: number; value$: Observable<ConversationDetailResponse> }
  >();

  getEtudiantConversations(options: { force?: boolean } = {}): Observable<ConversationListResponse> {
    return this.getCachedConversationList('etudiant', options.force ?? false);
  }

  getEntrepriseConversations(options: { force?: boolean } = {}): Observable<ConversationListResponse> {
    return this.getCachedConversationList('entreprise', options.force ?? false);
  }

  getEtudiantConversation(
    conversationId: number,
    options: { force?: boolean } = {}
  ): Observable<ConversationDetailResponse> {
    return this.getCachedConversationDetail('etudiant', conversationId, options.force ?? false);
  }

  getEntrepriseConversation(
    conversationId: number,
    options: { force?: boolean } = {}
  ): Observable<ConversationDetailResponse> {
    return this.getCachedConversationDetail('entreprise', conversationId, options.force ?? false);
  }

  getAdminConversation(conversationId: number): Observable<ConversationDetailResponse> {
    return this.http
      .get<ConversationDetailResponse>(`${this.apiUrl}/admin/conversations/${conversationId}`)
      .pipe(timeout(10000));
  }

  sendEtudiantMessage(
    conversationId: number,
    payload: { contenu?: string; pieceJointe?: File | null }
  ): Observable<SendMessageResponse> {
    this.invalidateEtudiantCaches(conversationId);

    return this.http
      .post<SendMessageResponse>(
        `${this.apiUrl}/etudiant/messages/conversations/${conversationId}/messages`,
        this.buildMessagePayload(payload)
      )
      .pipe(timeout(10000));
  }

  sendEntrepriseMessage(
    conversationId: number,
    payload: { contenu?: string; pieceJointe?: File | null }
  ): Observable<SendMessageResponse> {
    this.invalidateEntrepriseCaches(conversationId);

    return this.http
      .post<SendMessageResponse>(
        `${this.apiUrl}/entreprise/messages/conversations/${conversationId}/messages`,
        this.buildMessagePayload(payload)
      )
      .pipe(timeout(10000));
  }

  private getCachedConversationList(
    role: RoleWithMessaging,
    force: boolean
  ): Observable<ConversationListResponse> {
    const cache = role === 'etudiant'
      ? this.etudiantConversationsCache
      : this.entrepriseConversationsCache;
    const now = Date.now();

    if (!force && cache && cache.expiresAt > now) {
      return cache.value$;
    }

    const request$ = this.http
      .get<ConversationListResponse>(`${this.apiUrl}/${role}/messages/conversations`)
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          const currentCache = role === 'etudiant'
            ? this.etudiantConversationsCache
            : this.entrepriseConversationsCache;

          if (currentCache?.value$ === request$) {
            if (role === 'etudiant') {
              this.etudiantConversationsCache = null;
            } else {
              this.entrepriseConversationsCache = null;
            }
          }

          return throwError(() => error);
        })
      );

    const nextCache = {
      expiresAt: now + this.listCacheTtlMs,
      value$: request$,
    };

    if (role === 'etudiant') {
      this.etudiantConversationsCache = nextCache;
    } else {
      this.entrepriseConversationsCache = nextCache;
    }

    return request$;
  }

  private getCachedConversationDetail(
    role: RoleWithMessaging,
    conversationId: number,
    force: boolean
  ): Observable<ConversationDetailResponse> {
    const cacheMap = role === 'etudiant'
      ? this.etudiantConversationCache
      : this.entrepriseConversationCache;
    const cachedEntry = cacheMap.get(conversationId);
    const now = Date.now();

    if (!force && cachedEntry && cachedEntry.expiresAt > now) {
      return cachedEntry.value$;
    }

    const request$ = this.http
      .get<ConversationDetailResponse>(`${this.apiUrl}/${role}/messages/conversations/${conversationId}`)
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          const currentEntry = cacheMap.get(conversationId);

          if (currentEntry?.value$ === request$) {
            cacheMap.delete(conversationId);
          }

          return throwError(() => error);
        })
      );

    cacheMap.set(conversationId, {
      expiresAt: now + this.detailCacheTtlMs,
      value$: request$,
    });

    return request$;
  }

  private invalidateEtudiantCaches(conversationId?: number): void {
    this.etudiantConversationsCache = null;

    if (conversationId !== undefined) {
      this.etudiantConversationCache.delete(conversationId);
    } else {
      this.etudiantConversationCache.clear();
    }
  }

  private invalidateEntrepriseCaches(conversationId?: number): void {
    this.entrepriseConversationsCache = null;

    if (conversationId !== undefined) {
      this.entrepriseConversationCache.delete(conversationId);
    } else {
      this.entrepriseConversationCache.clear();
    }
  }

  private buildMessagePayload(payload: { contenu?: string; pieceJointe?: File | null }): FormData {
    const formData = new FormData();

    formData.append('contenu', payload.contenu ?? '');

    if (payload.pieceJointe) {
      formData.append('piece_jointe', payload.pieceJointe);
    }

    return formData;
  }
}
