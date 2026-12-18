import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, shareReplay, throwError, timeout } from 'rxjs';

export type OffreStatut = 'brouillon' | 'publiee' | 'fermee';

export interface OffreEntreprise {
  id: number;
  name: string;
  email: string;
  profile_photo_url?: string;
}

export interface OffreRequiredSkill {
  nom: string;
  niveau: number;
}

export interface Offre {
  id: number;
  entreprise_id: number;
  titre: string;
  description: string;
  lieu: string | null;
  type_stage: string | null;
  remuneration: string | null;
  date_limite: string | null;
  statut: OffreStatut;
  created_at: string;
  updated_at: string;
  entreprise?: OffreEntreprise;
  competences?: string[];
  competences_requises?: OffreRequiredSkill[];
  matching_score?: number | null;
  matching_label?: string | null;
  matching_summary?: string | null;
  matching_coverage?: number | null;
  required_skills_mastered?: boolean;
  is_recommended?: boolean;
  matched_skills?: string[];
  missing_skills?: string[];
}

export interface OffrePayload {
  titre: string;
  description: string;
  lieu: string;
  type_stage: string;
  remuneration: number | null;
  date_limite: string;
  statut: OffreStatut;
  competences_requises?: OffreRequiredSkill[];
}

export interface OffreResponse {
  message: string;
  offre: Offre;
}

export interface MessageResponse {
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class OffreService {
  private http = inject(HttpClient);
  private apiUrl = '/api';
  private readonly listCacheTtlMs = 30000;
  private offresCache: { expiresAt: number; value$: Observable<Offre[]> } | null = null;
  private entrepriseOffresCache: { expiresAt: number; value$: Observable<Offre[]> } | null = null;

  getOffres(options: { force?: boolean } = {}): Observable<Offre[]> {
    const now = Date.now();

    if (!options.force && this.offresCache && this.offresCache.expiresAt > now) {
      return this.offresCache.value$;
    }

    const request$ = this.http
      .get<Offre[]>(`${this.apiUrl}/offres`, {
        params: this.freshParams()
      })
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          if (this.offresCache?.value$ === request$) {
            this.offresCache = null;
          }

          return throwError(() => error);
        })
      );

    this.offresCache = {
      expiresAt: now + this.listCacheTtlMs,
      value$: request$,
    };

    return request$;
  }

  getOffre(id: number): Observable<Offre> {
    return this.http
      .get<Offre>(`${this.apiUrl}/offres/${id}`, {
        params: this.freshParams()
      })
      .pipe(timeout(10000));
  }

  getEntrepriseOffres(options: { force?: boolean } = {}): Observable<Offre[]> {
    const now = Date.now();

    if (!options.force && this.entrepriseOffresCache && this.entrepriseOffresCache.expiresAt > now) {
      return this.entrepriseOffresCache.value$;
    }

    const request$ = this.http
      .get<Offre[]>(`${this.apiUrl}/entreprise/offres`, {
        params: this.freshParams()
      })
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          if (this.entrepriseOffresCache?.value$ === request$) {
            this.entrepriseOffresCache = null;
          }

          return throwError(() => error);
        })
      );

    this.entrepriseOffresCache = {
      expiresAt: now + this.listCacheTtlMs,
      value$: request$,
    };

    return request$;
  }

  createEntrepriseOffre(payload: OffrePayload): Observable<OffreResponse> {
    this.invalidateOffresCache();
    this.invalidateEntrepriseOffresCache();
    return this.http.post<OffreResponse>(`${this.apiUrl}/entreprise/offres`, payload);
  }

  updateEntrepriseOffre(id: number, payload: Partial<OffrePayload>): Observable<OffreResponse> {
    this.invalidateOffresCache();
    this.invalidateEntrepriseOffresCache();
    return this.http.patch<OffreResponse>(`${this.apiUrl}/entreprise/offres/${id}`, payload);
  }

  deleteEntrepriseOffre(id: number): Observable<MessageResponse> {
    this.invalidateOffresCache();
    this.invalidateEntrepriseOffresCache();
    return this.http.delete<MessageResponse>(`${this.apiUrl}/entreprise/offres/${id}`);
  }

  getAdminOffres(): Observable<Offre[]> {
    return this.http
      .get<Offre[]>(`${this.apiUrl}/admin/offres`, {
        params: this.freshParams()
      })
      .pipe(timeout(10000));
  }

  updateAdminOffre(id: number, payload: Partial<OffrePayload>): Observable<OffreResponse> {
    this.invalidateOffresCache();
    return this.http.patch<OffreResponse>(`${this.apiUrl}/admin/offres/${id}`, payload);
  }

  deleteAdminOffre(id: number): Observable<MessageResponse> {
    this.invalidateOffresCache();
    return this.http.delete<MessageResponse>(`${this.apiUrl}/admin/offres/${id}`);
  }

  invalidateOffresCache(): void {
    this.offresCache = null;
  }

  invalidateEntrepriseOffresCache(): void {
    this.entrepriseOffresCache = null;
  }

  private freshParams(): HttpParams {
    return new HttpParams().set('_', Date.now().toString());
  }
}
