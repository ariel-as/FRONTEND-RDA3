import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AvisoServidorService } from '../../../core/services/aviso-servidor.service';

/** "Conectando con el servidor…" mientras Render despierta (H1). La región existe siempre para que se anuncie. */
@Component({
  selector: 'app-aviso-servidor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .aviso { position: fixed; left: 50%; bottom: 1rem; transform: translateX(-50%); z-index: 1090; max-width: calc(100vw - 2rem); }
  `,
  template: `
    <div role="status" aria-live="polite">
      @if (aviso.visible()) {
        <p class="aviso alert alert-info d-flex align-items-center gap-2 mb-0">
          <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          {{ aviso.texto }}
        </p>
      }
    </div>
  `,
})
export class AvisoServidor {
  protected readonly aviso = inject(AvisoServidorService);
}
