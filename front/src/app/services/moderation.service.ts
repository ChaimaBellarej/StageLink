import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { timeout, retry } from 'rxjs/operators';

export interface Report {
  id: number;
  reporter_id: number;
  target_type: string;
  target_id: number;
  reason: string;
  custom_reason?: string;
  description?: string;
  status: 'pending' | 'under_review' | 'resolved' | 'rejected';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  admin_note?: string;
  resolved_by?: number;
  resolved_at?: string;
  created_at: string;
  updated_at: string;
  reporter?: { id: number; name: string };
  resolver?: { id: number; name: string };
  target?: any;
}

export interface ModerationAction {
  action: string;
  label: string;
  description: string;
  icon: string;
  variant: 'danger' | 'warning' | 'primary';
  recommended: boolean;
}

export interface ModerationStats {
  total: number;
  pending: number;
  urgent: number;
  resolved: number;
  companies_reported: number;
  comments_reported: number;
}

@Injectable({
  providedIn: 'root'
})
export class ModerationService {
  private http = inject(HttpClient);
  private apiUrl = `/api/admin/moderation/reports`;

  getReports(filters: any = {}): Observable<{stats: ModerationStats, reports: any}> {
    let params = new HttpParams();
    if (filters.status) params = params.set('status', filters.status);
    if (filters.priority) params = params.set('priority', filters.priority);
    if (filters.type) params = params.set('type', filters.type);
    if (filters.page) params = params.set('page', filters.page);

    return this.http.get<{stats: ModerationStats, reports: any}>(this.apiUrl, { params }).pipe(timeout(15000));
  }

  getReportDetails(id: number): Observable<{report: Report, similar_count: number, available_actions: ModerationAction[]}> {
    return this.http.get<{report: Report, similar_count: number, available_actions: ModerationAction[]}>(`${this.apiUrl}/${id}`).pipe(timeout(15000), retry(1));
  }

  updateStatus(id: number, data: {status: string, admin_note?: string}): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/status`, data).pipe(timeout(15000));
  }

  takeAction(id: number, action: string, adminNote?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/${id}/action`, {
      action,
      admin_note: adminNote ?? null,
    }).pipe(timeout(15000));
  }
}
