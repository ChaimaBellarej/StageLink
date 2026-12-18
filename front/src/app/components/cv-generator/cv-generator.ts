import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-cv-generator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cv-generator.html',
  styleUrls: ['./cv-generator.css']
})
export class CvGeneratorComponent implements OnChanges, OnInit, OnDestroy {
  @Input() profileForm: any = {};
  @Input() profilePhotoUrl: string | null = null;
  @Input() experiences: any[] = [];
  @Input() formations: any[] = [];
  @Input() certifications: any[] = [];
  @Input() langues: any[] = [];
  @Input() projects: any[] = [];
  @Input() skills: any[] = [];

  @Output() close = new EventEmitter<void>();

  private changeDetector = inject(ChangeDetectorRef);
  private hostElement = inject(ElementRef<HTMLElement>);

  primaryColor = '#d97706';
  showPhoto = true;
  downloading = false;
  displayPhotoUrl: string | null = null;

  cvData: any = {
    personal_info: {},
    summary: '',
    experiences: [],
    education: [],
    skills: [],
    languages: [],
    projects: [],
    certifications: []
  };

  isGenerating = true;
  loadingMessage = 'Initialisation...';
  selectedTemplate = 'moderne';

  private generationTimer: number | null = null;
  private photoObjectUrl: string | null = null;

  templates = [
    { id: 'moderne', name: 'Moderne', icon: 'fa-wand-magic-sparkles', desc: 'Design colore, parfait pour se demarquer.' },
    { id: 'classique', name: 'Classique', icon: 'fa-user-tie', desc: 'Sobre et tres formel, ATS-friendly.' },
    { id: 'minimaliste', name: 'Minimaliste', icon: 'fa-feather', desc: 'Epure, beaucoup d espaces blancs.' },
    { id: 'tech', name: 'Tech Dev', icon: 'fa-code', desc: 'Typographie monospace, style terminal.' },
  ];

  colors = [
    { name: 'Amber StageLink', value: '#d97706' },
    { name: 'Violet Premium', value: '#8b5cf6' },
    { name: 'Rose Nuit', value: '#ec4899' },
    { name: 'Bleu Ciel', value: '#3b82f6' },
    { name: 'Emeraude', value: '#10b981' },
    { name: 'Ardoise', value: '#475569' },
  ];

  ngOnInit(): void {
    void this.preparePhotoUrl();
    this.buildCvData();
    this.simulateGeneration();
  }

  ngOnChanges(_changes: SimpleChanges): void {
    void this.preparePhotoUrl();
    this.buildCvData();
  }

  ngOnDestroy(): void {
    this.clearGenerationTimer();
    this.revokePhotoObjectUrl();
  }

  buildCvData(): void {
    const form = this.profileForm || {};

    this.cvData = {
      personal_info: {
        name: form.name || 'Nom Prenom',
        email: form.email || '',
        phone: form.phone || '',
        city: form.city || '',
        title: form.field_of_study || 'Etudiant(e)',
        linkedin: form.linkedin_url || '',
        github: form.github_url || '',
        portfolio: form.portfolio_url || '',
        photo_url: this.displayPhotoUrl || this.profilePhotoUrl || null,
      },
      summary: form.bio || `Etudiant(e) en ${form.field_of_study || 'informatique'}, passionne(e) par l innovation et les nouveaux defis professionnels.`,
      experiences: (this.experiences || []).map((experience) => ({
        title: experience.titre || '',
        company: experience.entreprise || '',
        location: experience.lieu || '',
        start_date: this.fmt(experience.date_debut),
        end_date: experience.actuel ? "Aujourd'hui" : this.fmt(experience.date_fin),
        description: experience.description || '',
      })),
      education: (this.formations || []).map((formation) => ({
        degree: formation.diplome || '',
        school: formation.etablissement || '',
        start_date: this.fmtY(formation.date_debut),
        end_date: formation.actuel ? 'En cours' : this.fmtY(formation.date_fin),
        description: formation.description || '',
      })),
      skills: (this.skills || []).map((skill) => ({ name: skill.nom || '', level: skill.niveau || 0 })),
      languages: (this.langues || []).map((langue) => ({ name: langue.langue || '', level: langue.niveau || '' })),
      projects: (this.projects || []).map((project) => ({
        title: project.titre || '',
        description: project.description || '',
        link: project.lien || '',
        technologies: project.technologies || [],
      })),
      certifications: (this.certifications || []).map((certification) => ({
        name: certification.nom || '',
        issuer: certification.organisation || '',
        date: this.fmt(certification.date_obtention),
      })),
    };
  }

