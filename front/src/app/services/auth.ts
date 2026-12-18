import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, shareReplay, tap, throwError, timeout } from 'rxjs';

export type UserRole = 'etudiant' | 'entreprise' | 'admin';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  university?: string | null;
  level?: string | null;
  field_of_study?: string | null;
  city?: string | null;
  phone?: string | null;
  bio?: string | null;
  skills?: string[];
  cv_path?: string | null;
  cv_url?: string | null;
  profile_photo_path?: string | null;
  profile_photo_url?: string | null;
  cover_photo_path?: string | null;
  cover_photo_url?: string | null;
  website_url?: string | null;
  industry?: string | null;
  company_size?: string | null;
  address?: string | null;
  matricule_fiscale?: string | null;
  is_active?: boolean;
  note_moyenne?: number | string | null;
}

export interface ManagedUser extends AuthUser {
  created_at: string;
  offres_count: number;
}

export type CompetencePriority = 'high' | 'medium' | 'low';

export interface Competence {
  id: number;
  user_id: number;
  nom: string;
  niveau: number;
  priorite: CompetencePriority;
  created_at?: string;
  updated_at?: string;
}

export interface CompetencePayload {
  nom: string;
  niveau: number;
  priorite: CompetencePriority;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  role: Exclude<UserRole, 'admin'>;
  university?: string | null;
  field_of_study?: string | null;
  level?: string | null;
  city?: string | null;
  industry?: string | null;
  matricule_fiscale?: string | null;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResponse {
  message: string;
  user: AuthUser;
  token: string;
}

export interface DashboardRecommendedOffer {
  id: number;
  title: string;
  company: string;
  city?: string | null;
  type?: string | null;
  score: number;
  created_at?: string | null;
}

export interface DashboardRecentApplication {
  id: number;
  title: string;
  company: string;
  status: string;
  match_score?: number;
  created_at?: string | null;
}

export interface DashboardResponse {
  message: string;
  user: AuthUser;
  role: UserRole;
  stats?: Record<string, number>;
  competences?: Competence[];
  recommended_offers?: DashboardRecommendedOffer[];
  recent_applications?: DashboardRecentApplication[];
  recent_candidatures?: any[];
}

export type AdminSearchEntityType = 'user' | 'offre' | 'candidature';

export interface AdminSearchItem {
  id: number;
  type: AdminSearchEntityType;
  title: string;
  subtitle: string;
  meta: string;
  status: string;
  route: string;
  search: string;
}

export interface AdminSearchResponse {
  query: string;
  total: number;
  totals: {
    users: number;
    offres: number;
    candidatures: number;
  };
  results: {
    users: AdminSearchItem[];
    offres: AdminSearchItem[];
    candidatures: AdminSearchItem[];
  };
}

export interface MessageResponse {
  message: string;
}

export interface ForgotPasswordRequestResponse {
  message: string;
  expires_in_minutes: number;
  resend_available_in_seconds: number;
}

export interface ForgotPasswordVerifyResponse {
  message: string;
  reset_token: string;
  reset_token_expires_in_minutes: number;
}

// ─── Entreprise types ────────────────────────────────────────────────────────

export interface Offre {
  id: number;
  titre: string;
  description: string;
  lieu?: string | null;
  type_stage?: string | null;
  date_limite?: string | null;
  statut: string;
  remuneration?: number | null;
  competences?: string[];
  competences_requises?: Array<{ nom: string; niveau: number }>;
  entreprise_id?: number;
  entreprise?: { id: number; name: string } | null;
  candidatures_count?: number;
  matching_score?: number | null;
  matching_label?: string | null;
  matching_summary?: string | null;
  matching_coverage?: number | null;
  matched_skills?: string[];
  missing_skills?: string[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface Candidature {
  id: number;
  statut: string;
  lettre?: string | null;
  motivation?: string | null;
  offre_id?: number;
  offre?: Offre | null;
  etudiant_id?: number;
  etudiant?: AuthUser | null;
  conversation?: { id: number } | null;
  match_score?: number;
  match_label?: string;
  required_skills_mastered?: boolean;
  top_candidature?: boolean;
  refusal_reason?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface Message {
  id: number;
  contenu: string;
  conversation_id: number;
  sender_id?: number;
  sender?: AuthUser | null;
  is_mine?: boolean;
  lu_le?: string | null;
  created_at?: string | null;
  attachment?: {
    name: string | null;
    mime: string | null;
    size: number | null;
    url: string;
    is_image: boolean;
    is_pdf: boolean;
  } | null;
}

export interface Conversation {
  id: number;
  candidature_id?: number;
  offre?: Offre | null;
  other_user?: AuthUser | null;
  last_message?: Message | null;
  last_message_at?: string | null;
  unread_count: number;
  messages?: Message[];
  created_at?: string | null;
}

export interface EntrepriseCandidateProfileResponse {
  message: string;
  candidature: Candidature;
  etudiant: AuthUser;
}


export interface ProfileUpdateData {
  name: string;
  email: string;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  university?: string | null;
  level?: string | null;
  field_of_study?: string | null;
  city?: string | null;
  phone?: string | null;
  bio?: string | null;
  skills?: string[];
  cv_path?: string | null;
  current_password?: string;
  password?: string;
  password_confirmation?: string;
  website_url?: string | null;
  industry?: string | null;
  company_size?: string | null;
  address?: string | null;
  matricule_fiscale?: string | null;
}

export interface ProfileResponse {
  message: string;
  user: AuthUser;
}

export type AtsCheckStatus = 'good' | 'partial' | 'missing';

export interface AtsCheck {
  key: string;
  label: string;
  score: number;
  max_score: number;
  status: AtsCheckStatus;
  detail: string;
}

export interface CvAtsResponse {
  message: string;
  score: number;
  grade: string;
  summary: string;
  checks: AtsCheck[];
  matched_keywords: string[];
  missing_keywords: string[];
  tips: string[];
  provider: string;
  provider_version: string;
  live: boolean;
  analyzed_at: string | null;
  parsed_skills: string[];
  years_experience: number;
  confidence: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private apiUrl = '/api';
  private tokenKey = 'stagelink_token';
  private userKey = 'stagelink_user';
  private readonly enterpriseDashboardTtlMs = 30000;
  private readonly enterpriseOffresTtlMs = 30000;
  private readonly enterpriseCandidaturesTtlMs = 30000;
  private readonly enterpriseConversationsTtlMs = 15000;
  private readonly enterpriseConversationDetailTtlMs = 10000;
  private enterpriseDashboardCache: { expiresAt: number; value$: Observable<DashboardResponse> } | null = null;
  private enterpriseOffresCache: { expiresAt: number; value$: Observable<Offre[]> } | null = null;
  private enterpriseCandidaturesCache: { expiresAt: number; value$: Observable<Candidature[]> } | null = null;
  private enterpriseConversationsCache: { expiresAt: number; value$: Observable<Conversation[]> } | null = null;
  private enterpriseConversationDetailsCache = new Map<number, { expiresAt: number; value$: Observable<Conversation> }>();

  register(data: RegisterData): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/register`, data)
      .pipe(timeout(10000))
      .pipe(tap((response) => this.persistSession(response)));
  }

  login(data: LoginData): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/login`, data)
      .pipe(timeout(10000))
      .pipe(tap((response) => this.persistSession(response)));
  }

  adminLogin(data: LoginData): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/admin/login`, data)
      .pipe(timeout(10000))
      .pipe(tap((response) => this.persistSession(response)));
  }

  requestPasswordResetCode(email: string): Observable<ForgotPasswordRequestResponse> {
    return this.http
      .post<ForgotPasswordRequestResponse>(`${this.apiUrl}/forgot-password/request`, { email })
      .pipe(timeout(10000));
  }

  resendPasswordResetCode(email: string): Observable<ForgotPasswordRequestResponse> {
    return this.http
      .post<ForgotPasswordRequestResponse>(`${this.apiUrl}/forgot-password/resend`, { email })
      .pipe(timeout(10000));
  }

  verifyPasswordResetCode(email: string, code: string): Observable<ForgotPasswordVerifyResponse> {
    return this.http
      .post<ForgotPasswordVerifyResponse>(`${this.apiUrl}/forgot-password/verify`, { email, code })
      .pipe(timeout(10000));
  }

  resetPassword(email: string, resetToken: string, password: string, passwordConfirmation: string): Observable<MessageResponse> {
    return this.http
      .post<MessageResponse>(`${this.apiUrl}/forgot-password/reset`, {
        email,
        reset_token: resetToken,
        password,
        password_confirmation: passwordConfirmation,
      })
      .pipe(timeout(10000));
  }

  handleSocialLogin(token: string): Observable<AuthUser> {
    this.storage()?.setItem(this.tokenKey, token);
    return this.fetchCurrentUser();
  }

  logout(token?: string | null): Observable<MessageResponse> {
    const headers =
      token !== undefined && token !== null
        ? new HttpHeaders({
          Authorization: `Bearer ${token}`
        })
        : undefined;

    return this.http
      .post<MessageResponse>(`${this.apiUrl}/logout`, {}, { headers })
      .pipe(timeout(10000));
  }

  fetchCurrentUser(): Observable<AuthUser> {
    return this.http
      .get<AuthUser>(`${this.apiUrl}/user`)
      .pipe(timeout(10000))
      .pipe(tap((user) => this.storeUser(user)));
  }

  updateProfile(data: ProfileUpdateData): Observable<ProfileResponse> {
    return this.http
      .patch<ProfileResponse>(`${this.apiUrl}/user/profile`, data)
      .pipe(timeout(10000))
      .pipe(tap((response) => {
        this.invalidateEntrepriseDashboardCache();
        this.storeUser(response.user);
      }));
  }

  uploadProfilePhoto(photo: File): Observable<ProfileResponse> {
    const formData = new FormData();
    formData.append('photo', photo);

    return this.http
      .post<ProfileResponse>(`${this.apiUrl}/user/profile/photo`, formData)
      .pipe(timeout(10000))
      .pipe(tap((response) => {
        this.invalidateEntrepriseDashboardCache();
        this.storeUser(response.user);
      }));
  }

  uploadProfileCover(cover: File): Observable<ProfileResponse> {
    const formData = new FormData();
    formData.append('cover', cover);

    return this.http
      .post<ProfileResponse>(`${this.apiUrl}/user/profile/cover`, formData)
      .pipe(timeout(10000))
      .pipe(tap((response) => {
        this.invalidateEntrepriseDashboardCache();
        this.storeUser(response.user);
      }));
  }

  deleteProfilePhoto(): Observable<ProfileResponse> {
    return this.http
      .delete<ProfileResponse>(`${this.apiUrl}/user/profile/photo`)
      .pipe(timeout(10000))
      .pipe(tap((response) => {
        this.invalidateEntrepriseDashboardCache();
        this.storeUser(response.user);
      }));
  }

  deleteProfileCover(): Observable<ProfileResponse> {
    return this.http
      .delete<ProfileResponse>(`${this.apiUrl}/user/profile/cover`)
      .pipe(timeout(10000))
      .pipe(tap((response) => {
        this.invalidateEntrepriseDashboardCache();
        this.storeUser(response.user);
      }));
  }

  uploadCV(cv: File): Observable<ProfileResponse> {
    const formData = new FormData();
    formData.append('cv', cv);

    return this.http
      .post<ProfileResponse>(`${this.apiUrl}/user/profile/cv`, formData)
      .pipe(timeout(10000))
      .pipe(tap((response) => this.storeUser(response.user)));
  }

  deleteCV(): Observable<ProfileResponse> {
    return this.http
      .delete<ProfileResponse>(`${this.apiUrl}/user/profile/cv`)
      .pipe(timeout(10000))
      .pipe(tap((response) => this.storeUser(response.user)));
  }

  getCvAtsScore(forceRefresh = false): Observable<CvAtsResponse> {
    const params = forceRefresh
      ? new HttpParams().set('refresh', '1')
      : undefined;

    return this.http
      .get<CvAtsResponse>(`${this.apiUrl}/etudiant/cv/ats`, { params })
      .pipe(timeout(25000));
  }

  getEtudiantDashboard(): Observable<DashboardResponse> {
    return this.http.get<DashboardResponse>(`${this.apiUrl}/etudiant/dashboard`).pipe(timeout(10000));
  }

  getEtudiantCompetences(): Observable<Competence[]> {
    return this.http.get<Competence[]>(`${this.apiUrl}/etudiant/competences`).pipe(timeout(10000));
  }

  addEtudiantCompetence(data: CompetencePayload): Observable<{ message: string; competence: Competence }> {
    return this.http
      .post<{ message: string; competence: Competence }>(`${this.apiUrl}/etudiant/competences`, data)
      .pipe(timeout(10000));
  }

  updateEtudiantCompetence(
    competenceId: number,
    data: Partial<CompetencePayload>
  ): Observable<{ message: string; competence: Competence }> {
    return this.http
      .patch<{ message: string; competence: Competence }>(`${this.apiUrl}/etudiant/competences/${competenceId}`, data)
      .pipe(timeout(10000));
  }

  deleteEtudiantCompetence(competenceId: number): Observable<MessageResponse> {
    return this.http
      .delete<MessageResponse>(`${this.apiUrl}/etudiant/competences/${competenceId}`)
      .pipe(timeout(10000));
  }

  getEntrepriseDashboard(options: { force?: boolean } = {}): Observable<DashboardResponse> {
    const now = Date.now();

    if (!options.force && this.enterpriseDashboardCache && this.enterpriseDashboardCache.expiresAt > now) {
      return this.enterpriseDashboardCache.value$;
    }

    const request$ = this.http
      .get<DashboardResponse>(`${this.apiUrl}/entreprise/dashboard`)
      .pipe(
        timeout(10000),
        tap((response) => this.storeUser(response.user)),
        shareReplay(1),
        catchError((error) => {
          if (this.enterpriseDashboardCache?.value$ === request$) {
            this.enterpriseDashboardCache = null;
          }

          return throwError(() => error);
        })
      );

    this.enterpriseDashboardCache = {
      expiresAt: now + this.enterpriseDashboardTtlMs,
      value$: request$,
    };

    return request$;
  }

  // ─── Offres (Entreprise) ────────────────────────────────────────────────────

  getEntrepriseOffres(options: { force?: boolean } = {}): Observable<Offre[]> {
    const now = Date.now();

    if (!options.force && this.enterpriseOffresCache && this.enterpriseOffresCache.expiresAt > now) {
      return this.enterpriseOffresCache.value$;
    }

    const request$ = this.http
      .get<Offre[]>(`${this.apiUrl}/entreprise/offres`)
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          if (this.enterpriseOffresCache?.value$ === request$) {
            this.enterpriseOffresCache = null;
          }

          return throwError(() => error);
        })
      );

    this.enterpriseOffresCache = {
      expiresAt: now + this.enterpriseOffresTtlMs,
      value$: request$,
    };

    return request$;
  }

  createOffre(data: Partial<Offre>): Observable<{ message: string; offre: Offre }> {
    this.invalidateEntrepriseDashboardCache();
    this.invalidateEntrepriseOffresCache();
    return this.http
      .post<{ message: string; offre: Offre }>(`${this.apiUrl}/entreprise/offres`, data)
      .pipe(timeout(10000));
  }

  updateOffre(offreId: number, data: Partial<Offre>): Observable<{ message: string; offre: Offre }> {
    this.invalidateEntrepriseDashboardCache();
    this.invalidateEntrepriseOffresCache();
    return this.http
      .patch<{ message: string; offre: Offre }>(`${this.apiUrl}/entreprise/offres/${offreId}`, data)
      .pipe(timeout(10000));
  }

  updateOffreStatut(offreId: number, statut: string): Observable<{ message: string }> {
    this.invalidateEntrepriseDashboardCache();
    this.invalidateEntrepriseOffresCache();
    return this.http
      .patch<{ message: string }>(`${this.apiUrl}/entreprise/offres/${offreId}`, { statut })
      .pipe(timeout(10000));
  }

  deleteOffre(offreId: number): Observable<{ message: string }> {
    this.invalidateEntrepriseDashboardCache();
    this.invalidateEntrepriseOffresCache();
    return this.http
      .delete<{ message: string }>(`${this.apiUrl}/entreprise/offres/${offreId}`)
      .pipe(timeout(10000));
  }

  // ─── Candidatures (Entreprise) ──────────────────────────────────────────────

  getEntrepriseCandidatures(options: { force?: boolean } = {}): Observable<Candidature[]> {
    const now = Date.now();

    if (!options.force && this.enterpriseCandidaturesCache && this.enterpriseCandidaturesCache.expiresAt > now) {
      return this.enterpriseCandidaturesCache.value$;
    }

    const request$ = this.http
      .get<Candidature[]>(`${this.apiUrl}/entreprise/candidatures`)
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          if (this.enterpriseCandidaturesCache?.value$ === request$) {
            this.enterpriseCandidaturesCache = null;
          }

          return throwError(() => error);
        })
      );

    this.enterpriseCandidaturesCache = {
      expiresAt: now + this.enterpriseCandidaturesTtlMs,
      value$: request$,
    };

    return request$;
  }

  getEntrepriseCandidatureProfil(candidatureId: number): Observable<EntrepriseCandidateProfileResponse> {
    return this.http
      .get<EntrepriseCandidateProfileResponse>(`${this.apiUrl}/entreprise/candidatures/${candidatureId}/profil`)
      .pipe(timeout(10000));
  }

  updateCandidatureStatut(candidatureId: number, statut: string, refusalReason?: string): Observable<{ message: string }> {
    this.invalidateEntrepriseDashboardCache();
    this.invalidateEntrepriseCandidaturesCache();
    return this.http
      .patch<{ message: string }>(`${this.apiUrl}/entreprise/candidatures/${candidatureId}`, {
        statut,
        refusal_reason: refusalReason
      })
      .pipe(timeout(10000));
  }

  downloadConvention(candidatureId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/entreprise/candidatures/${candidatureId}/convention`, {
      responseType: 'blob'
    });
  }

