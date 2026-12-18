import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { timeout } from 'rxjs/operators';

export interface BadgeProgress {
  current: number;
  total: number;
}

export interface Badge {
  key: string;
  name: string;
  description: string;
  icon: string;
  color: 'purple' | 'blue' | 'green' | 'orange' | 'gold' | 'teal';
  unlocked: boolean;
  unlocked_at: string | null;
  progress: BadgeProgress | null;
  criteria: string;
}

export interface BadgesResponse {
  message: string;
  badges: Badge[];
  summary: {
    total: number;
    unlocked: number;
    locked: number;
  };
}

@Injectable({ providedIn: 'root' })
export class BadgeService {
  private http = inject(HttpClient);
  private apiUrl = '/api';

  getBadges(): Observable<BadgesResponse> {
    return this.http
      .get<BadgesResponse>(`${this.apiUrl}/etudiant/badges`)
      .pipe(timeout(10000));
  }
}
