import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { esApiError, mensajeDe } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { Usuario } from '../../../core/models/sesion.models';
import { etiquetaIva, formatearPrecio } from '../../../core/models/presentacion';
import { CarritoService, esPlan } from '../../../core/services/carrito.service';
import { PedidoService, ResultadoCompra } from '../../../core/services/pedido.service';
import { SesionService } from '../../../core/services/sesion.service';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { CampoFormulario } from '../../../shared/components/campo-formulario/campo-formulario';
import { CuentaTransferencia } from '../../../shared/components/cuenta-transferencia/cuenta-transferencia';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';

const REF_TRANSFERENCIA = /^[A-Za-z0-9-]{4,30}$/;

/** Checkout: resumen, datos del cliente, forma de pago, confirmación y número de pedido. */
@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, RouterLink, PageHeader, BotonAccion, CampoFormulario, CuentaTransferencia, EstadoVacio, Mensaje, InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .miniatura { width: 48px; height: 48px; object-fit: cover; }
    .pf-pasos { display: flex; gap: .5rem; list-style: none; padding: 0; margin: 0 0 1.5rem; counter-reset: paso; }
    .pf-pasos li { flex: 1 1 0; display: flex; align-items: center; gap: .5rem; padding: .6rem .75rem; border-radius: 12px; border: 1px solid var(--color-borde-suave); background: var(--color-superficie); color: var(--color-texto-suave); font-weight: 500; min-width: 0; }
    .pf-pasos .num { flex: 0 0 auto; display: inline-grid; place-items: center; width: 1.9rem; height: 1.9rem; border-radius: 50%; border: 2px solid currentcolor; font-weight: 700; }
    .pf-pasos [aria-current] { color: var(--color-texto); border-color: var(--color-accion-primaria); font-weight: 700; }
    .pf-pasos [aria-current] .num { background: var(--color-accion-primaria); border-color: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); }
    .pf-pasos .hecho { color: var(--color-texto); }
    .pf-pasos .hecho .num { border-color: var(--color-exito); color: var(--color-exito); }
    @media (min-width: 1024px) { .pf-resumen-fijo { position: sticky; top: 96px; } }
    .pf-totales dd { font-variant-numeric: tabular-nums; text-align: right; }
  `,
  template: `
    <app-page-header titulo="Finalizar compra" [migas]="[{ texto: 'Inicio', ruta: '/' }, { texto: 'Finalizar compra' }]" />

    <ol class="pf-pasos" aria-label="Pasos de la compra">
      @for (p of pasos; track p; let i = $index) {
        <li [class.hecho]="i < pasoActual()" [attr.aria-current]="i === pasoActual() ? 'step' : null">
          <span class="num" aria-hidden="true">@if (i < pasoActual()) {<i class="bi bi-check-lg"></i>} @else {{{ i + 1 }}}</span>
          <span class="text-truncate">{{ p }}@if (i < pasoActual()) {<span class="visually-hidden"> (completado)</span>}</span>
        </li>
      }
    </ol>

    @if (confirmacion(); as c) {
      <section class="card card-body mb-4" aria-labelledby="titulo-confirmacion">
        <p class="text-success fw-semibold mb-1"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> {{ c.errores.length ? 'Pedido registrado en parte' : 'Pedido confirmado' }}</p>
        <h2 id="titulo-confirmacion" class="h4" tabindex="-1">{{ tituloConfirmacion() }}</h2>
        <h3 class="h6 mt-3">Resumen del pedido</h3>
        @if (c.pedido; as p) {
          <p class="mb-1 d-flex align-items-center gap-2">Estado: <app-insignia-estado tipo="pedidoCliente" [codigo]="$any(p['estado'])" /></p>
          <ul class="list-unstyled">
            @for (d of detallesPedido(p); track $index) {
              <li class="d-flex justify-content-between"><span>{{ d['nombre'] || d['productoId'] }} × {{ d['cantidad'] }}</span><span>{{ precio(d['subtotal'] ?? (Number(d['cantidad']) * Number(d['precioUnitario']))) }}</span></li>
            }
          </ul>
          <p class="fw-bold">Total: {{ precio(p['total']) }}</p>
        }
        @for (ins of c.inscripciones; track $index) {
          <div class="border rounded p-3 mb-2">
            <p class="fw-semibold mb-1">{{ ins['plan'] || $any(ins['membresia'])?.nombre || ins['membresiaId'] || 'Plan' }}</p>
            <p class="small mb-1">Inscripción registrada por separado de los pedidos de productos. Pendiente de pago en recepción.</p>
            <p class="mb-0">Valor: {{ precio(ins['totalCobrar'] ?? ins['valor'] ?? ins['precio'] ?? 0) }}</p>
          </div>
        }
        @if (!c.pedido && !c.inscripciones.length) {
          <p>Tu pedido registrado.</p>
        }
        <div class="d-flex flex-wrap gap-2">
          <a routerLink="/cliente/mis-pedidos" class="btn btn-primary">Ver mis pedidos</a>
          <a routerLink="/" class="btn btn-outline-secondary">Volver al inicio</a>
        </div>
      </section>
    }

    <app-mensaje [tipo]="mensaje().tipo" [texto]="mensaje().texto" />

    @if (!carrito.lineas().length && !confirmacion()) {
      <app-estado-vacio titulo="No hay productos en el carrito" mensaje="Agrega productos o un plan antes de finalizar la compra." icono="cart-x">
        <a routerLink="/" fragment="tienda" class="btn btn-primary">Ir a la tienda</a>
      </app-estado-vacio>
    } @else if (carrito.lineas().length) {
      <div class="row g-4">
        <div class="col-12 col-lg-7 order-2 order-lg-1">
          <form [formGroup]="form" (ngSubmit)="confirmar()" novalidate [attr.aria-busy]="enviando()">
            <section class="card card-body mb-3" aria-labelledby="titulo-checkout">
              <h2 id="titulo-checkout" class="h5">Datos del cliente</h2>
              @if (usuario(); as u) {
                <p class="mb-0"><strong>{{ nombreCliente() }}</strong><br /><span class="text-body-secondary">{{ u.correo || u.login }}</span></p>
              } @else {
                <p class="placeholder-glow mb-0" role="status"><span class="placeholder col-6"></span><span class="visually-hidden">Cargando tus datos…</span></p>
              }
            </section>

            @if (hayPlanes()) {
              <p class="alert alert-info" role="note">{{ avisoPlanes() }}</p>
            }

            @if (hayProductos()) {
              <fieldset class="card card-body mb-3">
                <legend class="h5">Forma de pago</legend>
                <div class="form-check">
                  <input class="form-check-input" type="radio" id="pago-ef" value="EF" formControlName="metodoPago" />
                  <label class="form-check-label" for="pago-ef">Efectivo al retirar</label>
                </div>
                <div class="form-check mb-2">
                  <input class="form-check-input" type="radio" id="pago-tr" value="TR" formControlName="metodoPago" />
                  <label class="form-check-label" for="pago-tr">Transferencia bancaria</label>
                </div>
                @if (esTransferencia()) {
                  <app-cuenta-transferencia />
                  <div class="mt-3">
                    <app-campo-formulario etiqueta="Número de referencia de la transferencia" idCampo="refTransferencia" [obligatorio]="true" [control]="form.controls.refTransferencia" ayuda="4 a 30 letras, números o guion. Un empleado verificará el pago antes de aprobarlo." [errorServidor]="errorRef()">
                      <input id="refTransferencia" class="form-control" type="text" formControlName="refTransferencia" maxlength="30" autocomplete="off" />
                    </app-campo-formulario>
                  </div>
                }
              </fieldset>
            }

            <app-boton-accion type="submit" [cargando]="enviando()" textoCargando="Registrando tu pedido…">{{ textoBoton() }}</app-boton-accion>
          </form>
        </div>

        <section class="col-12 col-lg-5 order-1 order-lg-2" aria-labelledby="titulo-resumen-checkout">
          <div class="card card-body pf-resumen-fijo">
            <h2 id="titulo-resumen-checkout" class="h5">Resumen del pedido</h2>

            <ul class="list-unstyled mb-3">
              @for (l of carrito.lineas(); track l.id) {
                <li class="d-flex align-items-center justify-content-between gap-3 py-2 border-bottom">
                  <div class="d-flex align-items-center gap-3">
                    @if (l.imagen) {
                      <img class="miniatura rounded" [src]="l.imagen" alt="" width="48" height="48" />
                    }
                    <div>
                      <p class="fw-semibold mb-0">{{ l.nombre }} @if (esPlan(l)) { <span class="badge text-bg-secondary">Plan</span> }</p>
                      <p class="small text-body-secondary mb-0">{{ l.cantidad }} × {{ precio(l.precio) }} · {{ iva(l) }}</p>
                    </div>
                  </div>
                  <strong class="text-end pf-precio">{{ precio(l.precio * l.cantidad) }}</strong>
                </li>
              }
            </ul>
            <p class="d-flex justify-content-between align-items-baseline fs-5 mb-0"><span>Total</span><strong class="pf-precio fs-4">{{ precio(carrito.total()) }}</strong></p>
            <p class="small text-body-secondary text-end mb-0">Precios con IVA incluido.</p>

          </div>
        </section>
      </div>
    }
  `,
})
export class Checkout implements OnInit {
  protected readonly carrito = inject(CarritoService);
  private readonly pedidos = inject(PedidoService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly form = this.fb.group({
    metodoPago: ['EF'],
    refTransferencia: [''],
  });
  protected readonly Number = Number;
  protected readonly esPlan = esPlan;
  protected readonly precio = formatearPrecio;
  protected readonly usuario = signal<Usuario | null>(null);
  protected readonly enviando = signal(false);
  protected readonly confirmacion = signal<ResultadoCompra | null>(null);
  protected readonly pasos = ['Carrito', 'Datos y pago', 'Confirmación'];
  protected readonly pasoActual = computed(() => (this.confirmacion() ? 2 : 1));
  protected readonly numeroPedido = signal<number | null>(null);
  protected readonly errorRef = signal('');
  protected readonly mensaje = signal<{ tipo: 'exito' | 'error' | 'info'; texto: string }>({ tipo: 'info', texto: '' });

  protected readonly hayPlanes = computed(() => this.carrito.lineas().some((l) => esPlan(l)));
  protected readonly hayProductos = computed(() => this.carrito.lineas().some((l) => !esPlan(l)));
  protected readonly esTransferencia = computed(() => this.hayProductos() && this.metodo() === 'TR');
  private readonly metodo = signal('EF');
  protected readonly nombreCliente = computed(() => {
    const u = this.usuario();
    return [u?.nombre, u?.apellido].filter(Boolean).join(' ') || u?.login || '';
  });
  protected readonly textoBoton = computed(() => (this.hayPlanes() && !this.hayProductos() ? 'Reservar plan y pagar en recepción' : 'Confirmar pedido'));
  protected readonly avisoPlanes = computed(() =>
    this.hayProductos()
      ? 'Los planes se pagan en recepción (efectivo o transferencia en el gimnasio) y se activan cuando recepción cobra. La forma de pago de abajo es solo para los productos.'
      : 'Pagas en recepción, en efectivo o por transferencia en el gimnasio. Tu plan se activa cuando recepción registra el cobro.',
  );
  protected readonly tituloConfirmacion = computed(() => {
    const c = this.confirmacion();
    if (!c?.pedido) return 'Tu inscripción quedó registrada';
    return this.numeroPedido() ? `Tu pedido N.º ${this.numeroPedido()}` : 'Tu pedido registrado';
  });

  constructor() {
    this.form.controls.metodoPago.valueChanges.subscribe((m) => {
      this.metodo.set(m);
      this.errorRef.set('');
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      this.usuario.set(await this.sesion.refrescarPerfil());
    } catch (error) {
      if (esApiError(error) && error.status === 401) await this.aLogin();
      else this.usuario.set(this.sesion.usuarioActual());
    }
  }

  protected detallesPedido(p: Registro): Registro[] {
    return ((p['detalles'] ?? p['items']) as Registro[]) ?? [];
  }
  protected iva(l: { porcentajeIva?: number | string }): string {
    return etiquetaIva(l.porcentajeIva);
  }

  private aLogin(): Promise<boolean> {
    return this.router.navigate(['/cliente/login'], { queryParams: { volver: '/checkout' } });
  }

  protected async confirmar(): Promise<void> {
    if (this.enviando()) return;
    const items = this.carrito.obtener();
    const { metodoPago, refTransferencia } = this.form.getRawValue();
    const ref = refTransferencia.trim();
    const conPago = this.hayProductos();
    if (conPago && metodoPago === 'TR' && !REF_TRANSFERENCIA.test(ref)) {
      this.form.controls.refTransferencia.markAsTouched();
      this.form.controls.refTransferencia.setErrors({ servidor: 'Con transferencia, escribe el número de comprobante (4 a 30 letras, números o guion).' });
      this.mensaje.set({ tipo: 'error', texto: 'Con transferencia, escribe el número de comprobante (4 a 30 letras, números o guion).' });
      document.getElementById('refTransferencia')?.focus();
      return;
    }
    this.enviando.set(true);
    this.mensaje.set({ tipo: 'info', texto: 'Registrando tu pedido…' });
    try {
      const r = await this.pedidos.confirmarCompra(items, { metodoPago: conPago ? metodoPago : 'EF', refTransferencia: ref });
      r.confirmadas.forEach((id) => this.carrito.eliminar(id));
      this.numeroPedido.set(null);
      if (r.pedido) {
        try {
          this.numeroPedido.set(await this.pedidos.numeroPedidoCliente(r.pedido.id));
        } catch (error) {
          console.warn('No se pudo calcular el número del pedido:', error);
        }
      }
      if (r.confirmadas.length) {
        this.confirmacion.set(r);
        queueMicrotask(() => document.getElementById('titulo-confirmacion')?.focus());
      }
      const huboConflicto = r.errores.some((e) => e.ajustes?.length);
      if (r.errores.length) {
        const textos = r.errores.map((e) =>
          !e.ajustes?.length
            ? e.mensaje || 'No se pudo registrar parte del pedido.'
            : e.ajustes.map((a) => (a.disponible > 0 ? `Solo quedan ${a.disponible} unidades de ${a.nombre}; ajustamos tu carrito.` : `${a.nombre} ya no está disponible; lo quitamos del carrito.`)).join(' '),
        );
        this.mensaje.set({ tipo: 'error', texto: textos.join(' ') });
      } else {
        this.mensaje.set({ tipo: 'exito', texto: 'Pedido registrado correctamente.' });
      }
      if (r.confirmadas.length && !huboConflicto) this.sesion.consumirPendencia('checkout');
    } catch (error) {
      if (esApiError(error) && error.status === 401) {
        await this.aLogin();
        return;
      }
      const texto = esApiError(error) && error.status === 409 ? error.mensaje || 'Hay un conflicto con tu pedido. Revisa el carrito.' : mensajeDe(error, 'No se pudo registrar el pedido.');
      this.mensaje.set({ tipo: 'error', texto });
    } finally {
      this.enviando.set(false);
    }
  }
}
