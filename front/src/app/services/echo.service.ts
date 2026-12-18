import { Injectable, inject } from '@angular/core';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { AuthService } from './auth';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class EchoService {
  private authService = inject(AuthService);
  private echo: Echo<any> | null = null;
  private currentToken: string | null = null;

  constructor() {
    (window as any).Pusher = Pusher;
  }

  getEcho(): Echo<any> {
    const token = this.authService.getToken();

    if (this.echo && this.currentToken === token) {
      return this.echo;
    }

    if (this.echo) {
      this.echo.disconnect();
      this.echo = null;
    }

    this.echo = new Echo({
      broadcaster: 'reverb',
      key: 'stagelink_key',
      wsHost: '127.0.0.1',
      wsPort: 8080,
      wssPort: 8080,
      forceTLS: false,
      enabledTransports: ['ws', 'wss'],
      authEndpoint: '/broadcasting/auth',
      auth: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    });
    this.currentToken = token;

    return this.echo;
  }

  /**
   * Listen to a private channel and return an Observable of events.
   * Automatically leaves the channel when the observable is unsubscribed.
   */
  listenToPrivateChannel(channelName: string, eventName: string): Observable<any> {
    return new Observable(observer => {
      const echo = this.getEcho();
      const channel = echo.private(channelName);
      
      console.log(`[Echo] Subscribing to private-${channelName} for event ${eventName}`);
      
      channel.listen(eventName, (data: any) => {
        observer.next(data);
      });

      return () => {
        console.log(`[Echo] Leaving private-${channelName}`);
        echo.leave(channelName);
      };
    });
  }

  disconnect(): void {
    if (this.echo) {
      this.echo.disconnect();
      this.echo = null;
    }

    this.currentToken = null;
  }
}
