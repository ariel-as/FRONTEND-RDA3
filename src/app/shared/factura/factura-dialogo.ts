import { CurrencyPipe, DatePipe, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, effect, inject, viewChild } from '@angular/core';
import { codigoFactura } from '../estados';
import { InsigniaEstado } from '../components/insignia-estado/insignia-estado';
import { FacturaDialogoService } from './factura-dialogo.service';
import { clienteFactura, ivaFactura, lineasFactura, numeroFactura, numeroSri, origenFactura, subtotalFactura } from './factura.logic';

/**
 * Detalle de la factura generada (factura.controller.js, `mostrarFactura`): número, clave de acceso, cliente,
 * líneas, subtotal, IVA y total, con «Imprimir». Se coloca una sola vez en `app.ts`.
 */
@Component({
  selector: 'app-factura-dialogo',
  imports: [CurrencyPipe, DatePipe, InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styles: `
    dialog.factura-dialogo { border: 1px solid var(--color-borde); border-radius: .5rem; background: var(--color-superficie); color: var(--color-texto); max-width: min(46rem, calc(100vw - 2rem)); width: 100%; padding: 1.5rem; max-height: calc(100dvh - 2rem); overflow-y: auto; }
    dialog.factura-dialogo::backdrop { background: rgb(0 0 0 / 0.6); }
    .factura-dialogo .clave { word-break: break-all; }
    @media print {
      body.imprimiendo-factura app-root > *:not(app-factura-dialogo) { display: none !important; }
      body.imprimiendo-factura dialog.factura-dialogo { position: static; max-width: none; max-height: none; border: 0; padding: 0; color: #000; background: #fff; overflow: visible; }
      body.imprimiendo-factura .factura-acciones { display: none !important; }
    }
  `,
  template: `
    @if (servicio.vista(); as v) {
      @let f = v.factura;
      @let g = v.gimnasio;
      @let lineas = lineasDe(f);
      <dialog #dialogo class="factura-dialogo" role="dialog" aria-modal="true" aria-labelledby="fac-titulo" (cancel)="$event.preventDefault(); servicio.cerrar()">
        <h2 id="fac-titulo" class="h5">Factura {{ numero(f) }}</h2>
        @if (servicio.errorVista(); as e) {
          <p role="alert" class="alert alert-danger">{{ e }}</p>
        } @else {
          <article>
            <header class="border-bottom pb-2 mb-2">
              <p class="fw-bold mb-0">{{ g['nombre'] || 'Planeta Fitness' }}</p>
              <p class="small mb-0">RUC {{ g['ruc'] || g['id'] }}@if (g['direccion']) { · {{ g['direccion'] }} }</p>
            </header>
            <p class="mb-1">
              <strong>Factura N.º {{ numero(f) }}</strong> · <app-insignia-estado tipo="factura" [codigo]="codigo(f)" [extras]="{ texto: texto(f, 'estadoNombre') }" />
              @if (texto(f, 'fecha')) { · {{ texto(f, 'fecha') | date: 'dd/MM/yyyy' }} }
            </p>
            @if (sri(f)) {
              <p class="small mb-1">Número del SRI: {{ sri(f) }}</p>
            }
            @if (f['claveAcceso']) {
              <p class="small mb-1 clave">Clave de acceso: {{ f['claveAcceso'] }}</p>
            }
            @if (f['fechaAutorizacion']) {
              <p class="small mb-1">Fecha de autorización: {{ f['fechaAutorizacion'] }}</p>
            }
            <p class="small mb-2">Ambiente de pruebas (simulado)</p>
            <p class="mb-1">Cliente: {{ cliente(f) }}</p>
            @if (origen(f)) {
              <p class="small mb-2">Origen: {{ origen(f) }}</p>
            }
            <div class="table-responsive">
              <table class="table table-sm">
                <caption class="visually-hidden">Detalle facturado</caption>
                <thead>
                  <tr><th scope="col">Descripción</th><th scope="col" class="text-end">Cantidad</th><th scope="col" class="text-end">Precio unitario</th><th scope="col" class="text-end">Descuento</th><th scope="col" class="text-end">Subtotal</th></tr>
                </thead>
                <tbody>
                  @for (l of lineas; track $index) {
                    <tr><td>{{ l.descripcion }}</td><td class="text-end">{{ l.cantidad }}</td><td class="text-end">{{ l.precioUnitario | currency: 'USD' }}</td><td class="text-end">{{ l.descuento | currency: 'USD' }}</td><td class="text-end">{{ l.subtotal | currency: 'USD' }}</td></tr>
                  } @empty {
                    <tr><td colspan="5">Sin detalle.</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <table class="table table-sm w-auto ms-auto">
              <caption class="visually-hidden">Totales</caption>
              <tbody>
                <tr><th scope="row">Subtotal</th><td class="text-end">{{ subtotal(f, lineas) | currency: 'USD' }}</td></tr>
                <tr><th scope="row">IVA{{ f['porcentajeIva'] !== null && f['porcentajeIva'] !== undefined ? ' ' + f['porcentajeIva'] + ' %' : '' }}</th><td class="text-end">{{ iva(f) | currency: 'USD' }}</td></tr>
                <tr><th scope="row">Total</th><td class="text-end fw-bold">{{ total(f) | currency: 'USD' }}</td></tr>
              </tbody>
            </table>
          </article>
        }
        <div class="d-flex flex-wrap justify-content-end gap-2 mt-3 factura-acciones">
          @if (!servicio.errorVista()) {
            <button type="button" class="btn btn-outline-secondary" (click)="imprimir()"><i class="bi bi-printer" aria-hidden="true"></i> Imprimir</button>
          }
          <button type="button" class="btn btn-primary" (click)="servicio.cerrar()">Cerrar</button>
        </div>
      </dialog>
    }
  `,
})
export class FacturaDialogo {
  protected readonly servicio = inject(FacturaDialogoService);
  private readonly doc = inject(DOCUMENT);
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');
  private previo: Element | null = null;

  constructor() {
    effect((onCleanup) => {
      const el = this.dialogo()?.nativeElement;
      if (!el) return;
      this.previo = this.doc.activeElement;
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
      onCleanup(() => {
        if (this.previo instanceof HTMLElement) this.previo.focus();
        this.previo = null;
      });
    });
  }

  protected lineasDe = lineasFactura;
  protected numero = numeroFactura;
  protected sri = numeroSri;
  protected cliente = clienteFactura;
  protected origen = origenFactura;
  protected subtotal = subtotalFactura;
  protected iva = ivaFactura;
  protected total = (f: Record<string, unknown>): number => Number(f['total'] ?? 0) || 0;
  protected codigo = (f: Record<string, unknown>): string => codigoFactura(f as never);
  protected texto = (f: Record<string, unknown>, clave: string): string => String(f[clave] ?? '');

  /** Imprime solo la factura: el resto de la página se oculta con la clase `imprimiendo-factura` (solo en impresión). */
  protected imprimir(): void {
    const cuerpo = this.doc.body;
    cuerpo.classList.add('imprimiendo-factura');
    const quitar = (): void => cuerpo.classList.remove('imprimiendo-factura');
    this.doc.defaultView?.addEventListener('afterprint', quitar, { once: true });
    this.doc.defaultView?.print();
  }
}
