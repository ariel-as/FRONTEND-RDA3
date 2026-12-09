import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Panel «Resumen» fijo (sticky) de Nueva venta y Nueva inscripción: subtotal, IVA, descuento, total grande y,
 * proyectada, la acción primaria. En <1024 px va debajo de los pasos.
 */
@Component({
  selector: 'app-panel-resumen',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pf-resumen d-block' },
  template: `
    <section aria-labelledby="pf-resumen-titulo">
      <h3 id="pf-resumen-titulo" class="pf-resumen-titulo"><i class="bi bi-receipt" aria-hidden="true"></i> Resumen</h3>
      <dl class="pf-resumen-lineas" aria-live="polite" [attr.aria-busy]="calculando()">
        @if (subtotal() !== null) {
          <div><dt>Subtotal</dt><dd>{{ subtotal() | currency: 'USD' }}</dd></div>
        }
        @if (iva() !== null) {
          <div><dt>IVA</dt><dd>{{ iva() | currency: 'USD' }}</dd></div>
        }
        @if (descuento() !== null) {
          <div><dt>Descuento</dt><dd>{{ descuento() | currency: 'USD' }}</dd></div>
        }
        <div class="pf-resumen-total">
          <dt>Total</dt>
          <dd>
            @if (calculando()) {
              <span class="fs-6 fw-normal">Calculando…</span>
            } @else if (total() === null) {
              —
            } @else {
              {{ total() | currency: 'USD' }}
            }
          </dd>
        </div>
      </dl>
      <ng-content select="[aviso]" />
      <div class="pf-resumen-accion"><ng-content /></div>
      <p class="pf-resumen-pago"><span class="pf-form-paso pf-form-paso-chico" aria-hidden="true">3</span> Forma de pago al cobrar</p>
    </section>
  `,
})
export class PanelResumen {
  readonly subtotal = input<number | null>(null);
  readonly iva = input<number | null>(null);
  readonly descuento = input<number | null>(null);
  readonly total = input<number | null>(null);
  readonly calculando = input(false);
}
