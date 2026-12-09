import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Tarjeta de sección de un formulario: ícono (o número de paso en círculo amarillo), título y ayuda corta a la derecha.
 * El contenido se proyecta en el cuerpo; las acciones de la sección, en `[acciones]`.
 */
@Component({
  selector: 'app-tarjeta-seccion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pf-form-tarjeta d-block' },
  template: `
    <header class="pf-tarjeta-enc">
      @if (paso()) {
        <span class="pf-form-paso" aria-hidden="true">{{ paso() }}</span>
      } @else if (icono()) {
        <i class="bi pf-tarjeta-icono" [class]="'bi-' + icono()" aria-hidden="true"></i>
      }
      <h3 class="pf-tarjeta-titulo" [id]="idTitulo()">
        @if (paso()) {
          <span class="visually-hidden">Paso {{ paso() }}: </span>
        }
        {{ titulo() }}
      </h3>
      @if (ayuda()) {
        <span class="pf-tarjeta-ayuda">{{ ayuda() }}</span>
      }
      <ng-content select="[encabezado]" />
    </header>
    <div class="pf-tarjeta-cuerpo"><ng-content /></div>
  `,
})
export class TarjetaSeccion {
  readonly titulo = input.required<string>();
  readonly icono = input('');
  /** Número del paso (flujos de varios pasos): reemplaza al ícono. */
  readonly paso = input<number | null>(null);
  readonly ayuda = input('');
  readonly idTitulo = input('');
}
