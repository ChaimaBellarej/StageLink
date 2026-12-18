import { Injectable, signal } from '@angular/core';

export type AppToastType = 'success' | 'error';

export interface AppToastItem {
  id: number;
  type: AppToastType;
  title: string;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class AppToastService {
  private nextId = 1;
  private timers = new Map<number, ReturnType<typeof setTimeout>>();

  public readonly toasts = signal<AppToastItem[]>([]);

  success(message: string, title = 'Confirmation', duration = 4200): number {
    return this.push('success', title, message, duration);
  }

  error(message: string, title = 'Erreur', duration = 5200): number {
    return this.push('error', title, message, duration);
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }

    this.toasts.update((items) => items.filter((item) => item.id !== id));
  }

  clear(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.toasts.set([]);
  }

  private push(type: AppToastType, title: string, message: string, duration: number): number {
    const id = this.nextId++;
    const toast: AppToastItem = {
      id,
      type,
      title,
      message,
    };

    this.toasts.update((items) => [...items.slice(-2), toast]);

    const timer = setTimeout(() => {
      this.dismiss(id);
    }, duration);

    this.timers.set(id, timer);
    return id;
  }
}
