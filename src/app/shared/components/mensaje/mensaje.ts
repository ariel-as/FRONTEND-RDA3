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
    /* Toasts arriba a la derecha, bajo la cabecera: éxito en verde y error en rojo, siempre con ícono y texto. */
    .pf-mensajes { position: fixed; right: 1rem; top: 5.5rem; z-index: 1080; width: min(26rem, calc(100vw - 2rem)); display: grid; gap: .5rem; }
    .pf-toast { border-left-width: 5px; box-shadow: 0 8px 24px rgb(0 0 0 / .18); animation: pf-toast-entra .18s ease-out; }
    .pf-toast.alert-success { border-left-color: var(--color-exito); }
    .pf-toast.alert-danger { border-left-color: var(--color-error); }
    .pf-toast.alert-info { border-left-color: var(--color-info); }
    .pf-toast.alert-warning { border-left-color: var(--color-advertencia); }
    .pf-toast .bi { font-size: 1.15rem; line-height: 1.3; }
    @keyframes pf-toast-entra { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .pf-toast { animation: none; } }
  `,
  template: `
    @if (global()) {
      <div class="pf-mensajes" aria-live="polite">
        @for (m of servicio.mensajes(); track m.id) {
          <div class="alert pf-toast d-flex align-items-start gap-2 mb-0" [class]="clase(m.tipo) + ' pf-toast'"
 [attr.role]="m.tipo === 'error' ? 'alert' : 'status'">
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
