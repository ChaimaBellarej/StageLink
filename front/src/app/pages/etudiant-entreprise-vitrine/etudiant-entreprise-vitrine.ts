import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef, HostListener } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { EntrepriseService } from '../../services/entreprise';
import { AuthService } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';
import { EvaluationService, EvaluationItem, EvaluationResponse } from '../../services/evaluation';
import { FollowButtonComponent } from '../../components/follow-button/follow-button';
import { finalize } from 'rxjs';
import { ReportService } from '../../services/report';
import { StudentTopbarComponent } from '../../components/student-topbar/student-topbar';

@Component({
  selector: 'app-etudiant-entreprise-vitrine',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, FollowButtonComponent, StudentTopbarComponent],
  templateUrl: './etudiant-entreprise-vitrine.html',
  styleUrls: ['./etudiant-entreprise-vitrine.css', '../../shared/student-sidebar.css']
})
export class EtudiantEntrepriseVitrineComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private entrepriseService = inject(EntrepriseService);
  private authService = inject(AuthService);
  private changeDetector = inject(ChangeDetectorRef);
  private location = inject(Location);
  public unreadMessages = inject(UnreadMessagesService);

  loading = true;
  error = '';
  entreprise: any = null;
  stats: any = null;
  role: string | null = null;
  sidebarCollapsed = false;
  mobileSidebarOpen = false;
  isFollowing = false;
  userRating = 0;
  userComment = '';
  hasRated = false;
  isRatingLoading = false;
  heroScrolled = false;

  currentUserName = 'Utilisateur';
  profilePhotoUrl: string | null = null;

  // Active tab
  activeTab: 'apropos' | 'offres' | 'culture' | 'galerie' | 'avis' = 'apropos';

  // Reviews & Rating
  private evaluationService = inject(EvaluationService);
  private reportService = inject(ReportService);
  hoverRating = 0;
  myRating = { note: 0, commentaire: '' };
  isSubmittingReview = false;
  isEditingReview = false;
  
  reviews: EvaluationItem[] = [];
  distribution: { [key: number]: number } = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  totalReviews = 0;
  isLoadingReviews = false;
  reviewSort = 'recent';
  reviewsPagination: any = null;

  // Report Modal State
  reportModal = {
    open: false,
    review: null as any,
    selectedReason: '',
    customReason: '',
    submitting: false
  };

  deleteModal = {
    open: false,
    submitting: false
  };

  entrepriseReportModal = {
    open: false,
    selectedReason: '',
    customReason: '',
    submitting: false
  };

  successModal = {
    open: false,
    title: '',
    description: '',
  };

  reportReasons = [
    { value: 'faux', label: 'Avis faux ou trompeur', icon: 'fa-circle-exclamation' },
    { value: 'inapproprie', label: 'Contenu inapproprié ou offensant', icon: 'fa-ban' },
    { value: 'spam', label: 'Spam ou publicité', icon: 'fa-robot' },
    { value: 'horssujet', label: 'Hors sujet', icon: 'fa-comment-slash' },
    { value: 'autre', label: 'Autre raison', icon: 'fa-ellipsis' },
  ];

  entrepriseReportReasons = [
    { value: 'infos_fausses', label: 'Informations erronées', icon: 'fa-circle-info' },
    { value: 'offres_frauduleuses', label: 'Offres frauduleuses / Spam', icon: 'fa-shield-virus' },
    { value: 'injoignable', label: 'Entreprise injoignable', icon: 'fa-phone-slash' },
    { value: 'comportement', label: 'Comportement inapproprié', icon: 'fa-user-slash' },
    { value: 'autre', label: 'Autre raison', icon: 'fa-ellipsis' },
  ];

  // Gallery
  selectedPhoto: string | null = null;
  selectedPhotoIndex = 0;
  activeGalleryCategory: string = 'all';

  galleryCategories = [
    { key: 'all',         label: 'Tout', icon: 'fa-grip' },
    { key: 'bureaux',     label: 'Bureaux', icon: 'fa-building' },
    { key: 'equipe',      label: 'Équipe', icon: 'fa-users' },
    { key: 'evenements',  label: 'Événements', icon: 'fa-calendar-star' },
    { key: 'environnement', label: 'Environnement', icon: 'fa-leaf' },
  ];

  // Animated counters
  displayStats: any = { offres_count: 0, candidats_recrutes: 0, note_moyenne: 0, taux_reponse: 0 };
  private counterIntervals: any[] = [];

  ngOnInit(): void {
    this.role = this.authService.getRole();
    if (this.role === 'etudiant') {
      this.unreadMessages.init('etudiant');
    }
    this.loadUserFromSession();
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      void this.router.navigate(['/offres']);
      return;
    }
    this.loadVitrine(id);
    this.loadFollowStatus(id);
    this.loadRatingStatus(id);
  }

  ngOnDestroy(): void {
    this.counterIntervals.forEach(i => clearInterval(i));
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.heroScrolled = window.scrollY > 80;
  }

  private loadVitrine(id: number): void {
    this.loading = true;
    this.entrepriseService.getVitrine(id).pipe(
      finalize(() => {
        this.loading = false;
        this.changeDetector.detectChanges();
      })
    ).subscribe({
      next: (res: any) => {
        this.entreprise = res.entreprise;
        this.stats = res.stats;
        this.startCounters();
      },
      error: (err: any) => {
        this.error = "Impossible de charger la vitrine de l'entreprise.";
      }
    });
  }

  private startCounters(): void {
    if (!this.stats) return;
    const targets: Record<string, number> = {
      offres_count: this.stats.offres_count ?? 0,
      candidats_recrutes: this.stats.candidats_recrutes ?? 0,
      note_moyenne: this.stats.note_moyenne ?? 0,
      taux_reponse: this.stats.taux_reponse ?? 0,
    };

    Object.keys(targets).forEach(key => {
      const target = targets[key];
      const isDecimal = key === 'note_moyenne';
      let current = 0;
      const step = target / 40;
      const interval = setInterval(() => {
        current = Math.min(current + step, target);
        this.displayStats[key] = isDecimal ? current.toFixed(1) : Math.floor(current);
        if (current >= target) clearInterval(interval);
        this.changeDetector.detectChanges();
      }, 30);
      this.counterIntervals.push(interval);
    });
  }



  // Legacy follow methods kept for compatibility with other parts of the template if needed
  toggleFollow(): void {}
  private loadFollowStatus(id: number): void {}

  private loadRatingStatus(id: number): void {
    this.evaluationService.getRateStatus(id).subscribe({
      next: (res) => {
        this.hasRated = res.rated;
        if (res.rated) {
          this.userRating = res.note || 0;
          this.myRating.note = res.note || 0;
          this.myRating.commentaire = res.commentaire || '';
        }
        this.changeDetector.detectChanges();
      }
    });
  }

  setMyRating(stars: number): void {
    if (this.hasRated && !this.isEditingReview) return;
    this.myRating.note = stars;
  }

  submitReview(): void {
    if (this.myRating.note === 0 || !this.entreprise?.id) return;
    
    this.isSubmittingReview = true;
    this.evaluationService.submitRating(this.entreprise.id, this.myRating).subscribe({
      next: (res) => {
        this.isSubmittingReview = false;
        this.hasRated = true;
        this.isEditingReview = false;
        this.userRating = this.myRating.note;
        if (this.stats) {
          this.stats.note_moyenne = res.average;
          this.displayStats['note_moyenne'] = Number(res.average).toFixed(1);
        }
        this.loadReviews(1);
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.isSubmittingReview = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  cancelEditReview(): void {
    this.isEditingReview = false;
    this.loadRatingStatus(this.entreprise?.id);
  }

  openDeleteModal(): void {
    this.deleteModal.open = true;
    this.changeDetector.detectChanges();
  }

  closeDeleteModal(): void {
    this.deleteModal.open = false;
    this.changeDetector.detectChanges();
  }

  confirmDeleteReview(): void {
    if (!this.entreprise?.id || this.deleteModal.submitting) return;
    
    this.deleteModal.submitting = true;
    this.changeDetector.detectChanges();

    this.evaluationService.deleteRating(this.entreprise.id).subscribe({
      next: () => {
        this.deleteModal.submitting = false;
        this.deleteModal.open = false;
        this.hasRated = false;
        this.userRating = 0;
        this.myRating = { note: 0, commentaire: '' };
        this.loadReviews(1);
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.deleteModal.submitting = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  deleteReview(): void {
    this.openDeleteModal();
  }

  loadReviews(page = 1): void {
    if (!this.entreprise?.id) return;
    
    this.isLoadingReviews = true;
    this.evaluationService.getEvaluations(this.entreprise.id, { page, sort: this.reviewSort }).subscribe({
      next: (res) => {
        this.isLoadingReviews = false;
        this.reviews = res.evaluations.data;
        this.reviewsPagination = res.evaluations;
        this.distribution = res.distribution;
        this.totalReviews = res.total_reviews;
        if (this.stats && res.average) {
          this.stats.note_moyenne = res.average;
          this.displayStats['note_moyenne'] = Number(res.average).toFixed(1);
        }
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.isLoadingReviews = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  toggleReviewLike(review: EvaluationItem): void {
    if (!this.entreprise?.id) return;
    
    this.evaluationService.toggleLike(this.entreprise.id, review.id).subscribe({
      next: (res) => {
        review.is_liked = res.liked;
        review.likes_count += res.liked ? 1 : -1;
        this.changeDetector.detectChanges();
      }
    });
  }

  openReportModal(review: EvaluationItem): void {
    this.reportModal = { open: true, review, selectedReason: '', customReason: '', submitting: false };
    this.changeDetector.detectChanges();
  }

  closeReportModal(): void {
    this.reportModal.open = false;
    this.changeDetector.detectChanges();
  }

  submitReport(): void {
    if (!this.reportModal.selectedReason || !this.reportModal.review?.id) return;
    
    this.reportModal.submitting = true;
    this.changeDetector.detectChanges();

    this.reportService.submitReport({
      target_type: 'evaluation',
      target_id: this.reportModal.review.id,
      reason: this.reportModal.selectedReason,
      custom_reason: this.reportModal.selectedReason === 'autre' ? this.reportModal.customReason : undefined,
      priority: this.reportModal.selectedReason === 'inapproprie' ? 'high' : 'medium'
    }).subscribe({
      next: () => {
        this.reportModal.open = false;
        this.reportModal.submitting = false;
        this.successModal = {
          open: true,
          title: 'Signalement envoye',
          description: 'Merci. Votre signalement est en cours de traitement par notre equipe de moderation.',
        };
        this.changeDetector.detectChanges();
        return;
        alert('Merci, votre signalement a été envoyé à l\'administration.');
      },
      error: () => {
        this.reportModal.submitting = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  openEntrepriseReportModal(): void {
    this.entrepriseReportModal = { open: true, selectedReason: '', customReason: '', submitting: false };
    this.changeDetector.detectChanges();
  }

  closeEntrepriseReportModal(): void {
    this.entrepriseReportModal.open = false;
    this.changeDetector.detectChanges();
  }

  closeSuccessModal(): void {
    this.successModal.open = false;
    this.changeDetector.detectChanges();
  }

  submitEntrepriseReport(): void {
    if (!this.entrepriseReportModal.selectedReason || !this.entreprise?.id) return;
    
    this.entrepriseReportModal.submitting = true;
    this.changeDetector.detectChanges();

    this.reportService.submitReport({
      target_type: 'entreprise',
      target_id: this.entreprise.id,
      reason: this.entrepriseReportModal.selectedReason,
      custom_reason: this.entrepriseReportModal.selectedReason === 'autre' ? this.entrepriseReportModal.customReason : undefined,
      priority: this.entrepriseReportModal.selectedReason === 'offres_frauduleuses' ? 'urgent' : 'medium'
    }).subscribe({
      next: () => {
        this.entrepriseReportModal.open = false;
        this.entrepriseReportModal.submitting = false;
        this.successModal = {
          open: true,
          title: 'Entreprise signalee',
          description: 'Merci. Ce signalement a bien ete transmis et sera examine par l administration.',
        };
        this.changeDetector.detectChanges();
        return;
        alert('Merci, l\'administration va examiner le profil de cette entreprise.');
      },
      error: () => {
        this.entrepriseReportModal.submitting = false;
        this.changeDetector.detectChanges();
      }
    });
  }

  onFollowStatusChanged(status: boolean): void {
    this.isFollowing = status;
    this.changeDetector.detectChanges();
  }

  submitRating(note: number): void {
    // Quick rating from hero section
    this.setMyRating(note);
    if (!this.hasRated) {
      this.submitReview();
    }
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  openMobileSidebar(): void {
    this.mobileSidebarOpen = true;
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen = false;
  }

  openLightbox(photoUrl: string, index: number): void {
    this.selectedPhoto = photoUrl;
    this.selectedPhotoIndex = index;
    this.changeDetector.detectChanges();
  }

  closeLightbox(): void {
    this.selectedPhoto = null;
    this.changeDetector.detectChanges();
  }

  prevPhoto(): void {
    const photos = this.entreprise?.entreprise_photos ?? [];
    this.selectedPhotoIndex = (this.selectedPhotoIndex - 1 + photos.length) % photos.length;
    this.selectedPhoto = photos[this.selectedPhotoIndex]?.photo_path;
    this.changeDetector.detectChanges();
  }

  nextPhoto(): void {
    const photos = this.entreprise?.entreprise_photos ?? [];
    this.selectedPhotoIndex = (this.selectedPhotoIndex + 1) % photos.length;
    this.selectedPhoto = photos[this.selectedPhotoIndex]?.photo_path;
    this.changeDetector.detectChanges();
  }

  goBack(): void {
    this.router.navigate(['/etudiant/dashboard']);
  }

  logout(): void {
    const token = this.authService.getToken ? this.authService.getToken() : undefined;
    this.authService.clearSession();
    void this.router.navigate(['/login']);
    this.authService.logout(token).subscribe({ next: () => {}, error: () => {} });
  }

  getCompanyInitial(): string {
    return (this.entreprise?.name ?? '?').charAt(0).toUpperCase();
  }

  getInitials(): string {
    return this.currentUserName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'ST';
  }

  getReviewerInitials(name?: string): string {
    if (!name) return 'S';
    return name.split(' ').filter(Boolean).map(p => p[0]).join('').substring(0, 2).toUpperCase() || '?';
  }

  setTab(tab: 'apropos' | 'offres' | 'culture' | 'galerie' | 'avis'): void {
    this.activeTab = tab;
    if (tab === 'avis' && this.entreprise?.id) {
      this.loadReviews();
    }
    this.changeDetector.detectChanges();
  }

  private loadUserFromSession(): void {
    const currentUser = this.authService.getCurrentUser();
    if (currentUser) {
      this.currentUserName = currentUser.name || this.currentUserName;
      this.profilePhotoUrl = currentUser.profile_photo_url ?? null;
    }
  }

  getTypeClass(type: string | null | undefined): string {
    if (!type) return 'default';
    return type.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }

  getOffreTabCount(): number {
    return this.entreprise?.offres?.length ?? 0;
  }

  getGalerieCount(): number {
    return this.entreprise?.entreprise_photos?.length ?? 0;
  }

  getAvantagIcon(av: string): string {
    const map: Record<string, string> = {
      'télétravail': 'fa-laptop-house', 'remote': 'fa-laptop-house',
      'mutuelle': 'fa-shield-heart', 'santé': 'fa-heart-pulse',
      'transport': 'fa-bus', 'restaurant': 'fa-utensils', 'repas': 'fa-utensils',
      'formation': 'fa-graduation-cap', 'horaires': 'fa-clock',
      'prime': 'fa-coins', 'bonus': 'fa-coins',
      'sport': 'fa-dumbbell', 'café': 'fa-mug-hot', 'café gratuit': 'fa-mug-hot',
    };
    const lower = av.toLowerCase();
    for (const key of Object.keys(map)) {
      if (lower.includes(key)) return map[key];
    }
    return 'fa-check-circle';
  }

  copyProfileLink(event?: MouseEvent): void {
    const url = window.location.href;
    void navigator.clipboard.writeText(url).then(() => {
      const btn = (event?.currentTarget as HTMLElement) || document.querySelector('.vt-btn-icon');
      if (btn) {
        btn.classList.add('copy-success-anim');
        const icon = btn.querySelector('i');
        if (icon) {
          const originalClass = icon.className;
          icon.className = 'fa-solid fa-check';
          setTimeout(() => {
            btn.classList.remove('copy-success-anim');
            icon.className = originalClass;
          }, 2000);
        }
      }
    });
  }

  setGalleryCategory(cat: string): void {
    this.activeGalleryCategory = cat;
  }

  getFilteredPhotos(): any[] {
    const photos = this.entreprise?.entreprise_photos ?? [];
    if (this.activeGalleryCategory === 'all') return photos;
    return photos.filter((p: any) => p.category === this.activeGalleryCategory);
  }

  getCategoryLabel(cat: string): string {
    const map: Record<string, string> = {
      bureaux: 'Bureaux', equipe: '\u00c9quipe', evenements: '\u00c9v\u00e9nements', environnement: 'Environnement'
    };
    return map[cat] ?? cat;
  }

  getPhotosForLightbox(): any[] {
    return this.getFilteredPhotos();
  }

  openLightboxFiltered(photo: any, filteredList: any[]): void {
    const idx = filteredList.indexOf(photo);
    this.selectedPhotoIndex = idx;
    // Upgrade quality for lightbox
    let path = photo.photo_path;
    if (path.includes('unsplash.com')) {
      path = path.replace('w=900', 'w=1600').replace('q=80', 'q=90');
    }
    this.selectedPhoto = path;
    this.changeDetector.detectChanges();
  }

  prevPhotoFiltered(): void {
    const photos = this.getPhotosForLightbox();
    this.selectedPhotoIndex = (this.selectedPhotoIndex - 1 + photos.length) % photos.length;
    let path = photos[this.selectedPhotoIndex]?.photo_path;
    if (path?.includes('unsplash.com')) {
      path = path.replace('w=900', 'w=1600').replace('q=80', 'q=90');
    }
    this.selectedPhoto = path;
    this.changeDetector.detectChanges();
  }

  nextPhotoFiltered(): void {
    const photos = this.getPhotosForLightbox();
    this.selectedPhotoIndex = (this.selectedPhotoIndex + 1) % photos.length;
    let path = photos[this.selectedPhotoIndex]?.photo_path;
    if (path?.includes('unsplash.com')) {
      path = path.replace('w=900', 'w=1600').replace('q=80', 'q=90');
    }
    this.selectedPhoto = path;
    this.changeDetector.detectChanges();
  }
}