  // ─── Conversations & Messages ───────────────────────────────────────────────

  getConversations(options: { force?: boolean } = {}): Observable<Conversation[]> {
    const now = Date.now();

    if (!options.force && this.enterpriseConversationsCache && this.enterpriseConversationsCache.expiresAt > now) {
      return this.enterpriseConversationsCache.value$;
    }

    const request$ = this.http
      .get<{ conversations: Conversation[] }>(`${this.apiUrl}/entreprise/messages/conversations`)
      .pipe(
        timeout(10000),
        map(res => res.conversations ?? []),
        shareReplay(1),
        catchError((error) => {
          if (this.enterpriseConversationsCache?.value$ === request$) {
            this.enterpriseConversationsCache = null;
          }

          return throwError(() => error);
        })
      );

    this.enterpriseConversationsCache = {
      expiresAt: now + this.enterpriseConversationsTtlMs,
      value$: request$,
    };

    return request$;
  }

  getConversationMessages(conversationId: number, options: { force?: boolean } = {}): Observable<Conversation> {
    const now = Date.now();
    const cachedEntry = this.enterpriseConversationDetailsCache.get(conversationId);

    if (!options.force && cachedEntry && cachedEntry.expiresAt > now) {
      return cachedEntry.value$;
    }

    const request$ = this.http
      .get<{ conversation: Conversation }>(`${this.apiUrl}/entreprise/messages/conversations/${conversationId}`)
      .pipe(
        timeout(10000),
        map(res => res.conversation),
        shareReplay(1),
        catchError((error) => {
          const currentEntry = this.enterpriseConversationDetailsCache.get(conversationId);
          if (currentEntry?.value$ === request$) {
            this.enterpriseConversationDetailsCache.delete(conversationId);
          }

          return throwError(() => error);
        })
      );

    this.enterpriseConversationDetailsCache.set(conversationId, {
      expiresAt: now + this.enterpriseConversationDetailTtlMs,
      value$: request$,
    });

    return request$;
  }

