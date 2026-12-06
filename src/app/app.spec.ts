import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { proveedoresHttp } from './core/testing/ayudas';
import { App } from './app';

describe('App', () => {
  it('se crea con el contenedor de rutas, los mensajes y el aviso del servidor', () => {
    TestBed.configureTestingModule({ providers: [...proveedoresHttp(), provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance).toBeTruthy();
    expect(el.querySelector('app-aviso-servidor')).not.toBeNull();
    expect(el.querySelector('app-mensaje')).not.toBeNull();
  });
});
