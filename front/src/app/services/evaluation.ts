import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
// Removed environment import

export interface EvaluationItem {
  id: number;
  note: number;
  commentaire?: string;
  created_at: string;
  likes_count: number;
  is_liked: boolean;
  etudiant: {
    id: number;
    name: string;
    profile_photo_url?: string;
  };
}

export interface EvaluationResponse {
  evaluations: any; // Paginator
  distribution: { [key: number]: number };
  total_reviews: number;
  average: number;
}

@Injectable({
  providedIn: 'root'
})
export class EvaluationService {
  private http = inject(HttpClient);
  private apiUrl = '/api/etudiant';

  getEvaluations(entrepriseId: number, params?: any): Observable<EvaluationResponse> {
    return this.http.get<EvaluationResponse>(`${this.apiUrl}/entreprises/${entrepriseId}/evaluations`, { params });
  }

  getRateStatus(entrepriseId: number): Observable<{ rated: boolean, note?: number, commentaire?: string }> {
    return this.http.get<{ rated: boolean, note?: number, commentaire?: string }>(`${this.apiUrl}/entreprises/${entrepriseId}/rate-status`);
  }

  submitRating(entrepriseId: number, data: { note: number, commentaire?: string }): Observable<any> {
    return this.http.post(`${this.apiUrl}/entreprises/${entrepriseId}/rate`, data);
  }

  deleteRating(entrepriseId: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/entreprises/${entrepriseId}/rate`);
  }

  toggleLike(entrepriseId: number, evaluationId: number): Observable<{ liked: boolean, message: string }> {
    return this.http.post<{ liked: boolean, message: string }>(`${this.apiUrl}/entreprises/${entrepriseId}/evaluations/${evaluationId}/like`, {});
  }

  report(entrepriseId: number, evaluationId: number, reason: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/entreprises/${entrepriseId}/evaluations/${evaluationId}/report`, { reason });
  }
}
