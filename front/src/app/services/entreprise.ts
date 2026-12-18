import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class EntrepriseService {
  private apiUrl = '/api';

  constructor(private http: HttpClient) {}

  getVitrine(id: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/etudiant/entreprises/${id}/vitrine`);
  }

  getEntreprises(search?: string): Observable<any[]> {
    let params = {};
    if (search) {
      params = { search };
    }
    return this.http.get<any[]>(`${this.apiUrl}/etudiant/entreprises`, { params });
  }

  toggleFollow(id: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/etudiant/entreprises/${id}/follow`, {});
  }

  getFollowStatus(id: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/etudiant/entreprises/${id}/follow-status`);
  }

  rateEntreprise(id: number, note: number, commentaire?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/etudiant/entreprises/${id}/rate`, { note, commentaire });
  }

  getRateStatus(id: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/etudiant/entreprises/${id}/rate-status`);
  }

  report(id: number, reason: string, description?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/etudiant/entreprises/${id}/report`, { reason, description });
  }
}
