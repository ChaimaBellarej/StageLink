import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EtudiantEntrepriseVitrine } from './etudiant-entreprise-vitrine';

describe('EtudiantEntrepriseVitrine', () => {
  let component: EtudiantEntrepriseVitrine;
  let fixture: ComponentFixture<EtudiantEntrepriseVitrine>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EtudiantEntrepriseVitrine]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EtudiantEntrepriseVitrine);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
