import { ChangeDetectorRef, Component, NgZone, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminSidebar } from '../../components/admin-sidebar/admin-sidebar';
import { ModerationService, Report, ModerationStats } from '../../services/moderation.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-admin-moderation',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminSidebar],
  templateUrl: './admin-moderation.component.html',
  styleUrls: ['./admin-moderation.component.css']
})
export class AdminModerationComponent implements OnInit, OnDestroy {
  private moderationService = inject(ModerationService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);

  stats: ModerationStats | null = null;
  reports: Report[] = [];
  pagination: any = null;
  loading = true;
  error = '';

  filters = {
    status: '',
    priority: '',
    type: '',
    page: 1
  };

  private sub: Subscription | null = null;
  private destroyed = false;

  ngOnInit(): void {
    this.loadData();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.sub?.unsubscribe();
  }

  loadData(): void {
    this.sub?.unsubscribe();
    this.loading = true;
    this.error = '';
    this.sub = this.moderationService.getReports(this.filters).subscribe({
      next: (res) => {
        this.zone.run(() => {
          try {
            const reportsPayload = res?.reports;
            const reportRows = Array.isArray(reportsPayload?.data)
              ? reportsPayload.data
              : Array.isArray(reportsPayload)
                ? reportsPayload
                : [];

            this.stats = res?.stats ?? {
              total: 0,
              pending: 0,
              urgent: 0,
              resolved: 0,
              companies_reported: 0,
              comments_reported: 0,
            };
            this.reports = reportRows;
            this.pagination = reportsPayload && !Array.isArray(reportsPayload) ? reportsPayload : null;

            if (!res || reportsPayload === undefined) {
              this.error = 'Reponse de moderation invalide.';
            }
          } catch (error) {
            console.error('Invalid moderation payload', error);
            this.stats = null;
            this.reports = [];
            this.pagination = null;
            this.error = 'Impossible d afficher les signalements pour le moment.';
          } finally {
            this.loading = false;
            this.flushView();
          }
        });
      },
      error: (err) => {
        this.zone.run(() => {
          console.error('Error loading reports', err);
          this.error = err.error?.message ?? 'Impossible de charger les signalements.';
          this.loading = false;
          this.flushView();
        });
      }
    });
  }

  applyFilters(): void {
    this.filters.page = 1;
    this.loadData();
  }

  changePage(page: number): void {
    this.filters.page = page;
    this.loadData();
  }

  openReport(reportId: number, event?: MouseEvent): void {
    if (
      event &&
      (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
    ) {
      return;
    }

    event?.preventDefault();
    void this.router.navigate(['/admin/moderation/reports', reportId]);
  }

  getPriorityClass(priority: string): string {
    switch (priority) {
      case 'urgent': return 'prio-urgent';
      case 'high': return 'prio-high';
      case 'medium': return 'prio-medium';
      case 'low': return 'prio-low';
      default: return '';
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'pending': return 'status-pending';
      case 'under_review': return 'status-review';
      case 'resolved': return 'status-resolved';
      case 'rejected': return 'status-rejected';
      default: return '';
    }
  }

  getTargetLabel(type: string): string {
    switch (type) {
      case 'entreprise': return 'Entreprise';
      case 'evaluation': return 'Avis / Commentaire';
      default: return type;
    }
  }

  private flushView(): void {
    if (this.destroyed) {
      return;
    }

    this.cdr.detectChanges();
  }
}
