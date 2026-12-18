import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppToastStackComponent } from './components/app-toast-stack/app-toast-stack';
import { AlertAutoscrollService } from './services/alert-autoscroll';
import { RouteWarmupService } from './services/route-warmup';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AppToastStackComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private alertAutoscroll = inject(AlertAutoscrollService);
  private routeWarmup = inject(RouteWarmupService);

  ngOnInit(): void {
    this.alertAutoscroll.start();
    this.routeWarmup.warmCurrentUserRoutes();
  }
}
