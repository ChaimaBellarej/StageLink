import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CvGenerator } from './cv-generator';

describe('CvGenerator', () => {
  let component: CvGenerator;
  let fixture: ComponentFixture<CvGenerator>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CvGenerator]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CvGenerator);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
