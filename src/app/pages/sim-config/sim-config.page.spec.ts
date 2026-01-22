import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimConfigPage } from './sim-config.page';

describe('SimConfigPage', () => {
  let component: SimConfigPage;
  let fixture: ComponentFixture<SimConfigPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SimConfigPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