  sendMessage(
    conversationId: number,
    payload: string | { contenu?: string; pieceJointe?: File | null }
  ): Observable<Message> {
    this.invalidateEntrepriseConversationCaches(conversationId);
    return this.http
      .post<{ message: string; data: Message }>(
        `${this.apiUrl}/entreprise/messages/conversations/${conversationId}/messages`,
        this.buildEntrepriseMessagePayload(payload)
      )
      .pipe(
        timeout(10000),
        map(res => res.data)
      );
  }

  getAdminDashboard(): Observable<DashboardResponse> {
    return this.http.get<DashboardResponse>(`${this.apiUrl}/admin/dashboard`).pipe(timeout(10000));
  }

  searchAdmin(term: string): Observable<AdminSearchResponse> {
    const params = new HttpParams().set('q', term);

    return this.http
      .get<AdminSearchResponse>(`${this.apiUrl}/admin/search`, { params })
      .pipe(timeout(10000));
  }

  getAdminUsers(): Observable<ManagedUser[]> {
    return this.http.get<ManagedUser[]>(`${this.apiUrl}/admin/users`).pipe(timeout(10000));
  }

  getEntreprisesList(): Observable<string[]> {
    return this.http.get<string[]>(`${this.apiUrl}/entreprises/list`).pipe(timeout(10000));
  }

