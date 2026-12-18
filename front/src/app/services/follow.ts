import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
// Removed environment import

export interface FollowedEntreprise {
  id: number;
  name: string;
  slogan?: string;
  industry?: string;
  lieu?: string;
  profile_photo_url?: string;
  offres_count: number;
  followers_count: number;
  note_moyenne: number;
  followed_at: string;
  last_active: string;
}

export interface NetworkActivity {
  latest_offers: any[];
  suggestions: any[];
}

@Injectable({
  providedIn: 'root'
})
export class FollowService {
  private http = inject(HttpClient);
  private apiUrl = '/api/etudiant';

  getFollowStatus(entrepriseId: number): Observable<{ following: boolean }> {
    return this.http.get<{ following: boolean }>(`${this.apiUrl}/entreprises/${entrepriseId}/follow-status`);
  }

  toggleFollow(entrepriseId: number): Observable<{ following: boolean, message: string }> {
    return this.http.post<{ following: boolean, message: string }>(`${this.apiUrl}/entreprises/${entrepriseId}/follow`, {});
  }

  getFollowedEntreprises(params?: any): Observable<{ data: any, filters: any }> {
    return this.http.get<{ data: any, filters: any }>(`${this.apiUrl}/entreprises-suivies`, { params });
  }

  getNetworkActivity(): Observable<NetworkActivity> {
    return this.http.get<NetworkActivity>(`${this.apiUrl}/reseau-activite`);
  }
}
