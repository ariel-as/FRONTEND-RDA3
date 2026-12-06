import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { etiquetaIva, formatearPrecio, urlImagenValida } from '../../../core/models/presentacion';
import { CANTIDAD_MAXIMA, CarritoService, LineaCarrito, esPlan, maximoDe } from '../../../core/services/carrito.service';
import { MensajesService } from '../../../core/services/mensajes.service';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';

/** Panel lateral (offcanvas) del carrito: cantidades, quitar con confirmación, subtotal, IVA, total e "Ir a pagar". */
@Component({
  selector: 'app-panel-carrito',
  imports: [RouterLink, EstadoVacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .miniatura { width: 64px; height: 64px; object-fit: cover; }
    .cantidad button { min-width: 44px; min-height: 44px; }
    .offcanvas { z-index: 1050; }
  `,
  template: `
    @if (carrito.panelAbierto()) {
      <button type="button" class="offcanvas-backdrop fade show border-0" tabindex="-1" aria-label="Cerrar el carrito" (click)="carrito.cerrarPanel()"></button>
    }
    <aside
      #panel
      class="offcanvas offcanvas-end"
      [class.show]="carrito.panelAbierto()"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-panel-carrito"
      tabindex="-1"
      [attr.aria-hidden]="carrito.panelAbierto() ? null : 'true'"
      [attr.inert]="carrito.panelAbierto() ? null : ''"
      (keydown)="teclado($event)"
    >
      <div class="offcanvas-header">
        <h2 id="titulo-panel-carrito" class="offcanvas-title h5">Carrito <span class="text-body-secondary">({{ carrito.cantidad() }})</span></h2>
        <button #cerrar type="button" class="btn-close" aria-label="Cerrar el carrito" (click)="carrito.cerrarPanel()"></button>
      </div>
      <div class="offcanvas-body d-flex flex-column">
        <p class="alert alert-warning py-2" role="alert" [hidden]="!aviso()">{{ aviso() }}</p>
        @if (!carrito.lineas().length) {
          <app-estado-vacio titulo="Tu carrito está vacío" mensaje="Agrega productos o un plan: puedes hacerlo sin iniciar sesión." icono="cart">
            <a routerLink="/" fragment="tienda" class="btn btn-primary" (click)="carrito.cerrarPanel()">Ver productos</a>
          </app-estado-vacio>
        } @else {
          <ul class="list-unstyled flex-grow-1">
            @for (l of carrito.lineas(); track l.id) {
              <li class="d-flex gap-3 py-3 border-bottom" [attr.data-linea]="l.id">
                <img class="miniatura rounded" [src]="imagen(l)" alt="" width="64" height="64" />
                <div class="flex-grow-1">
                  <p class="fw-semibold mb-0">{{ l.nombre }}</p>
                  <p class="small text-body-secondary mb-2">{{ esPlan(l) ? 'Plan mensual' : 'Producto' }} {{ precio(l.precio) }} c/u · {{ iva(l) }}{{ stock(l) }}</p>
                  <div class="d-flex align-items-center justify-content-between gap-2">
                    @if (esPlan(l)) {
                      <output [attr.aria-label]="'Cantidad de ' + l.nombre">{{ l.cantidad }}</output>
                    } @else {
                      <span class="cantidad btn-group" role="group" [attr.aria-label]="'Cantidad de ' + l.nombre">
                        <button type="button" class="btn btn-outline-secondary" [attr.aria-label]="'Disminuir la cantidad de ' + l.nombre" (click)="restar(l)"><i class="bi bi-dash" aria-hidden="true"></i></button>
                        <output class="btn btn-outline-secondary disabled px-3 d-flex align-items-center" [attr.aria-label]="'Cantidad de ' + l.nombre + ', máximo ' + limite(l)">{{ l.cantidad }}</output>
                        <button type="button" class="btn btn-outline-secondary" [disabled]="l.cantidad >= limite(l)" [attr.aria-label]="'Aumentar la cantidad de ' + l.nombre + (l.cantidad >= limite(l) ? ', sin más unidades disponibles' : '')" (click)="sumar(l)"><i class="bi bi-plus" aria-hidden="true"></i></button>
                      </span>
                    }
                    <strong>{{ precio(l.precio * l.cantidad) }}</strong>
                  </div>
                  <button type="button" class="btn btn-link text-danger p-0 mt-1" [attr.aria-label]="'Eliminar del carrito: ' + l.nombre" (click)="quitar(l)"><i class="bi bi-trash" aria-hidden="true"></i> Eliminar del carrito</button>
                </div>
              </li>
            }
          </ul>
          <dl class="mb-2">
            <div class="d-flex justify-content-between"><dt class="fw-normal">Subtotal</dt><dd class="mb-0">{{ precio(carrito.subtotal()) }}</dd></div>
            <div class="d-flex justify-content-between"><dt class="fw-normal">IVA incluido</dt><dd class="mb-0">{{ precio(carrito.iva()) }}</dd></div>
            <div class="d-flex justify-content-between fs-5"><dt>Total estimado</dt><dd class="mb-0 fw-bold">{{ precio(carrito.total()) }}</dd></div>
          </dl>
          <p class="small text-body-secondary">Retiro en el gimnasio. El pedido se confirma en el checkout.</p>
          <button type="button" class="btn btn-primary w-100 mb-2" (click)="irAPagar()">Ir a pagar</button>
          <button type="button" class="btn btn-outline-secondary w-100 mb-2" (click)="carrito.cerrarPanel()">Continuar comprando</button>
          <button type="button" class="btn btn-outline-danger w-100" (click)="vaciar()"><i class="bi bi-trash" aria-hidden="true"></i> Vaciar carrito</button>
        }
      </div>
    </aside>
  `,
})
export class PanelCarrito {
  protected readonly carrito = inject(CarritoService);
  private readonly dialogo = inject(DialogoService);
  private readonly mensajes = inject(MensajesService);
  private readonly doc = inject(DOCUMENT);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly botonCerrar = viewChild.required<ElementRef<HTMLButtonElement>>('cerrar');
  private focoAnterior: HTMLElement | null = null;

  protected readonly aviso = signal('');
  protected readonly esPlan = esPlan;
  protected readonly precio = formatearPrecio;

  constructor() {
    effect(() => {
      if (this.carrito.panelAbierto()) {
        this.focoAnterior = this.doc.activeElement as HTMLElement | null;
        queueMicrotask(() => this.botonCerrar().nativeElement.focus());
      } else if (this.focoAnterior) {
        this.focoAnterior.focus();
        this.focoAnterior = null;
      }
    });
  }

  protected imagen(l: LineaCarrito): string {
    return urlImagenValida(l.imagenUrl) ?? (l.imagen || 'img/productos/generico.svg');
  }
  protected iva(l: LineaCarrito): string {
    return etiquetaIva(l.porcentajeIva);
  }
  protected limite(l: LineaCarrito): number {
    return Math.min(CANTIDAD_MAXIMA, maximoDe(l));
  }
  protected stock(l: LineaCarrito): string {
    return esPlan(l) || !Number.isFinite(Number(l.stock)) ? '' : ` · ${Number(l.stock) <= 0 ? 'Sin stock' : `Quedan ${Number(l.stock)}`}`;
  }

  protected sumar(l: LineaCarrito): void {
    if (l.cantidad >= this.limite(l)) {
      this.avisar('No hay más unidades disponibles.');
      return;
    }
    this.carrito.cambiar(l.id, l.cantidad + 1);
  }
  protected restar(l: LineaCarrito): void {
    if (l.cantidad <= 1) void this.quitar(l);
    else this.carrito.cambiar(l.id, l.cantidad - 1);
  }
  protected async quitar(l: LineaCarrito): Promise<void> {
    const ok = await this.dialogo.confirmar({ titulo: 'Eliminar del carrito', mensaje: `¿Quitar ${l.nombre} del carrito?`, textoConfirmar: 'Eliminar', peligro: true });
    if (ok) this.carrito.eliminar(l.id);
  }
  protected async vaciar(): Promise<void> {
    const ok = await this.dialogo.confirmar({ titulo: 'Vaciar carrito', mensaje: 'Se quitarán todos los artículos del carrito.', resumen: this.carrito.lineas().map((l) => `${l.cantidad} × ${l.nombre}`), textoConfirmar: 'Vaciar carrito', peligro: true });
    if (ok) this.carrito.vaciar();
  }
  protected async irAPagar(): Promise<void> {
    if ((await this.carrito.irAPagar()) === 'vacio') this.mensajes.error('Agrega productos al carrito antes de finalizar la compra.');
  }

  private avisar(texto: string): void {
    this.aviso.set(texto);
    setTimeout(() => this.aviso.set(''), 4000);
  }

  /** Esc cierra el panel y Tab queda dentro de él (foco atrapado). */
  protected teclado(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.carrito.cerrarPanel();
      return;
    }
    if (e.key !== 'Tab') return;
    const f = [...this.panel().nativeElement.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')];
    if (!f.length) return;
    const activo = this.doc.activeElement;
    if (e.shiftKey && activo === f[0]) {
      e.preventDefault();
      f[f.length - 1].focus();
    } else if (!e.shiftKey && activo === f[f.length - 1]) {
      e.preventDefault();
      f[0].focus();
    }
  }
}
