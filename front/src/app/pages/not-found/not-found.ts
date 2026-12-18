import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="nf-container">
      <div class="nf-content">
        <h1 class="nf-title">404</h1>
        <h2 class="nf-subtitle">Oups ! Cette page s'est perdue dans le cloud.</h2>
        <p class="nf-text">
          La page que vous recherchez n'existe pas, a été supprimée ou a changé d'adresse.
        </p>
        <button class="nf-btn" routerLink="/">
          <i class="fa-solid fa-house"></i>
          Retour à l'accueil
        </button>
      </div>
      <div class="nf-grid"></div>
    </div>
  `,
  styles: [`
    .nf-container {
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0d1117;
      color: #fff;
      font-family: 'Inter', sans-serif;
      overflow: hidden;
      position: relative;
    }
    .nf-grid {
      position: absolute;
      inset: 0;
      background-image: 
        linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px);
      background-size: 50px 50px;
      z-index: 1;
      opacity: 0.5;
    }
    .nf-content {
      position: relative;
      z-index: 2;
      text-align: center;
      padding: 2rem;
      max-width: 600px;
    }
    .nf-title {
      font-size: 8rem;
      font-weight: 800;
      margin: 0;
      background: linear-gradient(135deg, #FF6B6B 0%, #853953 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      line-height: 1;
      filter: drop-shadow(0 0 40px rgba(255, 107, 107, 0.2));
    }
    .nf-subtitle {
      font-size: 1.5rem;
      font-weight: 600;
      margin: 1.5rem 0 1rem;
    }
    .nf-text {
      color: #8b949e;
      font-size: 1.1rem;
      margin-bottom: 2.5rem;
      line-height: 1.5;
    }
    .nf-btn {
      background: #853953;
      color: white;
      border: none;
      padding: 0.8rem 1.5rem;
      font-size: 1rem;
      font-weight: 600;
      border-radius: 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      transition: all 0.3s ease;
      text-decoration: none;
    }
    .nf-btn:hover {
      background: #FF6B6B;
      transform: translateY(-2px);
      box-shadow: 0 4px 15px rgba(255, 107, 107, 0.3);
    }
  `]
})
export class NotFoundComponent {}
