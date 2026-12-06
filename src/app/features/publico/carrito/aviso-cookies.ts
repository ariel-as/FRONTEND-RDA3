import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CLAVES, StorageService } from '../../../core/services/storage.service';

/** Aviso de cookies (comunes.controller.js): misma cookie `pf_aviso_cookies` y 180 días. */
@Component({
  selector: 'app-aviso-cookies',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `aside { position: fixed; left: 1rem; bottom: 1rem; z-index: 1070; max-width: 28rem; }`,
  template: `
    @if (visible()) {
      <aside class="card card-body shadow" aria-label="Aviso de cookies">
        <p class="mb-2">Este sitio utiliza cookies para mejorar tu experiencia.</p>
        <button type="button" class="btn btn-primary align-self-start" (click)="aceptar()">Entendido</button>
      </aside>
    }
  `,
})
export class AvisoCookies {
  private readonly storage = inject(StorageService);
  protected readonly visible = signal(this.storage.leerCookie(CLAVES.cookieAviso) !== '1');

  protected aceptar(): void {
    this.storage.escribirCookie(CLAVES.cookieAviso, '1', 180);
    this.visible.set(false);
  }
}
