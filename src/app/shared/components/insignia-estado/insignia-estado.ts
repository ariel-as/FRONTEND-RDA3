import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ExtrasEstado, TipoEstado, resolverEstado } from '../../estados';

/** Código → texto, color e ícono. Nunca solo color: siempre lleva ícono y texto (WCAG 1.4.1). */
@Component({
  selector: 'app-insignia-estado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .insignia { display: inline-flex; align-items: center; gap: .35rem; padding: .2rem .55rem; border: 1px solid currentcolor; border-radius: 1rem; font-size: .8125rem; font-weight: 600; background: var(--color-superficie); white-space: nowrap; }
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
  readonly tipo = input.required<TipoEstado>();
  readonly codigo = input<string | null | undefined>('');
  /** Datos extra: `cantidadDisponible` para el lote C, o `texto` del servidor. */
  readonly extras = input<ExtrasEstado>({});
  protected readonly estado = computed(() => resolverEstado(this.tipo(), this.codigo(), this.extras()));
}
