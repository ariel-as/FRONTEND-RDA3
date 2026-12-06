import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export type TipoBoton = 'primario' | 'secundario' | 'peligro';

/** Botón con estados: normal, cargando (spinner, deshabilitado) y deshabilitado. Evita el doble envío. */
@Component({
  selector: 'app-boton-accion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [attr.type]="type()"
      class="btn"
      [class]="clase()"
      [disabled]="cargando() || deshabilitado()"
      [attr.aria-busy]="cargando() ? 'true' : null"
      [attr.aria-label]="etiqueta() || null"
      [attr.title]="deshabilitado() && motivo() ? motivo() : null"
      (click)="pulsar()"
    >
      @if (cargando()) {
        <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
        {{ textoCargando() }}
      } @else {
        @if (icono()) {
          <i class="bi me-2" [class]="'bi-' + icono()" aria-hidden="true"></i>
        }
        <ng-content />
      }
    </button>
  `,
})
export class BotonAccion {
  readonly tipo = input<TipoBoton>('primario');
  readonly type = input<'button' | 'submit'>('button');
  readonly cargando = input(false);
  readonly deshabilitado = input(false);
  /** Por qué está deshabilitado (se muestra como ayuda). */
  readonly motivo = input('');
  readonly textoCargando = input('Procesando…');
  readonly icono = input('');
  /** Etiqueta accesible cuando el texto visible no basta (por ejemplo, "Anular la venta 12"). */
  readonly etiqueta = input('');
  readonly pulsado = output<void>();

  protected readonly clase = computed(
    () => ({ primario: 'btn-primary', secundario: 'btn-outline-secondary', peligro: 'btn-outline-danger' })[this.tipo()],
  );

  protected pulsar(): void {
    if (!this.cargando() && !this.deshabilitado()) this.pulsado.emit();
  }
}
