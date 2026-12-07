import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EstadoVista, ExtrasEstado, TipoEstado, resolverEstado } from '../../estados';

/** Código → texto, color e ícono. Nunca solo color: siempre lleva ícono y texto (WCAG 1.4.1). */
@Component({
  selector: 'app-insignia-estado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .insignia { display: inline-flex; align-items: center; justify-content: center; gap: .3rem; min-width: 6.5rem; height: 1.6rem; padding: 0 .6rem; border: 1px solid currentcolor; border-radius: 999px; font-size: .75rem; font-weight: 600; line-height: 1; background: color-mix(in srgb, currentcolor 10%, var(--color-superficie)); white-space: nowrap; }
    .insignia .bi { font-size: .85rem; }
    .exito { color: var(--color-exito); }
    .error { color: var(--color-error); }
    .advertencia { color: var(--color-advertencia); }
    .info { color: var(--color-info); }
    .neutro { color: var(--color-texto-suave); }
  `,
  template: `
    <span class="insignia" [class]="estado().variante">
      <i class="bi" [class]="'bi-' + estado().icono" aria-hidden="true"></i>
      <span class="text-body">{{ estado().texto }}</span>
    </span>
  `,
})
export class InsigniaEstado {
  readonly tipo = input<TipoEstado>('catalogo');
  /** Estado ya resuelto (por ejemplo con `estadoDeTexto`): tiene prioridad sobre `tipo` y `codigo`. */
  readonly vista = input<EstadoVista | null>(null);
  readonly codigo = input<string | null | undefined>('');
  /** Datos extra: `cantidadDisponible` para el lote C, o `texto` del servidor. */
  readonly extras = input<ExtrasEstado>({});
  protected readonly estado = computed(() => this.vista() ?? resolverEstado(this.tipo(), this.codigo(), this.extras()));
}
