import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { CUENTA_TRANSFERENCIA } from '../../../core/config';

/** Datos de la cuenta para transferir (cuenta-transferencia.view.js) con botón "Copiar". */
@Component({
  selector: 'app-cuenta-transferencia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border rounded p-3 bg-body-tertiary">
      @if (cuenta.numero) {
        <p class="fw-semibold mb-1">Transfiere a esta cuenta:</p>
        <p class="mb-1">{{ cuenta.banco }} · {{ cuenta.tipo }} N.º <span>{{ cuenta.numero }}</span></p>
        <p class="mb-1">Titular: {{ cuenta.titular }} · Identificación {{ cuenta.ruc }}</p>
        <p class="small text-body-secondary mb-2">Cuenta de prueba (datos ficticios para el proyecto)</p>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="copiar()">
          <i class="bi" [class]="copiado() ? 'bi-check2' : 'bi-clipboard'" aria-hidden="true"></i>
          {{ copiado() ? 'Copiado' : 'Copiar número de cuenta' }}
        </button>
        <span class="visually-hidden" role="status" aria-live="polite">{{ estado() }}</span>
      } @else {
        <p class="mb-0">Pide en recepción o por el teléfono del gimnasio los datos de la cuenta para transferir.</p>
      }
    </div>
  `,
})
export class CuentaTransferencia {
  protected readonly cuenta = CUENTA_TRANSFERENCIA;
  protected readonly copiado = signal(false);
  protected readonly estado = signal('');

  protected async copiar(): Promise<void> {
    let ok = false;
    try {
      await navigator.clipboard.writeText(this.cuenta.numero);
      ok = true;
    } catch (error) {
      console.warn('No se pudo copiar al portapapeles:', error);
    }
    this.copiado.set(ok);
    this.estado.set(ok ? 'Copiado' : `No se pudo copiar. Número: ${this.cuenta.numero}`);
    if (ok) setTimeout(() => this.copiado.set(false), 2500);
  }
}