  updateUserRole(userId: number, role: UserRole): Observable<{ message: string; user: AuthUser }> {
    return this.http
      .patch<{ message: string; user: AuthUser }>(`${this.apiUrl}/admin/users/${userId}/role`, {
        role
      })
      .pipe(timeout(10000));
  }

  toggleUserStatus(userId: number): Observable<{ message: string; is_active: boolean }> {
    return this.http
      .post<{ message: string; is_active: boolean }>(`${this.apiUrl}/admin/users/${userId}/toggle-status`, {})
      .pipe(timeout(10000));
  }

  deleteUser(userId: number): Observable<{ message: string }> {
    return this.http
      .delete<{ message: string }>(`${this.apiUrl}/admin/users/${userId}`)
      .pipe(timeout(10000));
  }

  getCurrentUser(): AuthUser | null {
    const rawUser = this.storage()?.getItem(this.userKey);

    if (!rawUser) {
      return null;
    }

    try {
      const normalizedUser = this.normalizeUser(JSON.parse(rawUser) as AuthUser);
      this.storage()?.setItem(this.userKey, JSON.stringify(normalizedUser));

      return normalizedUser;
    } catch {
      this.storage()?.removeItem(this.userKey);

      return null;
    }
  }

  getRole(): UserRole | null {
    return this.getCurrentUser()?.role ?? null;
  }

