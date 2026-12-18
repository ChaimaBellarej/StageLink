import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminModeration } from './admin-moderation';

describe('AdminModeration', () => {
  let component: AdminModeration;
  let fixture: ComponentFixture<AdminModeration>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminModeration]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AdminModeration);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
