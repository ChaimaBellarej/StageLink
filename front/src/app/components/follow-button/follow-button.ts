import { Component, Input, Output, EventEmitter, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FollowService } from '../../services/follow';

@Component({
  selector: 'app-follow-button',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './follow-button.html',
  styleUrls: ['./follow-button.css']
})
export class FollowButtonComponent implements OnInit {
  @Input() entrepriseId!: number;
  @Input() initialStatus?: boolean;

  @Output() statusChanged = new EventEmitter<boolean>();

  private followService = inject(FollowService);
  private cd = inject(ChangeDetectorRef);

  isFollowing = false;
  isLoading = false;

  ngOnInit() {
    if (this.initialStatus !== undefined) {
      this.isFollowing = this.initialStatus;
    }
    // Always verify real status from API
    if (this.entrepriseId) {
      this.checkStatus();
    }
  }

  checkStatus() {
    this.followService.getFollowStatus(this.entrepriseId).subscribe({
      next: (res) => {
        this.isFollowing = res.following;
        this.cd.detectChanges();
      },
      error: () => {}
    });
  }

  toggleFollow(event: Event) {
    event.stopPropagation();
    event.preventDefault();

    if (!this.entrepriseId || this.isLoading) return;

    this.isLoading = true;
    this.cd.detectChanges();

    this.followService.toggleFollow(this.entrepriseId).subscribe({
      next: (res) => {
        this.isFollowing = res.following;
        this.isLoading = false;
        this.statusChanged.emit(this.isFollowing);
        this.cd.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.cd.detectChanges();
      }
    });
  }
}
