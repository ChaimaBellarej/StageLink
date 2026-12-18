import {
  AfterViewInit,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './home.html',
  styleUrls: ['./home.css'],
})
export class Home implements OnInit, AfterViewInit, OnDestroy {
  letters = 'TAGELINK'.split('');

  navScrolled = false;
  mobileOpen = false;

  private readonly LETTERS = 'TAGELINK'.split('');
  private readonly S_REVEAL_AT = 60;
  private readonly LETTER_START = 420;
  private readonly LETTER_STEP = 125;
  private readonly PROG_TOTAL = 1850;
  private readonly SETTLE_EXTRA = 90;
  private readonly EXIT_AT = 2300;

  private t0 = 0;
  private rafId: number | null = null;
  private exitTimer: ReturnType<typeof setTimeout> | null = null;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;
  private letterTimers: Array<ReturnType<typeof setTimeout>> = [];

  private revealObserver: IntersectionObserver | null = null;
  private counterObserver: IntersectionObserver | null = null;

  private originalBodyOverflow = '';
  private originalBodyBackground = '';
  private originalBodyWidth = '';
  private originalBodyHeight = '';
  private originalHtmlOverflow = '';
  private originalHtmlBackground = '';
  private originalHtmlWidth = '';
  private originalHtmlHeight = '';

  ngOnInit(): void {
    this.originalBodyOverflow = document.body.style.overflow;
    this.originalBodyBackground = document.body.style.background;
    this.originalBodyWidth = document.body.style.width;
    this.originalBodyHeight = document.body.style.height;
    this.originalHtmlOverflow = document.documentElement.style.overflow;
    this.originalHtmlBackground = document.documentElement.style.background;
    this.originalHtmlWidth = document.documentElement.style.width;
    this.originalHtmlHeight = document.documentElement.style.height;

    document.documentElement.style.width = '100%';
    document.documentElement.style.height = '100%';
    document.documentElement.style.background = '#111';
    document.documentElement.style.overflow = 'hidden';

    document.body.style.width = '100%';
    document.body.style.height = '100%';
    document.body.style.background = '#111';
    document.body.style.overflow = 'hidden';
  }

  ngAfterViewInit(): void {
    this.runLoader();
    this.initReveal();
    this.initCounters();
  }

  ngOnDestroy(): void {
    this.clearAllTimers();
    this.revealObserver?.disconnect();
    this.counterObserver?.disconnect();
    this.restorePageStyles();
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.navScrolled = window.scrollY > 50;
  }

  toggleMenu(): void {
    this.mobileOpen = !this.mobileOpen;
  }

  closeMenu(): void {
    this.mobileOpen = false;
  }

  private runLoader(): void {
    const loader = document.getElementById('loader');
    const lockup = document.getElementById('lockup');
    const wordmark = document.getElementById('wordmark');
    const progFill = document.getElementById('progFill') as HTMLElement | null;
    const site = document.getElementById('site');
    const sImg = document.getElementById('sImg');
    const sShim = document.getElementById('sShim');

    if (!loader || !lockup || !wordmark || !progFill || !site || !sImg || !sShim) {
      this.restorePageStyles();
      return;
    }

    loader.style.display = '';
    loader.classList.remove('exit');
    void loader.offsetWidth;

    site.classList.remove('show');

    sImg.classList.remove('reveal');
    sShim.classList.remove('go');
    void (sImg as HTMLElement).offsetWidth;

    this.LETTERS.forEach((_, i) => {
      document.getElementById('ch' + i)?.classList.remove('reveal');
      document.getElementById('ls' + i)?.classList.remove('go');
    });

    lockup.classList.remove('settle');
    lockup.classList.add('show');
    progFill.style.width = '0%';

    this.t0 = performance.now();
    const rafProg = (t: number) => {
      const pct = Math.min(((t - this.t0) / this.PROG_TOTAL) * 100, 100);
      progFill.style.width = pct + '%';

      if (pct < 100) {
        this.rafId = requestAnimationFrame(rafProg);
      }
    };
    this.rafId = requestAnimationFrame(rafProg);

    setTimeout(() => {
      sImg.classList.add('reveal');
      sShim.classList.add('go');
    }, this.S_REVEAL_AT);

    this.LETTERS.forEach((_, i) => {
      const tid = setTimeout(() => {
        document.getElementById('ch' + i)?.classList.add('reveal');
        document.getElementById('ls' + i)?.classList.add('go');
      }, this.LETTER_START + i * this.LETTER_STEP);

      this.letterTimers.push(tid);
    });

    this.settleTimer = setTimeout(() => {
      lockup.classList.add('settle');
    }, this.LETTER_START + this.LETTERS.length * this.LETTER_STEP + this.SETTLE_EXTRA);

    this.exitTimer = setTimeout(() => {
      loader.classList.add('exit');
      site.classList.add('show');

      setTimeout(() => {
        loader.style.display = 'none';
        this.restorePageStyles();
      }, 780);
    }, this.EXIT_AT);
  }

  private clearAllTimers(): void {
    if (this.exitTimer) {
      clearTimeout(this.exitTimer);
    }

    if (this.settleTimer) {
      clearTimeout(this.settleTimer);
    }

    this.letterTimers.forEach((timer) => clearTimeout(timer));
    this.letterTimers = [];

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
  }

  private restorePageStyles(): void {
    document.body.style.overflow = this.originalBodyOverflow;
    document.body.style.background = this.originalBodyBackground;
    document.body.style.width = this.originalBodyWidth;
    document.body.style.height = this.originalBodyHeight;

    document.documentElement.style.overflow = this.originalHtmlOverflow;
    document.documentElement.style.background = this.originalHtmlBackground;
    document.documentElement.style.width = this.originalHtmlWidth;
    document.documentElement.style.height = this.originalHtmlHeight;
  }

  private initReveal(): void {
    this.revealObserver = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            this.revealObserver?.unobserve(entry.target);
          }
        }),
      { threshold: 0.15 },
    );

    document.querySelectorAll('.reveal').forEach((element) => {
      this.revealObserver?.observe(element);
    });
  }

  private initCounters(): void {
    this.counterObserver = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            this.animateCounter(entry.target as HTMLElement);
            this.counterObserver?.unobserve(entry.target);
          }
        }),
      { threshold: 0.5 },
    );

    document.querySelectorAll('[data-count]').forEach((element) => {
      this.counterObserver?.observe(element);
    });
  }

  private animateCounter(element: HTMLElement): void {
    const target = parseInt(element.getAttribute('data-count') || '0', 10);
    const duration = 2000;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      element.textContent = Math.floor((1 - Math.pow(1 - progress, 3)) * target).toString();

      if (progress < 1) {
        requestAnimationFrame(tick);
      }
    };

    requestAnimationFrame(tick);
  }
}
