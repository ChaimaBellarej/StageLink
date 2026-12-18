import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, shareReplay, throwError, timeout } from 'rxjs';
import { AuthUser } from './auth';

export type SkillGapPriority = 'high' | 'medium' | 'low';

export interface SkillGapSummary {
  profile_score: number;
  matching_score: number;
  competences_total: number;
  matching_offres: number;
  offres_bloquees: number;
  competences_manquantes_total: number;
}

export interface SkillGapSkill {
  key: string;
  name: string;
  level: number;
  priority: SkillGapPriority;
  source: 'competence' | 'profile';
}

export interface SkillGapMissingSkill {
  key: string;
  name: string;
  current_level: number;
  target_level: number;
  gap: number;
  offres_count: number;
  unlocks_offres: number;
  priority: SkillGapPriority;
}

export interface SkillGapRecommendation {
  skill: string;
  priority: SkillGapPriority;
  unlocks_offres: number;
  current_level: number;
  target_level: number;
  action: string;
}

export interface SkillGapOfferMatch {
  id: number;
  titre: string;
  entreprise: string | null;
  lieu: string | null;
  type_stage: string | null;
  date_limite: string | null;
  score: number;
  matched_skills: string[];
  missing_skills: string[];
  required_skills: string[];
  already_applied: boolean;
}

export interface SkillGapMarketSkill {
  key: string;
  name: string;
  offres_count: number;
  share: number;
}

export interface SkillGapResponse {
  message: string;
  user: Pick<AuthUser, 'id' | 'name' | 'email' | 'role' | 'profile_photo_url'>;
  summary: SkillGapSummary;
  mastered_skills: SkillGapSkill[];
  missing_skills: SkillGapMissingSkill[];
  recommendations: SkillGapRecommendation[];
  offer_matches: SkillGapOfferMatch[];
  market_skills: SkillGapMarketSkill[];
  note: string;
}

@Injectable({
  providedIn: 'root'
})
export class SkillGapService {
  private http = inject(HttpClient);
  private apiUrl = '/api';
  private readonly cacheTtlMs = 45000;
  private skillGapCache: { expiresAt: number; value$: Observable<SkillGapResponse> } | null = null;

  getEtudiantSkillGap(options: { force?: boolean } = {}): Observable<SkillGapResponse> {
    const now = Date.now();

    if (!options.force && this.skillGapCache && this.skillGapCache.expiresAt > now) {
      return this.skillGapCache.value$;
    }

    const request$ = this.http
      .get<SkillGapResponse>(`${this.apiUrl}/etudiant/skill-gap`)
      .pipe(
        timeout(10000),
        shareReplay(1),
        catchError((error) => {
          if (this.skillGapCache?.value$ === request$) {
            this.skillGapCache = null;
          }

          return throwError(() => error);
        })
      );

    this.skillGapCache = {
      expiresAt: now + this.cacheTtlMs,
      value$: request$,
    };

    return request$;
  }

  invalidateSkillGapCache(): void {
    this.skillGapCache = null;
  }
}
