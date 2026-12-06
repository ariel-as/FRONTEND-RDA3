import { Injectable, signal } from '@angular/core';

/** Aviso "Conectando con el servidor…" mientras Render despierta (servidor.view.js). */
@Injectable({ providedIn: 'root' })
export class AvisoServidorService {
  readonly visible = signal(false);
  readonly texto = 'Conectando con el servidor, puede tardar un momento.';

  despertando(): void { this.visible.set(true); }
  listo(): void { this.visible.set(false); }
}
