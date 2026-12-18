import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { AppToastService } from '../../services/app-toast';

@Component({
  selector: 'app-toast-stack',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './app-toast-stack.html',
  styleUrl: './app-toast-stack.css'
})
export class AppToastStackComponent {
  public toastService = inject(AppToastService);

  public dismiss(id: number): void {
    this.toastService.dismiss(id);
  }
}
