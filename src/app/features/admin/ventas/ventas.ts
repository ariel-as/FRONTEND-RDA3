import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ClientesApi, FacturasApi, VentasApi } from '../../../core/api/fase2.api';
import { ApiError, Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { MensajesService } from '../../../core/services/mensajes.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { ComboboxBusqueda, OpcionCombo } from '../../../shared/components/combobox-busqueda/combobox-busqueda';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { PanelResumen } from '../../../shared/components/panel-resumen/panel-resumen';
import { TarjetaSeccion } from '../../../shared/components/tarjeta-seccion/tarjeta-seccion';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { DetalleDialogoService } from '../../../shared/detalle-dialogo/detalle-dialogo.service';
import { fechaLocal } from '../../../shared/etiquetas';
import { opcionesDeClientes } from '../../../shared/opciones-clientes';
import { FacturaDialogoService } from '../../../shared/factura/factura-dialogo.service';
import { esConsumidorFinal, excedeTopeConsumidorFinal, TOPE_CONSUMIDOR_FINAL } from '../../../shared/factura/factura.logic';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { hoyGimnasio } from '../caja/caja.logic';
import { CONSUMIDOR_FINAL, Cotizacion, LineaVenta, cantidadEnLineas, errorAlAgregar, itemsVenta, leerCotizacion, leerErroresStock, precioDe, puedeCobrar, stockDe, textoStock } from './ventas.logic';

type Fila = Record<string, unknown>;

/** `/admin/ventas` (admin-ventas.controller.js): venta de mostrador, cobro, factura y lista con anulación. */
@Component({
  selector: 'app-ventas',
  imports: [ReactiveFormsModule, CurrencyPipe, PageHeader, Mensaje, BotonAccion, ComboboxBusqueda, TablaDatos, AccionesFila, InsigniaEstado, EstadoVacio, PanelResumen, TarjetaSeccion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Ventas en mostrador" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Ventas en mostrador' }]" />
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />

    @if (puedeCrear()) {
      <section class="mb-4" aria-labelledby="titulo-nueva-venta">
        <h2 id="titulo-nueva-venta" class="h5 mb-3">Nueva venta</h2>
        <div class="pf-form-pasos">
          <div>
            <app-tarjeta-seccion [paso]="1" titulo="Cliente" ayuda="¿A quién se le vende?">
              <app-combobox-busqueda etiqueta="Cliente" icono="person" [opciones]="opcionesClientes()" [formControl]="cliente" ayuda="Elige al cliente o deja CONSUMIDOR FINAL." [obligatorio]="true" (elegido)="alCambiarCliente()" (busqueda)="buscarCliente($event)" />
              @if (superaTope()) {
                <p class="pf-insignia-aviso mt-3" role="alert">
                  <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
                  <span>Consumidor final no puede superar {{ tope | currency: 'USD' }} (SRI). Elige un cliente identificado para poder cobrar.</span>
                </p>
              }
            </app-tarjeta-seccion>

            <app-tarjeta-seccion [paso]="2" titulo="Productos" ayuda="Busca, elige y agrega">
              <form [formGroup]="formLinea" (ngSubmit)="agregar()" novalidate>
                <div class="row g-2 align-items-start">
                  <div class="col-12 col-md-6">
                    <app-combobox-busqueda etiqueta="Producto" icono="search" [opciones]="opcionesProductos()" formControlName="producto" [obligatorio]="true" />
                  </div>
                  <div class="col-6 col-md-2">
                    <label class="form-label" for="venta-cantidad">Cantidad</label>
                    <div class="input-group"><input id="venta-cantidad" class="form-control" type="number" min="1" step="1" inputmode="numeric" formControlName="cantidad" [attr.max]="maximoAgregar()" /><span class="input-group-text" aria-hidden="true">u</span></div>
                  </div>
                  <div class="col-6 col-md-2">
                    <label class="form-label" for="venta-descuento">Descuento</label>
                    <div class="input-group pf-con-icono"><i class="bi bi-currency-dollar pf-icono-campo" aria-hidden="true"></i><input id="venta-descuento" class="form-control" type="number" min="0" step="0.01" inputmode="decimal" formControlName="descuento" /></div>
                  </div>
                  <div class="col-12 col-md-2 pf-accion-campo">
                    <button type="submit" class="btn w-100" [class]="puedeAgregar() ? 'btn-primary' : 'btn-outline-secondary'" [disabled]="!puedeAgregar()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Agregar</button>
                  </div>
                </div>
                <p class="small text-body-secondary mt-1 mb-3" aria-live="polite">{{ textoStock() }}</p>
              </form>

              @if (lineas().length) {
                <div class="table-responsive mb-3">
                  <table class="table align-middle mb-0">
                    <caption class="visually-hidden">Líneas de la venta</caption>
                    <thead>
                      <tr><th scope="col">Producto</th><th scope="col" class="text-end">Precio con IVA</th><th scope="col">Cantidad</th><th scope="col" class="text-end">Descuento</th><th scope="col" class="text-end">Subtotal</th><th scope="col"><span class="visually-hidden">Acciones</span></th></tr>
                    </thead>
                    <tbody>
                      @for (l of lineas(); track l.producto['id']) {
                        @let id = '' + l.producto['id'];
                        <tr>
                          <td>
                            {{ l.producto['nombre'] }}
                            <span class="small d-block text-body-secondary">{{ stock(l.producto) > 0 ? 'Quedan ' + stock(l.producto) : 'Sin stock' }}</span>
                            @if (erroresStock()[id]; as e) {
                              <span class="small d-block text-danger fw-semibold" [id]="'error-linea-' + id" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ e }}</span>
                            }
                          </td>
                          <td class="text-end">{{ precio(l.producto) | currency: 'USD' }}</td>
                          <td>
                            <label class="visually-hidden" [for]="'cant-' + id">Cantidad de {{ l.producto['nombre'] }}, máximo {{ stock(l.producto) }}</label>
                            <input class="form-control form-control-sm" style="max-width: 6rem" type="number" min="1" step="1" inputmode="numeric" [id]="'cant-' + id" [max]="stock(l.producto)" [value]="l.cantidad" [attr.aria-invalid]="erroresStock()[id] ? 'true' : null" [attr.aria-describedby]="erroresStock()[id] ? 'error-linea-' + id : null" (change)="cambiarCantidad(l, $any($event.target))" />
                          </td>
                          <td class="text-end">{{ l.descuento | currency: 'USD' }}</td>
                          <td class="text-end">
                            @if (subtotal(id); as s) {
                              {{ s | currency: 'USD' }}
                            } @else {
                              <span class="text-body-secondary">—</span>
                            }
                          </td>
                          <td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger" [attr.aria-label]="'Quitar ' + l.producto['nombre']" (click)="quitar(id)"><i class="bi bi-trash" aria-hidden="true"></i> Quitar</button></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              } @else {
                <div class="mb-3"><app-estado-vacio [punteado]="true" icono="bag-plus" titulo="Agrega productos para armar la venta" mensaje="Elige uno arriba y pulsa «Agregar»." /></div>
              }
            </app-tarjeta-seccion>
          </div>

          <app-panel-resumen [subtotal]="subtotalVenta()" [iva]="cotizacion()?.iva ?? null" [descuento]="descuentoVenta()" [total]="lineas().length ? (cotizacion()?.total ?? null) : 0" [calculando]="cotizando()">
            @if (!cotizando() && !cotizacion() && errorCotizacion()) {
              <p class="small text-danger" role="alert" aviso>{{ errorCotizacion() }}</p>
            }
            <app-boton-accion icono="cash-coin" [deshabilitado]="!cobrable()" [motivo]="motivoCobro()" (pulsado)="cobrar()">Cobrar</app-boton-accion>
          </app-panel-resumen>
        </div>
      </section>
    }

    <section class="card card-body mb-4" aria-labelledby="titulo-lista-ventas">
      <h2 id="titulo-lista-ventas" class="h5">Ventas</h2>
      <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); filtrar()">
        <div class="col-6 col-md-3">
          <label class="form-label" for="ventas-desde">Desde</label>
          <input id="ventas-desde" type="date" class="form-control" [value]="desde()" (change)="desde.set($any($event.target).value)" />
        </div>
        <div class="col-6 col-md-3">
          <label class="form-label" for="ventas-hasta">Hasta</label>
          <input id="ventas-hasta" type="date" class="form-control" [value]="hasta()" (change)="hasta.set($any($event.target).value)" />
        </div>
        <div class="col-6 col-md-3">
          <label class="form-label" for="ventas-canal">Canal</label>
          <select id="ventas-canal" class="form-select" [value]="canal()" (change)="canal.set($any($event.target).value)">
            <option value="">Todos</option>
            <option value="L">Local</option>
            <option value="W">Web</option>
          </select>
        </div>
        <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
          <button type="submit" class="btn btn-outline-primary">Filtrar</button>
          <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
        </div>
      </form>
      <app-tabla-datos
        [columnas]="columnas"
        [filas]="filas()"
        titulo="Ventas"
        [cargando]="cargando()"
        [buscable]="false"
        [servidor]="true"
        [totalServidor]="total()"
        [paginaServidor]="pagina()"
        [tamPagina]="limite"
        vacioTitulo="No hay ventas"
        vacioMensaje="Prueba con otro rango de fechas o quita los filtros."
        (paginaCambio)="irAPagina($event)"
      >
        <ng-template #celda let-v let-c="columna">
          @switch (c.clave) {
            @case ('estado') {
              <app-insignia-estado tipo="venta" [codigo]="v.estado" />
            }
            @case ('acciones') {
              <app-acciones-fila [acciones]="acciones(v)" (hecho)="alHacer()" />
            }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class Ventas implements OnInit, OnDestroy {
  private readonly api = inject(VentasApi);
  private readonly clientes = inject(ClientesApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly facturas = inject(FacturaDialogoService);
  private readonly detalle = inject(DetalleDialogoService);
  private readonly mensajes = inject(MensajesService);
  private readonly facturasApi = inject(FacturasApi);
  private readonly router = inject(Router);
  protected readonly tope = TOPE_CONSUMIDOR_FINAL;

  protected readonly limite = 20;
  protected readonly puedeCrear = computed(() => this.permisos.puede('ventas:crear'));

  protected readonly formLinea = new FormGroup({
    producto: new FormControl('', { nonNullable: true }),
    cantidad: new FormControl<number | null>(1, { validators: [Validators.min(1)] }),
    descuento: new FormControl<number | null>(0, { validators: [Validators.min(0)] }),
  });
  protected readonly cliente = new FormControl(CONSUMIDOR_FINAL, { nonNullable: true, validators: [Validators.required] });

  protected readonly productos = signal<Fila[]>([]);
  protected readonly opcionesClientes = signal<OpcionCombo[]>([{ valor: CONSUMIDOR_FINAL, texto: 'CONSUMIDOR FINAL', detalle: CONSUMIDOR_FINAL }]);
  protected readonly lineas = signal<LineaVenta[]>([]);
  protected readonly cotizacion = signal<Cotizacion | null>(null);
  protected readonly cotizando = signal(false);
  protected readonly errorCotizacion = signal('');
  protected readonly erroresStock = signal<Record<string, string>>({});
  protected readonly productoElegido = signal('');
  protected readonly clienteElegido = signal(CONSUMIDOR_FINAL);

  protected readonly error = signal('');
  protected readonly exito = signal('');

  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly desde = signal(hoyGimnasio());
  protected readonly hasta = signal(hoyGimnasio());
  protected readonly canal = signal('');
  protected readonly sinFactura = signal<Set<string>>(new Set());
  /** Ventas con factura vigente: a consumidor final o a un cliente identificado. */
  protected readonly ventasConFactura = signal<{ consumidorFinal: Set<string>; identificado: Set<string> }>({ consumidorFinal: new Set(), identificado: new Set() });

  protected readonly opcionesProductos = computed<OpcionCombo[]>(() =>
    this.productos().map((p) => ({ valor: String(p['id']), texto: String(p['nombre']), detalle: `${formatearPrecio(precioDe(p))} · ${stockDe(p) > 0 ? `Stock ${stockDe(p)}` : 'Agotado'}` })),
  );
  private readonly productoActual = computed(() => this.productos().find((p) => String(p['id']) === this.productoElegido()));
  protected readonly textoStock = computed(() => textoStock(this.productoActual(), this.productoActual() ? cantidadEnLineas(this.lineas(), this.productoActual()?.['id']) : 0));
  protected readonly maximoAgregar = computed(() => Math.max(1, stockDe(this.productoActual())));
  protected readonly puedeAgregar = computed(() => {
    const p = this.productoActual();
    return Boolean(p) && stockDe(p) > 0 && cantidadEnLineas(this.lineas(), p?.['id']) < stockDe(p);
  });
  protected readonly superaTope = computed(() => excedeTopeConsumidorFinal(this.clienteElegido(), this.cotizacion()?.total));
  protected readonly subtotalVenta = computed(() => {
    const c = this.cotizacion();
    return c ? c.total - c.iva : null;
  });
  protected readonly descuentoVenta = computed(() => (this.lineas().length ? this.lineas().reduce((t, l) => t + l.descuento, 0) : null));
  protected readonly cobrable = computed(() => puedeCobrar(this.clienteElegido(), this.lineas(), this.cotizacion(), this.cotizando()) && !this.superaTope());
  protected readonly motivoCobro = computed(() => (this.superaTope() ? `Elige un cliente identificado: consumidor final no puede superar $${TOPE_CONSUMIDOR_FINAL}.` : 'Agrega al menos un producto y espera el total para cobrar.'));

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'id', titulo: 'N.º', valor: (v) => String(v['id'] ?? '') },
    { clave: 'fecha', titulo: 'Fecha', valor: (v) => fechaLocal(v['fecha']) },
    { clave: 'cliente', titulo: 'Cliente', valor: (v) => this.nombreCliente(v) },
    { clave: 'canal', titulo: 'Canal', valor: (v) => (v['canal'] === 'W' ? 'Web' : 'Local') },
    { clave: 'total', titulo: 'Total', clase: 'text-end', valor: (v) => formatearPrecio(v['total']) },
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  private esperaCotizacion: ReturnType<typeof setTimeout> | null = null;
  private esperaCliente: ReturnType<typeof setTimeout> | null = null;
  private turnoCotizacion = 0;

  constructor() {
    this.formLinea.controls.producto.valueChanges.subscribe((v) => this.productoElegido.set(v));
    this.cliente.valueChanges.subscribe((v) => this.clienteElegido.set(v));
  }

  ngOnInit(): void {
    if (this.puedeCrear()) {
      void this.cargarProductos();
      void this.cargarClientes('');
    }
    void this.listar();
    void this.actualizarSinFactura();
  }

  ngOnDestroy(): void {
    if (this.esperaCotizacion) clearTimeout(this.esperaCotizacion);
    if (this.esperaCliente) clearTimeout(this.esperaCliente);
  }

  protected stock = stockDe;
  protected precio = precioDe;
  protected subtotal = (id: string): number | null => this.cotizacion()?.subtotales[id] ?? null;

  private nombreCliente(v: Fila): string {
    const c = v['cliente'] as { nombre?: string } | string | undefined;
    return String((typeof c === 'object' ? c?.nombre : c) ?? v['clienteId'] ?? '');
  }

  private async cargarProductos(): Promise<void> {
    try {
      const r = await firstValueFrom(this.admin.productos({ estado: 'A', limit: 100 }));
      this.productos.set(lista<Fila>(r as never));
    } catch (e) {
      this.productos.set([]);
      this.error.set(mensajeDe(e, 'No se pudieron cargar los productos.'));
    }
  }

  private async cargarClientes(buscar: string): Promise<void> {
    try {
      const r = await firstValueFrom(this.clientes.listar({ limit: 20, ...(buscar ? { buscar } : {}) }));
      const opciones = opcionesDeClientes(r);
      this.opcionesClientes.set([{ valor: CONSUMIDOR_FINAL, texto: 'CONSUMIDOR FINAL', detalle: CONSUMIDOR_FINAL }, ...opciones.filter((o) => o.valor !== CONSUMIDOR_FINAL)]);
    } catch (e) {
      this.mensajes.advertencia(`No se pudo buscar clientes: ${mensajeDe(e, 'intenta de nuevo')}.`);
    }
  }

  /** Búsqueda en vivo con debounce de 300 ms (H7). */
  protected buscarCliente(texto: string): void {
    if (this.esperaCliente) clearTimeout(this.esperaCliente);
    this.esperaCliente = setTimeout(() => void this.cargarClientes(texto.trim()), 300);
  }

  protected alCambiarCliente(): void {
    if (this.lineas().length) this.cambiarCarrito();
  }

  protected agregar(): void {
    const f = this.formLinea.getRawValue();
    const producto = this.productoActual();
    const cantidad = Math.max(1, Math.floor(Number(f.cantidad) || 1));
    const descuento = Math.max(0, Number(f.descuento) || 0);
    const aviso = errorAlAgregar(producto, cantidad, this.lineas());
    if (aviso || !producto) {
      this.error.set(aviso ?? 'Elige un producto.');
      return;
    }
    this.error.set('');
    const existente = this.lineas().find((l) => String(l.producto['id']) === String(producto['id']));
    if (existente) this.lineas.update((ls) => ls.map((l) => (l === existente ? { ...l, cantidad: l.cantidad + cantidad, descuento: l.descuento + descuento } : l)));
    else this.lineas.update((ls) => [...ls, { producto, cantidad, descuento }]);
    this.formLinea.patchValue({ cantidad: 1, descuento: 0 });
    this.cambiarCarrito();
  }

  protected cambiarCantidad(l: LineaVenta, campo: HTMLInputElement): void {
    const stock = stockDe(l.producto);
    const pedida = Math.max(1, Math.floor(Number(campo.value) || 1));
    if (pedida > stock) this.error.set(`Solo quedan ${stock} unidades de ${l.producto['nombre']}.`);
    const nueva = Math.min(stock, pedida);
    campo.value = String(nueva);
    this.lineas.update((ls) => ls.map((x) => (x === l ? { ...x, cantidad: nueva } : x)));
    this.cambiarCarrito();
  }

  protected quitar(id: string): void {
    this.lineas.update((ls) => ls.filter((l) => String(l.producto['id']) !== id));
    this.cambiarCarrito();
  }

  /** Cada cambio del carrito pide una cotización nueva tras ~300 ms. */
  private cambiarCarrito(): void {
    if (this.esperaCotizacion) clearTimeout(this.esperaCotizacion);
    this.turnoCotizacion += 1;
    this.cotizando.set(this.lineas().length > 0);
    this.cotizacion.set(null);
    this.errorCotizacion.set('');
    this.erroresStock.set({});
    if (this.lineas().length) this.esperaCotizacion = setTimeout(() => void this.cotizar(), 300);
  }

  protected async cotizar(): Promise<void> {
    const turno = ++this.turnoCotizacion;
    const lineas = this.lineas();
    try {
      const r = await firstValueFrom(this.api.cotizar({ clienteId: this.cliente.value, items: itemsVenta(lineas) }));
      if (turno !== this.turnoCotizacion) return;
      this.cotizacion.set(leerCotizacion(r, lineas));
      this.errorCotizacion.set('');
      this.erroresStock.set({});
    } catch (e) {
      if (turno !== this.turnoCotizacion) return;
      this.cotizacion.set(null);
      const mensaje = mensajeDe(e, 'No se pudo calcular el total.');
      const stock = e instanceof ApiError && e.status === 409 ? leerErroresStock(e.detalles, mensaje, lineas) : {};
      this.erroresStock.set(stock);
      this.errorCotizacion.set(Object.keys(stock).length ? 'Corrige las cantidades marcadas para ver el total.' : mensaje);
    }
    this.cotizando.set(false);
  }

  /** Cobro: forma de pago dentro del diálogo; el botón queda en «Procesando…» y el timeout del interceptor evita esperas sin fin. */
  protected async cobrar(): Promise<void> {
    const cotizacion = this.cotizacion();
    if (!cotizacion || this.cotizando() || !this.cliente.value || !this.lineas().length) return;
    const cliente = this.cliente.value;
    const nombre = this.opcionesClientes().find((o) => o.valor === cliente)?.texto ?? cliente;
    const r = await this.formularios.abrir<Registro>({
      titulo: 'Cobrar venta',
      mensaje: `Cliente: ${nombre}. ${this.lineas().length} línea(s). Total ${formatearPrecio(cotizacion.total)} (incluye IVA ${formatearPrecio(cotizacion.iva)}).`,
      campos: [],
      textoConfirmar: 'Cobrar',
      pagos: { total: cotizacion.total, cliente },
      alConfirmar: async (_, pagos) => {
        const res = (await firstValueFrom(this.api.crear({ clienteId: cliente, items: itemsVenta(this.lineas()), pagos }))) as { data?: Registro } | Registro;
        return ((res as { data?: Registro }).data ?? res) as Registro;
      },
    });
    const venta = r?.resultado;
    if (!venta) return;
    this.lineas.set([]);
    this.cambiarCarrito();
    this.error.set('');
    this.exito.set(`Venta ${venta['id'] ?? ''} registrada por ${formatearPrecio(venta['total'])}.`);
    void this.listar();
    void this.cargarProductos();
    const factura = await this.facturas.ofrecer({ ventaId: venta['id'] as number });
    if (factura) {
      await this.actualizarSinFactura();
      this.exito.set(`Venta ${venta['id'] ?? ''} registrada por ${formatearPrecio(venta['total'])}. ${factura}`);
    }
  }

  private async actualizarSinFactura(): Promise<void> {
    this.sinFactura.set(await this.facturas.idsSinFactura());
    await this.cargarFacturadas();
  }

  /** Qué ventas ya tienen factura y a quién (consumidor final no admite anulación ni nota de crédito). */
  private async cargarFacturadas(): Promise<void> {
    try {
      const fs = lista<Fila>((await firstValueFrom(this.facturasApi.listar({ estado: 'E', limit: 100 }))) as never);
      const consumidorFinal = new Set<string>();
      const identificado = new Set<string>();
      fs.filter((f) => f['ventaId']).forEach((f) => (esConsumidorFinal(f) ? consumidorFinal : identificado).add(String(f['ventaId'])));
      this.ventasConFactura.set({ consumidorFinal, identificado });
    } catch (e) {
      this.mensajes.advertencia(`No se pudo saber a quién se facturó cada venta: ${mensajeDe(e, 'intenta de nuevo')}.`);
    }
  }

  protected async listar(): Promise<void> {
    this.cargando.set(true);
    try {
      const r = (await firstValueFrom(this.api.listar({ page: this.pagina(), limit: this.limite, desde: this.desde(), hasta: this.hasta(), canal: this.canal() }))) as Pagina<Fila> | Fila[] | null;
      this.filas.set(lista<Fila>(r as never));
      const pg = !Array.isArray(r) ? r?.pagination : undefined;
      this.total.set(pg?.total ?? this.filas().length);
      if (pg?.page) this.pagina.set(pg.page);
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar las ventas.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected filtrar(): void {
    this.pagina.set(1);
    void this.listar();
  }
  protected limpiar(): void {
    this.desde.set(hoyGimnasio());
    this.hasta.set(hoyGimnasio());
    this.canal.set('');
    this.filtrar();
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }
  protected alHacer(): void {
    void this.listar();
    void this.actualizarSinFactura();
  }

  protected acciones(v: Fila): AccionFila[] {
    const id = String(v['id']);
    const anulada = v['estado'] === 'X';
    return [
      { texto: 'Detalle', permiso: 'ventas:leer', etiqueta: `Detalle de la venta ${id}`, ejecutar: () => this.detalle.ver(`Venta ${id}`, () => this.api.detalle(id)) },
      ...(!anulada && this.sinFactura().has(`venta:${id}`)
        ? [{ texto: 'Generar factura', permiso: 'facturas:generar', etiqueta: `Generar factura de la venta ${id}`, ejecutar: () => this.facturas.ofrecer({ ventaId: id }) } as AccionFila]
        : []),
      ...(!anulada && this.ventasConFactura().identificado.has(id)
        ? [{ texto: 'Devolver', permiso: 'facturas:generar', etiqueta: `Devolver productos de la venta ${id}`, ejecutar: () => void this.router.navigate(['/admin/notas-credito'], { queryParams: { venta: id } }) } as AccionFila]
        : []),
      ...(!anulada && !this.ventasConFactura().consumidorFinal.has(id)
        ? [
            {
              texto: 'Anular venta',
              permiso: 'ventas:anular',
              peligro: true,
              etiqueta: `Anular la venta ${id}`,
              ejecutar: () => this.anular(id),
            } as AccionFila,
          ]
        : []),
    ];
  }

  /** Anular: motivo obligatorio y confirmación que explica qué pasa con el stock, los pagos y la factura. */
  protected anular(id: string): Promise<string | null> {
    return this.formularios.formulario({
      titulo: `Anular la venta ${id}`,
      mensaje: 'Se devuelve el stock, los pagos pasan a devolución y la factura queda «por anular en el SRI». No se puede deshacer.',
      peligro: true,
      textoConfirmar: 'Anular venta',
      campos: [{ nombre: 'motivo', etiqueta: 'Motivo', tipo: 'textarea', requerido: true, maxlength: 200 }],
      alConfirmar: (v) => firstValueFrom(this.api.anular(id, String(v['motivo']))),
      exito: 'Venta anulada.',
    });
  }
}