  fmt(dateValue: string): string {
    if (!dateValue) return '';

    const date = new Date(dateValue);
    return isNaN(date.getTime()) ? dateValue : date.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
  }

  fmtY(dateValue: string): string {
    if (!dateValue) return '';

    const date = new Date(dateValue);
    return isNaN(date.getTime()) ? dateValue : String(date.getFullYear());
  }

  simulateGeneration(): void {
    this.clearGenerationTimer();
    this.isGenerating = true;
    this.loadingMessage = 'Generation de votre CV IA...';
    this.changeDetector.detectChanges();

    this.generationTimer = window.setTimeout(() => {
      this.isGenerating = false;
      this.generationTimer = null;
      this.changeDetector.detectChanges();
    }, 600);
  }

  regenerateCv(): void {
    this.buildCvData();
    this.simulateGeneration();
  }

  changeTemplate(templateId: string): void {
    this.selectedTemplate = templateId;
    this.changeDetector.detectChanges();
  }

  async downloadPDF(): Promise<void> {
    if (this.downloading || this.isGenerating) return;

    const host = this.hostElement.nativeElement;
    const previewPaper = host.querySelector('#cv-preview-paper') as HTMLElement | null;
    const previewScroll = host.querySelector('.cv-preview-scroll') as HTMLElement | null;

    if (!previewPaper) {
      alert("Impossible de preparer l'apercu du CV pour l'export.");
      return;
    }

    this.downloading = true;
    this.changeDetector.detectChanges();

    const previousScrollTop = previewScroll?.scrollTop ?? 0;
    let restoreImages: (() => void) | null = null;

    try {
      const [{ default: html2canvas }, jspdfModule] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      const { jsPDF } = jspdfModule;

      if (previewScroll) {
        previewScroll.scrollTop = 0;
      }

      previewPaper.classList.add('pdf-export-active');
      await this.nextFrame();

      restoreImages = await this.replaceImagesWithDataUrls(previewPaper);
      await this.waitForDocumentFonts();
      await this.waitForImages(previewPaper);

      const canvas = await html2canvas(previewPaper, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: previewPaper.scrollWidth,
        height: previewPaper.scrollHeight,
        windowWidth: previewPaper.scrollWidth,
        windowHeight: previewPaper.scrollHeight,
        scrollX: 0,
        scrollY: 0,
      });

      const imageData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const name = this.cvData?.personal_info?.name || 'Etudiant';
      const filename = `CV_${name.replace(/\s+/g, '_')}.pdf`;

      // 1. Inject Raw Text Layer for ATS parsing (hidden behind the image)
      pdf.setFontSize(8);
      pdf.setTextColor(0, 0, 0);
      
      const rawTextArray = [
        this.cvData.personal_info?.name || '',
        this.cvData.personal_info?.title || '',
        this.cvData.personal_info?.email || '',
        this.cvData.personal_info?.phone || '',
        this.cvData.summary || '',
        "EXPERIENCE",
        ...(this.cvData.experiences || []).map((e: any) => `${e.title || ''} ${e.company || ''} ${e.description || ''}`),
        "EDUCATION",
        ...(this.cvData.education || []).map((e: any) => `${e.degree || ''} ${e.school || ''} ${e.description || ''}`),
        "SKILLS",
        ...(this.cvData.skills || []).map((s: any) => s.name || ''),
        "LANGUAGES",
        ...(this.cvData.languages || []).map((l: any) => l.name || ''),
        "PROJECTS",
        ...(this.cvData.projects || []).map((p: any) => `${p.title || ''} ${p.description || ''}`)
      ];

      const rawText = rawTextArray.filter(t => t.trim().length > 0).join('\n\n');
      const splitText = pdf.splitTextToSize(rawText, 190);
      pdf.text(splitText, 10, 10);

      // 2. Add the Image over the text (preserving the exact CSS layout)
      pdf.addImage(imageData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      pdf.save(filename);
    } catch (error) {
      console.error('PDF export error:', error);
      alert('Erreur lors du telechargement du PDF. Veuillez reessayer.');
    } finally {
      restoreImages?.();
      previewPaper?.classList.remove('pdf-export-active');
      if (previewScroll) {
        previewScroll.scrollTop = previousScrollTop;
      }
      this.downloading = false;
      this.changeDetector.detectChanges();
    }
  }

