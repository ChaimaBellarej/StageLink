import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, NgZone, PLATFORM_ID, inject } from '@angular/core';
import { AppToastService, AppToastType } from './app-toast';

@Injectable({
  providedIn: 'root'
})
export class AlertAutoscrollService {
  private document = inject(DOCUMENT);
  private platformId = inject(PLATFORM_ID);
  private zone = inject(NgZone);
  private toastService = inject(AppToastService);

  private observer: MutationObserver | null = null;
  private handledAlerts = new WeakSet<Element>();
  private recentMessages = new Map<string, number>();

  private readonly alertSelector = [
    '[role="alert"]',
    '.adm-alert--success',
    '.adm-alert--error',
    '.adm-state-error',
    '.adm-search-state--error',
    '.cp-state-success',
    '.cp-state-error',
    '.ps-status-success',
    '.ps-status-error',
    '.epr-alert-ok',
    '.epr-alert-err',
    '.eb-state-error',
    '.ec-state-success',
    '.ec-state-error',
    '.ep-state-success',
    '.ep-state-error',
    '.sg-state-error',
    '.ol-state-info',
    '.ol-state-error',
    '.od-state-error',
    '.od-flash-success',
    '.od-flash-error',
    '.feedback.error',
    '.feedback.info',
    '.rp-error',
    '.rp-success',
    '.lp-error',
    '.al-error',
    '.ds-inline-error'
  ].join(', ');

  start(): void {
    if (!isPlatformBrowser(this.platformId) || this.observer) {
      return;
    }

    this.document.body.classList.add('app-toast-mode');

    this.zone.runOutsideAngular(() => {
      this.observer = new MutationObserver((mutations) => {
        this.handleMutations(mutations);
      });

      this.observer.observe(this.document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });

      this.scanNode(this.document.body);
    });
  }

  private handleMutations(mutations: MutationRecord[]): void {
    const candidates: Element[] = [];

    for (const mutation of mutations) {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) {
          return;
        }

        const element = node as Element;
        if (element.matches(this.alertSelector)) {
          candidates.push(element);
        }

        element.querySelectorAll(this.alertSelector).forEach((match) => {
          candidates.push(match);
        });
      });

      if (mutation.type === 'characterData') {
        const parent = mutation.target.parentElement;
        if (parent?.matches(this.alertSelector)) {
          candidates.push(parent);
        }
      }
    }

    for (const candidate of candidates) {
      this.processAlert(candidate);
    }
  }

  private scanNode(root: ParentNode): void {
    root.querySelectorAll(this.alertSelector).forEach((element) => {
      this.processAlert(element);
    });
  }

  private processAlert(element: Element): void {
    if (this.handledAlerts.has(element)) {
      return;
    }

    const message = this.extractMessage(element);
    const type = this.resolveType(element);

    if (!message || !type || this.isDuplicate(type, message)) {
      return;
    }

    this.handledAlerts.add(element);
    this.hideAlert(element);

    this.zone.run(() => {
      if (type === 'success') {
        this.toastService.success(message);
        return;
      }

      this.toastService.error(message);
    });
  }

  private resolveType(element: Element): AppToastType | null {
    const className = element.className.toLowerCase();

    if (
      className.includes('success') ||
      className.includes('alert-ok') ||
      className.includes('feedback info') ||
      className.includes('state-info')
    ) {
      return 'success';
    }

    if (
      className.includes('error') ||
      className.includes('alert-err') ||
      className.includes('state-error')
    ) {
      return 'error';
    }

    if (element.matches('[role="alert"]')) {
      return 'error';
    }

    return null;
  }

  private extractMessage(element: Element): string {
    const rawText = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    return rawText;
  }

  private isDuplicate(type: AppToastType, message: string): boolean {
    const key = `${type}:${message}`;
    const now = Date.now();
    const lastSeen = this.recentMessages.get(key) ?? 0;

    this.recentMessages.forEach((value, mapKey) => {
      if (now - value > 1500) {
        this.recentMessages.delete(mapKey);
      }
    });

    if (now - lastSeen < 800) {
      return true;
    }

    this.recentMessages.set(key, now);
    return false;
  }

  private hideAlert(element: Element): void {
    const htmlElement = element as HTMLElement;
    htmlElement.setAttribute('data-toast-hidden', 'true');
    htmlElement.style.display = 'none';
  }
}
