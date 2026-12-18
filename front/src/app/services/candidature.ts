import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, throwError, timeout } from 'rxjs';
import { AuthUser, MessageResponse } from './auth';
import { Offre } from './offre';

export type CandidatureStatut = 'en_attente' | 'acceptee' | 'refusee';

export interface Candidature {
  id: number;
  offre_id: number;
  etudiant_id: number;
  motivation: string | null;
  statut: CandidatureStatut;
  created_at: string;
  updated_at: string;
  refusal_reason?: string | null;
  offre?: Offre;
  etudiant?: AuthUser;
  conversation?: {
    id: number;
    candidature_id: number;
  };
}

export interface CandidaturePayload {
  motivation?: string;
}

export interface CandidatureResponse {
  message: string;
  candidature: Candidature;
}

@Injectable({ providedIn: 'root' })
export class CandidatureService {
  private http   = inject(HttpClient);
  private apiUrl = '/api';
  private readonly etudiantCacheTtlMs = 30000;
  private readonly entrepriseCacheTtlMs = 30000;
  private etudiantCandidaturesCache: { expiresAt: number; value$: Observable<Candidature[]> } | null = null;
  private entrepriseCandidaturesCache: { expiresAt: number; value$: Observable<Candidature[]> } | null = null;

  // ── Étudiant ──────────────────────────────────────────────────────────────

  getEtudiantCandidatures(options: { force?: boolean } = {}): Observable<Candidature[]> {
    const now = Date.now();

    if (
      !options.force &&
      this.etudiantCandidaturesCache &&
      this.etudiantCandidaturesCache.expiresAt > now
    ) {
      return this.etudiantCandidaturesCache.value$;
    }

    const request$ = this.http
      .get<Candidature[]>(`${this.apiUrl}/etudiant/candidatures`)
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          if (this.etudiantCandidaturesCache?.value$ === request$) {
            this.etudiantCandidaturesCache = null;
          }

          return throwError(() => error);
        })
      );

    this.etudiantCandidaturesCache = {
      expiresAt: now + this.etudiantCacheTtlMs,
      value$: request$,
    };

    return request$;
  }

  createCandidature(
    offreId: number,
    payload: CandidaturePayload = {}
  ): Observable<CandidatureResponse> {
    this.invalidateEtudiantCandidaturesCache();
    return this.http
      .post<CandidatureResponse>(`${this.apiUrl}/offres/${offreId}/candidatures`, payload, {
        headers: { 'Accept': 'application/json' }
      })
      .pipe(timeout(10000));
  }

  /** Supprime une candidature de l'étudiant connecté */
  deleteCandidature(candidatureId: number): Observable<MessageResponse> {
    this.invalidateEtudiantCandidaturesCache();
    return this.http
      .delete<MessageResponse>(`${this.apiUrl}/etudiant/candidatures/${candidatureId}`)
      .pipe(timeout(10000));
  }

  generateMotivationLetter(offreId: number): Observable<{ message: string; letter: string }> {
    return this.http
      .post<{ message: string; letter: string }>(`${this.apiUrl}/etudiant/ai/generate-motivation-letter`, { offre_id: offreId })
      .pipe(timeout(15000));
  }

  // ── Entreprise ────────────────────────────────────────────────────────────

  getEntrepriseCandidatures(options: { force?: boolean } = {}): Observable<Candidature[]> {
    const now = Date.now();

    if (
      !options.force &&
      this.entrepriseCandidaturesCache &&
      this.entrepriseCandidaturesCache.expiresAt > now
    ) {
      return this.entrepriseCandidaturesCache.value$;
    }

    const request$ = this.http
      .get<Candidature[]>(`${this.apiUrl}/entreprise/candidatures`)
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          if (this.entrepriseCandidaturesCache?.value$ === request$) {
            this.entrepriseCandidaturesCache = null;
          }

          return throwError(() => error);
        })
      );

    this.entrepriseCandidaturesCache = {
      expiresAt: now + this.entrepriseCacheTtlMs,
      value$: request$,
    };

    return request$;
  }

  updateEntrepriseCandidature(
    candidatureId: number,
    statut: CandidatureStatut
  ): Observable<CandidatureResponse> {
    this.invalidateEntrepriseCandidaturesCache();
    return this.http
      .patch<CandidatureResponse>(
        `${this.apiUrl}/entreprise/candidatures/${candidatureId}`,
        { statut }
      )
      .pipe(timeout(10000));
  }

  // ── Admin ─────────────────────────────────────────────────────────────────

  getAdminCandidatures(): Observable<Candidature[]> {
    return this.http
      .get<Candidature[]>(`${this.apiUrl}/admin/candidatures`)
      .pipe(timeout(10000));
  }

  deleteAdminCandidature(candidatureId: number): Observable<MessageResponse> {
    return this.http
      .delete<MessageResponse>(`${this.apiUrl}/admin/candidatures/${candidatureId}`)
      .pipe(timeout(10000));
  }

  invalidateEtudiantCandidaturesCache(): void {
    this.etudiantCandidaturesCache = null;
  }

  invalidateEntrepriseCandidaturesCache(): void {
    this.entrepriseCandidaturesCache = null;
  }
}