  closeModal(): void {
    this.close.emit();
  }

  changeColor(color: string): void {
    this.primaryColor = color;
    this.changeDetector.detectChanges();
  }

  private clearGenerationTimer(): void {
    if (this.generationTimer !== null) {
      window.clearTimeout(this.generationTimer);
      this.generationTimer = null;
    }
  }

  private async waitForDocumentFonts(): Promise<void> {
    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts;
    if (!fonts?.ready) {
      return;
    }

    try {
      await fonts.ready;
    } catch {
      // Ignore font readiness failures and continue the export.
    }
  }

  private async waitForImages(root: HTMLElement): Promise<void> {
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('img'));

    await Promise.all(
      images.map((image) => {
        if (image.complete && image.naturalWidth > 0) {
          return Promise.resolve();
        }

        return new Promise<void>((resolve) => {
          image.addEventListener('load', () => resolve(), { once: true });
          image.addEventListener('error', () => resolve(), { once: true });
        });
      })
    );
  }

  private async replaceImagesWithDataUrls(root: HTMLElement): Promise<() => void> {
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('img'));
    const originalSources = images.map((image) => image.getAttribute('src') ?? image.currentSrc ?? image.src);

    await Promise.all(
      images.map(async (image, index) => {
        const sourceUrl = originalSources[index];
        if (!sourceUrl) {
          return;
        }

        const dataUrl = await this.toDataUrlFromImage(image, sourceUrl);
        if (!dataUrl) {
          return;
        }

        image.src = dataUrl;
        image.setAttribute('src', dataUrl);
      })
    );

    return () => {
      images.forEach((image, index) => {
        const sourceUrl = originalSources[index];
        if (!sourceUrl) {
          return;
        }

        image.src = sourceUrl;
        image.setAttribute('src', sourceUrl);
      });
    };
  }

  private async toDataUrlFromImage(sourceImage: HTMLImageElement | undefined, sourceUrl: string): Promise<string | null> {
    const fromCanvas = this.imageElementToDataUrl(sourceImage);
    if (fromCanvas) {
      return fromCanvas;
    }

    try {
      const response = await fetch(sourceUrl, { credentials: 'include' });
      if (!response.ok) {
        return null;
      }

      const blob = await response.blob();
      return await this.blobToDataUrl(blob);
    } catch {
      return null;
    }
  }

  private imageElementToDataUrl(image: HTMLImageElement | undefined): string | null {
    if (!image || !image.complete || image.naturalWidth === 0 || image.naturalHeight === 0) {
      return null;
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const context = canvas.getContext('2d');
      if (!context) {
        return null;
      }

      context.drawImage(image, 0, 0);
      return canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  private blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  private async preparePhotoUrl(): Promise<void> {
    const sourceUrl = this.profilePhotoUrl?.trim() || null;

    if (!sourceUrl) {
      this.revokePhotoObjectUrl();
      this.displayPhotoUrl = null;
      this.buildCvData();
      this.changeDetector.detectChanges();
      return;
    }

    try {
      const response = await fetch(sourceUrl, { credentials: 'include' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      this.revokePhotoObjectUrl();
      this.photoObjectUrl = objectUrl;
      this.displayPhotoUrl = objectUrl;
    } catch {
      this.revokePhotoObjectUrl();
      this.displayPhotoUrl = sourceUrl;
    }

    this.buildCvData();
    this.changeDetector.detectChanges();
  }

  private revokePhotoObjectUrl(): void {
    if (this.photoObjectUrl) {
      URL.revokeObjectURL(this.photoObjectUrl);
      this.photoObjectUrl = null;
    }
  }

  private nextFrame(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }
}
