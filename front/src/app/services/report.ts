import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ReportPayload {
  target_type: string;
  target_id: number;
  reason: string;
  custom_reason?: string;
  description?: string;
  priority?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  private http = inject(HttpClient);
  private apiUrl = `/api/reports`;

  submitReport(payload: ReportPayload): Observable<any> {
    return this.http.post(this.apiUrl, payload);
  }
}
