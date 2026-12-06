import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MensajesService, TipoMensaje } from '../../../core/services/mensajes.service';

const ICONOS: Record<TipoMensaje, string> = {
  exito: 'check-circle-fill',
  error: 'exclamation-octagon-fill',
  info: 'info-circle-fill',
  advertencia: 'exclamation-triangle-fill',
};
const CLASES: Record<TipoMensaje, string> = {
  exito: 'alert-success',
  error: 'alert-danger',
  info: 'alert-info',
  advertencia: 'alert-warning',
};

/**
 * Mensaje de resultado. Éxito, info y advertencia se anuncian con `aria-live`; el error con `role="alert"`.
 * Con `global` muestra la cola de MensajesService (se coloca una vez en cada layout).
 */
@Component({
  selector: 'app-mensaje',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .pf-mensajes { position: fixed; right: 1rem; bottom: 1rem; z-index: 1080; width: min(28rem, calc(100vw - 2rem)); display: grid; gap: .5rem; }
  `,
  template: `
    @if (global()) {
      <div class="pf-mensajes" aria-live="polite">
        @for (m of servicio.mensajes(); track m.id) {
          <div class="alert d-flex align-items-start gap-2 mb-0" [class]="clase(m.tipo)" [attr.role]="m.tipo === 'error' ? 'alert' : 'status'">
            <i class="bi flex-shrink-0" [class]="'bi-' + icono(m.tipo)" aria-hidden="true"></i>
            <span class="flex-grow-1">{{ m.texto }}</span>
            <button type="button" class="btn-close" aria-label="Cerrar mensaje" (click)="servicio.cerrar(m.id)"></button>
          </div>
        }
      </div>
    } @else {
      <div aria-live="polite">
        @if (texto()) {
          <div class="alert d-flex align-items-start gap-2" [class]="clase(tipo())" [attr.role]="tipo() === 'error' ? 'alert' : 'status'">
            <i class="bi flex-shrink-0" [class]="'bi-' + icono(tipo())" aria-hidden="true"></i>
            <span>{{ texto() }}</span>
          </div>
        }
      </div>
    }
  `,
})
export class Mensaje {
  protected readonly servicio = inject(MensajesService);
  readonly tipo = input<TipoMensaje>('info');
  readonly texto = input('');
  readonly global = input(false);
  protected readonly icono = (t: TipoMensaje): string => ICONOS[t];
  protected readonly clase = (t: TipoMensaje): string => CLASES[t];
}
