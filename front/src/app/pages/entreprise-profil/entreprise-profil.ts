import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificationBellComponent } from '../../components/notification-bell/notification-bell';
import { AuthService, AuthUser, ProfileUpdateData } from '../../services/auth';
import { UnreadMessagesService } from '../../services/unread-messages';

@Component({
  selector: 'app-entreprise-profil',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './entreprise-profil.html',
  styleUrls: ['./entreprise-profil.css', '../../shared/student-sidebar.css']
})
export class EntrepriseProfil implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  public unreadMessages = inject(UnreadMessagesService);

  public user: AuthUser | null = null;
  public loading = true;
  public saving = false;
  public success = '';
  public error = '';

  public form: any = {
    name: 'Entreprise Test',
    email: '',
    bio: 'Nous sommes une entreprise de test specialisee dans le domaine de l informatique et du developpement logiciel.',
    city: 'Tunis',
    phone: '+216 71 000 000',
    website_url: 'https://www.entreprise-test.tn',
    industry: 'INFO',
    company_size: '50-100',
    address: '123 Avenue de l Informatique, Tunis',
    matricule_fiscale: '',
    linkedin_url: 'https://linkedin.com/company/entreprise-test',
    slogan: '',
    mission: '',
    vision: '',
    culture: '',
    facebook_url: '',
    instagram_url: '',
    twitter_url: '',
    founded_year: null,
    hq_location: '',
    avantages: [] as string[],
    domaines: [] as string[],
    technologies: [] as string[]
  };

  public sidebarCollapsed = false;
  public mobileSidebarOpen = false;
  public avatarMenuOpen = false;

  public today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  ngOnInit(): void {
    this.unreadMessages.init('entreprise');
    this.loadProfile();
  }

  loadProfile(): void {
    const cachedUser = this.authService.getCurrentUser();

    if (cachedUser) {
      this.applyUser(cachedUser);
      this.loading = false;
    } else {
      this.loading = true;
    }

    this.error = '';

    this.authService.fetchCurrentUser()
      .pipe(
        finalize(() => {
          this.loading = false;
        })
      )
      .subscribe({
        next: (user) => {
          if (user) {
            this.applyUser(user);
          } else if (!this.user) {
            this.error = 'Aucune donnee utilisateur recue.';
          }
        },
        error: (err) => {
          if (this.user) {
            return;
          }

          console.error('Error loading profile:', err);
          this.error = 'Impossible de charger le profil. Verifiez votre connexion.';
        }
      });
  }

  private applyUser(user: AuthUser): void {
    this.user = user;
    this.form = {
      name: user.name || '',
      email: user.email || '',
      bio: user.bio || '',
      city: user.city || '',
      phone: user.phone || '',
      website_url: (user as any).website_url || '',
      industry: (user as any).industry || '',
      company_size: (user as any).company_size || '',
      address: (user as any).address || '',
      matricule_fiscale: user.matricule_fiscale || '',
      linkedin_url: user.linkedin_url || '',
      slogan: (user as any).slogan || '',
      mission: (user as any).mission || '',
      vision: (user as any).vision || '',
      culture: (user as any).culture || '',
      facebook_url: (user as any).facebook_url || '',
      instagram_url: (user as any).instagram_url || '',
      twitter_url: (user as any).twitter_url || '',
      founded_year: (user as any).founded_year || null,
      hq_location: (user as any).hq_location || '',
      avantages: (user as any).avantages || [],
      domaines: (user as any).domaines || [],
      technologies: (user as any).technologies || []
    };
  }

  saveProfile(): void {
    this.saving = true;
    this.success = '';
    this.error = '';

    const payload: ProfileUpdateData = {
      name: this.form.name,
      email: this.form.email,
      bio: this.form.bio,
      city: this.form.city,
      phone: this.form.phone,
      linkedin_url: this.form.linkedin_url,
      ...({
        website_url: this.form.website_url,
        industry: this.form.industry,
        company_size: this.form.company_size,
        address: this.form.address,
        matricule_fiscale: this.form.matricule_fiscale,
        slogan: this.form.slogan,
        mission: this.form.mission,
        vision: this.form.vision,
        culture: this.form.culture,
        facebook_url: this.form.facebook_url,
        instagram_url: this.form.instagram_url,
        twitter_url: this.form.twitter_url,
        founded_year: this.form.founded_year,
        hq_location: this.form.hq_location,
        avantages: this.form.avantages,
        domaines: this.form.domaines,
        technologies: this.form.technologies
      } as any)
    };

    this.authService.updateProfile(payload).subscribe({
      next: () => {
        this.success = 'Profil mis a jour avec succes !';
        this.saving = false;
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Erreur lors de la mise a jour.';
        this.saving = false;
      }
    });
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.error = '';

    this.authService.uploadProfilePhoto(file).subscribe({
      next: (res) => {
        this.applyUser(res.user);
        this.success = 'Photo de profil mise a jour !';
        input.value = '';
        setTimeout(() => this.success = '', 3000);
      },
      error: () => {
        this.error = 'Erreur lors de l upload.';
      }
    });
  }

  onCoverSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.error = '';

    this.authService.uploadProfileCover(file).subscribe({
      next: (res) => {
        this.applyUser(res.user);
        this.success = 'Banner mis a jour !';
        input.value = '';
        setTimeout(() => this.success = '', 3000);
      },
      error: () => {
        this.error = 'Erreur lors de la mise a jour du banner.';
      }
    });
  }

  removeCover(): void {
    this.error = '';

    this.authService.deleteProfileCover().subscribe({
      next: (res) => {
        this.applyUser(res.user);
        this.success = 'Banner supprime !';
        setTimeout(() => this.success = '', 3000);
      },
      error: () => {
        this.error = 'Erreur lors de la suppression du banner.';
      }
    });
  }

  getInitials(): string {
    if (!this.user?.name) return '??';
    return this.user.name.split(' ').map((n) => n[0]).join('').toUpperCase().substring(0, 2);
  }

  logout(): void {
    const role = this.authService.getRole();
    const loginRoute = this.authService.getLoginRoute(role);
    this.authService.clearSession();
    void this.router.navigate([loginRoute]);
  }

  public toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  public openMobileSidebar(): void {
    this.mobileSidebarOpen = true;
  }

  public closeMobileSidebar(): void {
    this.mobileSidebarOpen = false;
  }

  public toggleAvatarMenu(): void {
    this.avatarMenuOpen = !this.avatarMenuOpen;
  }

  public addTag(field: 'avantages' | 'domaines' | 'technologies', input: HTMLInputElement): void {
    const val = input.value.trim();
    if (val && !this.form[field].includes(val)) {
      this.form[field].push(val);
      input.value = '';
    }
  }

  public removeTag(field: 'avantages' | 'domaines' | 'technologies', tag: string): void {
    this.form[field] = this.form[field].filter((t: string) => t !== tag);
  }
}