  getToken(): string | null {
    return this.storage()?.getItem(this.tokenKey) ?? null;
  }

  isLoggedIn(): boolean {
    return this.getToken() !== null;
  }

  getDashboardRoute(role: string | null): string {
    const normalizedRole = role?.toLowerCase();
    switch (normalizedRole) {
      case 'etudiant':
      case 'student':
        return '/etudiant/dashboard';
      case 'entreprise':
      case 'company':
        return '/entreprise/dashboard';
      case 'admin':
        return '/admin/dashboard';
      default:
        return '/';
    }
  }

  getLoginRoute(role: UserRole | null): string {
    return role === 'admin' ? '/admin/login' : '/login';
  }

  clearSession(): void {
    this.clearEnterpriseCaches();
    this.storage()?.removeItem(this.tokenKey);
    this.storage()?.removeItem(this.userKey);
  }

  private persistSession(response: AuthResponse): void {
    this.clearEnterpriseCaches();
    this.storage()?.setItem(this.tokenKey, response.token);
    this.storage()?.setItem(this.userKey, JSON.stringify(this.normalizeUser(response.user)));
  }

  private storeUser(user: AuthUser): void {
    this.storage()?.setItem(this.userKey, JSON.stringify(this.normalizeUser(user)));
  }

  private normalizeUser(user: AuthUser): AuthUser {
    return {
      ...user,
      profile_photo_url: this.normalizePublicMediaUrl(user.profile_photo_url, user.profile_photo_path),
      cover_photo_url: this.normalizePublicMediaUrl(user.cover_photo_url, user.cover_photo_path),
      cv_url: this.normalizePublicMediaUrl(user.cv_url, user.cv_path)
    };
  }

  private normalizePublicMediaUrl(currentUrl?: string | null, storagePath?: string | null): string | null {
    if (storagePath && /^https?:\/\//i.test(storagePath)) {
      return storagePath;
    }

    if (currentUrl && /^https?:\/\//i.test(currentUrl)) {
      return currentUrl;
    }

    if (storagePath) {
      return `${this.apiUrl}/media/${this.encodePublicPath(storagePath)}`;
    }

    return currentUrl ?? null;
  }

  private encodePublicPath(path: string): string {
    return path
      .split('/')
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join('/');
  }

  private buildEntrepriseMessagePayload(
    payload: string | { contenu?: string; pieceJointe?: File | null }
  ): FormData {
    const formData = new FormData();

    if (typeof payload === 'string') {
      formData.append('contenu', payload);

      return formData;
    }

    formData.append('contenu', payload.contenu ?? '');

    if (payload.pieceJointe) {
      formData.append('piece_jointe', payload.pieceJointe);
    }

    return formData;
  }

  private invalidateEntrepriseDashboardCache(): void {
    this.enterpriseDashboardCache = null;
  }

  private invalidateEntrepriseOffresCache(): void {
    this.enterpriseOffresCache = null;
  }

  private invalidateEntrepriseCandidaturesCache(): void {
    this.enterpriseCandidaturesCache = null;
  }

  private invalidateEntrepriseConversationCaches(conversationId?: number): void {
    this.enterpriseConversationsCache = null;

    if (typeof conversationId === 'number') {
      this.enterpriseConversationDetailsCache.delete(conversationId);
      return;
    }

    this.enterpriseConversationDetailsCache.clear();
  }

  private clearEnterpriseCaches(): void {
    this.invalidateEntrepriseDashboardCache();
    this.invalidateEntrepriseOffresCache();
    this.invalidateEntrepriseCandidaturesCache();
    this.invalidateEntrepriseConversationCaches();
  }

  private storage(): Storage | null {
    if (typeof window === 'undefined') {
      return null;
    }

    return window.localStorage;
  }
}
