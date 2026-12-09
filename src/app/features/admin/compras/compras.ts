import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ComprasApi, InventarioApi, NotasCreditoApi } from '../../../core/api/fase2.api';
import { ApiError, Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { AyudaInfo } from '../../../shared/components/ayuda-info/ayuda-info';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { ComboboxBusqueda, OpcionCombo } from '../../../shared/components/combobox-busqueda/combobox-busqueda';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { TarjetaSeccion } from '../../../shared/components/tarjeta-seccion/tarjeta-seccion';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { DetalleDialogoService } from '../../../shared/detalle-dialogo/detalle-dialogo.service';
import { fechaLocal } from '../../../shared/etiquetas';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { ColumnaMeta, MetaTabla, OpcionesPorTabla, camposDesdeMeta, columnasDe, claveFila, cuerpoDesdeValores, normalizarOpciones, referenciaDe, textoCelda } from '../tablas/tablas.logic';
import { opcionesDe } from '../productos/proveedores-producto';
import { CatalogoProveedor } from './catalogo-proveedor';
import { CuentasPorPagar } from './cuentas-por-pagar';
import { PagoProveedorDialogo } from './pago-proveedor-dialogo';
import { VENCIDA, estaVencida, puedePagar, seccionPagos, tienePagos, vistaPago } from './pagos-proveedor.logic';
import {
  LineaOrden, LineaRecepcion, PATRON_IDENTIFICACION, conEmpaques, cuerpoOrden, cuerpoRecepcion, equivalenteEmpaques, errorLineaRecepcion, errorRecepcion, erroresOrden,
  etiquetaEmpaques, lineaDesdeCatalogo, lineasDeRecepcion, minimoLinea, ordenConEmpaques, resumenEmpaques, totalOrden,
} from './compras.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;
type Pestana = 'ordenes' | 'proveedores' | 'cxp';

const desenvolver = (r: unknown): Fila => ((r as { data?: Fila } | null)?.data ?? r ?? {}) as Fila;

/** `/admin/compras` (admin-compras.controller.js): órdenes, recepción en tabla, proveedores y su catálogo. */
@Component({
  selector: 'app-compras',
  imports: [ReactiveFormsModule, CurrencyPipe, PageHeader, Mensaje, BotonAccion, ComboboxBusqueda, TablaDatos, AccionesFila, InsigniaEstado, CatalogoProveedor, AyudaInfo, CuentasPorPagar, PagoProveedorDialogo, EstadoVacio, TarjetaSeccion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Compras" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Compras' }]">
      <p descripcion class="mb-0">Proveedores, órdenes de compra y recepción de mercadería.</p>
      @if (puedeGestionar() && pestana() === 'ordenes' && !nuevaAbierta()) {
        <button accion type="button" class="btn btn-primary" (click)="abrirNueva()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Nueva orden de compra</button>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />

    <ul class="nav nav-tabs mb-3" role="tablist" aria-label="Secciones de compras">
      <li class="nav-item" role="presentation">
        <button type="button" class="nav-link" [class.active]="pestana() === 'ordenes'" role="tab" id="tab-ordenes" [attr.aria-selected]="pestana() === 'ordenes'" aria-controls="panel-ordenes" (click)="pestana.set('ordenes')">Órdenes de compra</button>
      </li>
      <li class="nav-item" role="presentation">
        <button type="button" class="nav-link" [class.active]="pestana() === 'proveedores'" role="tab" id="tab-proveedores" [attr.aria-selected]="pestana() === 'proveedores'" aria-controls="panel-proveedores" (click)="pestana.set('proveedores')">Proveedores</button>
      </li>
      @if (puedeVerPagos()) {
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link" [class.active]="pestana() === 'cxp'" role="tab" id="tab-cxp" [attr.aria-selected]="pestana() === 'cxp'" aria-controls="panel-cxp" (click)="pestana.set('cxp')">Cuentas por pagar</button>
        </li>
      }
    </ul>

    @if (pestana() === 'ordenes') {
      <div id="panel-ordenes" role="tabpanel" aria-labelledby="tab-ordenes">
        @if (nuevaAbierta()) {
          <section class="mb-4" aria-labelledby="titulo-nueva-orden">
            <h2 id="titulo-nueva-orden" class="h5 mb-3">Nueva orden de compra</h2>
            <app-tarjeta-seccion [paso]="1" titulo="Proveedor" ayuda="¿A quién se le compra?">
            <div class="row g-2 mb-2">
              <div class="col-12 col-md-6">
                <app-combobox-busqueda etiqueta="Proveedor" icono="truck" [opciones]="opcionesProveedor()" [formControl]="proveedorOrden" [obligatorio]="true" ayuda="Elige al proveedor: solo podrás pedirle lo de su catálogo." (elegido)="cambiarProveedor()" />
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label" for="orden-entrega">Fecha de entrega esperada</label>
                <input id="orden-entrega" type="date" class="form-control" [formControl]="fechaEntrega" [min]="hoy" />
              </div>
            </div>
            @if (avisoCatalogo()) {
              <p class="small text-body-secondary" role="status">{{ avisoCatalogo() }}</p>
            }
            </app-tarjeta-seccion>
            <app-tarjeta-seccion [paso]="2" titulo="Productos" ayuda="Del catálogo del proveedor">
            @if (catalogoOrden().length) {
              <div class="mb-3">
                <app-combobox-busqueda etiqueta="Agregar producto del catálogo" icono="search" [opciones]="opcionesCatalogo()" [formControl]="productoOrden" ayuda="El costo sale del catálogo del proveedor y no se edita." (elegido)="agregarLinea($event)" />
              </div>
            }
            @if (lineasOrden().length) {
              <div class="table-responsive">
                <table class="table table-sm align-middle">
                  <caption class="visually-hidden">Líneas de la orden</caption>
                  <thead>
                    <tr>
                      <th scope="col">Producto</th>
                      <th scope="col" class="text-end">Costo pactado</th>
                      <th scope="col">Cantidad</th>
                      <th scope="col" class="text-end">Subtotal</th>
                      <th scope="col"><span class="visually-hidden">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (l of lineasOrden(); track l.productoId; let i = $index) {
                      <tr>
                        <th scope="row">{{ l.nombre }}<div class="small text-body-secondary fw-normal">{{ l.codigo }}</div></th>
                        <td class="text-end">{{ l.costoUnit | currency: 'USD' }}</td>
                        <td>
                          @if (l.empaque; as e) {
                            <div class="d-flex flex-wrap gap-2">
                              <label class="small">{{ etiquetaEmpaques(e) }}
                                <input class="form-control form-control-sm" style="max-width: 7rem" type="number" step="1" inputmode="numeric" min="0" [value]="l.empaques" [id]="'orden-cantidad-' + i" [attr.aria-label]="etiquetaEmpaques(e) + ' de ' + l.nombre" [attr.aria-invalid]="erroresLinea()[l.productoId] ? 'true' : null" (input)="cambiarEmpaques(i, { empaques: numero($any($event.target).value) })" />
                              </label>
                              @if (e.permiteSueltas) {
                                <label class="small">Unidades sueltas
                                  <input class="form-control form-control-sm" style="max-width: 7rem" type="number" step="1" inputmode="numeric" min="0" [max]="e.unidades - 1" [value]="l.sueltas" [id]="'orden-sueltas-' + i" [attr.aria-label]="'Unidades sueltas de ' + l.nombre" [attr.aria-invalid]="erroresLinea()[l.productoId] ? 'true' : null" (input)="cambiarEmpaques(i, { sueltas: numero($any($event.target).value) })" />
                                </label>
                              }
                            </div>
                            <div class="small text-body-secondary">{{ resumenEmpaques(l) }} · {{ l.costoUnit * l.cantidad | currency: 'USD' }}</div>
                          } @else {
                            <input class="form-control form-control-sm" style="max-width: 7rem" type="number" step="1" inputmode="numeric" [min]="minimo(l)" [value]="l.cantidad" [id]="'orden-cantidad-' + i" [attr.aria-label]="'Cantidad de ' + l.nombre" [attr.aria-invalid]="erroresLinea()[l.productoId] ? 'true' : null" (input)="cambiarCantidad(i, $any($event.target).value)" />
                          }
                          @if (erroresLinea()[l.productoId]) {
                            <div class="small text-danger" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ erroresLinea()[l.productoId] }}</div>
                          }
                        </td>
                        <td class="text-end">{{ l.costoUnit * l.cantidad | currency: 'USD' }}</td>
                        <td><button type="button" class="btn btn-sm btn-outline-danger" [attr.aria-label]="'Quitar ' + l.nombre" (click)="quitarLinea(l.productoId)">Quitar</button></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <p class="fw-semibold">Total de referencia: {{ total() | currency: 'USD' }} <span class="small fw-normal text-body-secondary">(el servidor recalcula con el costo del catálogo)</span></p>
            } @else {
              <div class="mb-3"><app-estado-vacio [punteado]="true" icono="cart-plus" titulo="Agrega productos para armar la orden" [mensaje]="proveedorOrden.value ? 'Elige productos del catálogo del proveedor.' : 'Primero elige al proveedor.'" /></div>
            }
            </app-tarjeta-seccion>
            <app-mensaje tipo="error" [texto]="errorOrden()" />
            <div class="d-flex flex-wrap justify-content-end gap-2">
              <app-boton-accion icono="check-lg" [cargando]="guardando()" [deshabilitado]="!lineasOrden().length || !proveedorOrden.value" motivo="Elige un proveedor y agrega al menos un producto." (pulsado)="crearOrden()">Crear orden</app-boton-accion>
              <button type="button" class="btn btn-outline-secondary order-first" (click)="cerrarNueva()">Cancelar</button>
            </div>
          </section>
        }

        @if (recepcion().length || recibiendoId()) {
          <section class="card card-body mb-4" aria-labelledby="titulo-recepcion" id="panel-recepcion">
            <h2 id="titulo-recepcion" class="h5" tabindex="-1">Recibir mercadería de la orden {{ recibiendoId() }}</h2>
            <p class="small text-body-secondary">Una fila por línea de la orden. Deja en 0 lo que no llegó: la recepción puede ser parcial.</p>
            <div class="table-responsive">
              <table class="table table-sm align-middle">
                <caption class="visually-hidden">Líneas de la orden a recibir</caption>
                <thead>
                  <tr>
                    <th scope="col">Producto</th>
                    <th scope="col" class="text-end">Pedido</th>
                    <th scope="col" class="text-end">Ya recibido</th>
                    <th scope="col" class="text-end">Pendiente</th>
                    <th scope="col">Cantidad a recibir</th>
                    <th scope="col" class="text-end">Costo pactado</th>
                    <th scope="col">
                      <span class="d-inline-flex align-items-center gap-1">Lote del fabricante (opcional)
                        <app-ayuda-info texto="Lote del fabricante: el código impreso en la caja; sirve para retirar unidades si el fabricante avisa de un defecto." etiqueta="Lote del fabricante" />
                      </span>
                    </th>
                    <th scope="col">Caducidad</th>
                  </tr>
                </thead>
                <tbody>
                  @for (l of recepcion(); track l.productoId; let i = $index) {
                    <tr>
                      <th scope="row">{{ l.producto }}</th>
                      <td class="text-end">{{ l.pedido }}@if (l.empaque) { <div class="small text-body-secondary">{{ equivalente(l.pedido, l.empaque) }}</div> }</td>
                      <td class="text-end">{{ l.recibido }}</td>
                      <td class="text-end">{{ l.pendiente }}@if (l.empaque) { <div class="small text-body-secondary">{{ equivalente(l.pendiente, l.empaque) }}</div> }</td>
                      <td>
                        <input class="form-control form-control-sm" style="min-width: 5.5rem" type="number" min="0" [max]="l.pendiente" step="1" inputmode="numeric" [value]="l.cantidad" [id]="'rec-cantidad-' + i" [attr.aria-label]="'Cantidad a recibir de ' + l.producto" [attr.aria-invalid]="l.error ? 'true' : null" [disabled]="l.pendiente === 0" (input)="cambiarRecepcion(i, { cantidad: numero($any($event.target).value) })" />
                        @if (l.error) {
                          <div class="small text-danger" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ l.error }}</div>
                        }
                      </td>
                      <td class="text-end text-nowrap">{{ l.costoUnit | currency: 'USD' : 'symbol' : '1.2-4' }}</td>
                      <td><input class="form-control form-control-sm" style="min-width: 7rem" type="text" maxlength="30" [value]="l.numFabricante" placeholder="Ej.: L2408-B" [attr.aria-label]="'Lote del fabricante (opcional) de ' + l.producto" (input)="cambiarRecepcion(i, { numFabricante: $any($event.target).value })" /></td>
                      <td>
                        @if (l.caduca) {
                          <input class="form-control form-control-sm" style="min-width: 9rem" type="date" [min]="hoy" [value]="l.fechaCaducidad" [required]="l.cantidad > 0" [attr.aria-label]="'Fecha de caducidad de ' + l.producto + ' (obligatoria)'" (input)="cambiarRecepcion(i, { fechaCaducidad: $any($event.target).value })" />
                        } @else {
                          <span class="small text-body-secondary">No caduca</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <p class="form-text"><i class="bi bi-info-circle" aria-hidden="true"></i> El costo es el pactado en la orden. El número de lote interno se asigna solo y es consecutivo.</p>
            <div class="mb-3">
              <label class="form-label" for="rec-observacion">Observación</label>
              <textarea id="rec-observacion" class="form-control" rows="2" maxlength="200" [formControl]="observacionRecepcion"></textarea>
              <div class="form-text">Ejemplo: llegaron 24, se reciben 23 (1 rota).</div>
            </div>
            <app-mensaje tipo="error" [texto]="errorRecibir()" />
            <div class="d-flex flex-wrap gap-2">
              <app-boton-accion icono="box-arrow-in-down" [cargando]="guardando()" (pulsado)="confirmarRecepcion()">Registrar recepción</app-boton-accion>
              <button type="button" class="btn btn-outline-secondary" (click)="cerrarRecepcion()">Cancelar</button>
            </div>
          </section>
        }

        <section class="card card-body mb-4" aria-labelledby="titulo-lista-ordenes">
          <h2 id="titulo-lista-ordenes" class="h5">Órdenes de compra</h2>
          <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); filtrarOrdenes()">
            <div class="col-12 col-md-4">
              <label class="form-label" for="ordenes-estado">Estado</label>
              <select id="ordenes-estado" class="form-select" [value]="estadoFiltro()" (change)="estadoFiltro.set($any($event.target).value); filtrarOrdenes()">
                <option value="" [selected]="estadoFiltro() === ''">Todos</option>
                @for (e of estadosOrden; track e[0]) {
                  <option [value]="e[0]" [selected]="estadoFiltro() === e[0]">{{ e[1] }}</option>
                }
              </select>
            </div>
            <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
              <button type="button" class="btn btn-outline-secondary" (click)="limpiarOrdenes()">Limpiar</button>
            </div>
          </form>
          <app-tabla-datos [columnas]="columnasOrdenes" [filas]="ordenes()" titulo="Órdenes de compra" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="totalOrdenes()" [paginaServidor]="paginaOrdenes()" [tamPagina]="limite" vacioTitulo="No hay órdenes de compra" vacioMensaje="Crea una con «Nueva orden de compra» o quita el filtro." (paginaCambio)="irAPagina($event)">
            <ng-template #celda let-o let-c="columna">
              @switch (c.clave) {
                @case ('estado') {
                  <app-insignia-estado tipo="compra" [codigo]="o.estado" />
                }
                @case ('estadoPago') {
                  <span class="d-inline-flex flex-wrap gap-1">
                    @if (vistaPago(o); as v) {
                      <app-insignia-estado [vista]="v" />
                    } @else {
                      <span aria-label="Sin recepción">—</span>
                    }
                    @if (vencida(o)) {
                      <app-insignia-estado [vista]="insigniaVencida" />
                    }
                  </span>
                }
                @case ('acciones') {
                  <app-acciones-fila [acciones]="accionesOrden(o)" (hecho)="listarOrdenes()" />
                }
              }
            </ng-template>
          </app-tabla-datos>
        </section>
      </div>
    }

    @if (pestana() === 'cxp' && puedeVerPagos()) {
      <div id="panel-cxp" role="tabpanel" aria-labelledby="tab-cxp">
        <app-cuentas-por-pagar [proveedores]="opcionesProveedor()" [recarga]="recargaCxp()" (pagar)="pagoOrden.set($event)" />
      </div>
    }

    @if (pagoOrden(); as orden) {
      <app-pago-proveedor-dialogo [orden]="orden" (guardado)="pagoRegistrado($event)" (cerrar)="pagoOrden.set(null)" />
    }

    @if (pestana() === 'proveedores') {
      <div id="panel-proveedores" role="tabpanel" aria-labelledby="tab-proveedores">
        @if (catalogoAbierto()) {
          <app-catalogo-proveedor [proveedor]="catalogoAbierto()!" (cerrar)="cerrarCatalogo()" />
        }
        <section class="card card-body mb-4" aria-labelledby="titulo-proveedores">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <h2 id="titulo-proveedores" class="h5 mb-0">Proveedores</h2>
            @if (puedeGestionar()) {
              <button type="button" class="btn btn-outline-primary" (click)="editarProveedor(null)"><i class="bi bi-plus-lg" aria-hidden="true"></i> Nuevo proveedor</button>
            }
          </div>
          <app-tabla-datos [columnas]="columnasProveedor()" [filas]="proveedores()" titulo="Proveedores" [cargando]="cargandoProveedores()" vacioTitulo="No hay proveedores" vacioMensaje="Registra al primero con «Nuevo proveedor».">
            <ng-template #celda let-p let-c="columna">
              @if (c.clave === '__acciones') {
                <app-acciones-fila [acciones]="accionesProveedor(p)" (hecho)="listarProveedores()" />
              }
            </ng-template>
          </app-tabla-datos>
        </section>
      </div>
    }
  `,
})
export class Compras implements OnInit {
  private readonly api = inject(ComprasApi);
  private readonly inventario = inject(InventarioApi);
  private readonly notas = inject(NotasCreditoApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly dialogo = inject(DialogoService);
  private readonly detalle = inject(DetalleDialogoService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });
  protected readonly limite = 20;
  protected readonly estadosOrden = Object.entries({ P: 'Pendiente', A: 'Autorizada', M: 'Recibida parcialmente', R: 'Recibida completa', X: 'Anulada' });
  protected readonly puedeGestionar = computed(() => this.permisos.puede('compras:gestionar'));
  protected readonly puedeVerPagos = computed(() => this.permisos.puede(['compras:leer', 'compras:pagar']));

  // Pagos a proveedores
  protected readonly pagoOrden = signal<Fila | null>(null);
  protected readonly recargaCxp = signal(0);
  protected readonly vistaPago = vistaPago;
  protected readonly vencida = estaVencida;
  protected readonly insigniaVencida = VENCIDA;

  protected readonly pestana = signal<Pestana>('ordenes');
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly guardando = signal(false);

  // Órdenes
  protected readonly ordenes = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly paginaOrdenes = signal(1);
  protected readonly totalOrdenes = signal(0);
  protected readonly estadoFiltro = signal('');

  // Nueva orden
  protected readonly nuevaAbierta = signal(false);
  protected readonly opcionesProveedor = signal<OpcionCombo[]>([]);
  protected readonly proveedorOrden = new FormControl('', { nonNullable: true });
  protected readonly productoOrden = new FormControl('', { nonNullable: true });
  protected readonly fechaEntrega = new FormControl('', { nonNullable: true });
  protected readonly catalogoOrden = signal<Fila[]>([]);
  protected readonly lineasOrden = signal<LineaOrden[]>([]);
  protected readonly erroresLinea = signal<Record<string, string>>({});
  protected readonly errorOrden = signal('');
  protected readonly avisoCatalogo = signal('');
  protected readonly total = computed(() => totalOrden(this.lineasOrden()));
  protected readonly opcionesCatalogo = computed<OpcionCombo[]>(() => {
    const usados = new Set(this.lineasOrden().map((l) => l.productoId));
    return this.catalogoOrden()
      .filter((c) => !usados.has(String(c['productoId'])))
      .map((c) => ({ valor: String(c['productoId']), texto: String(c['nombre'] ?? c['productoId']), detalle: `${formatearPrecio(c['costoUnit'])} · stock ${c['stock'] ?? 0}` }));
  });

  // Recepción en tabla
  protected readonly recibiendoId = signal('');
  protected readonly recepcion = signal<LineaRecepcion[]>([]);
  protected readonly errorRecibir = signal('');
  protected readonly observacionRecepcion = new FormControl('', { nonNullable: true });
  private caducan = new Set<string>();

  // Proveedores
  protected readonly proveedores = signal<Fila[]>([]);
  protected readonly cargandoProveedores = signal(false);
  private readonly metaProveedor = signal<MetaTabla | null>(null);
  private readonly opcionesFkProveedor = signal<OpcionesPorTabla>({});
  protected readonly catalogoId = signal('');
  protected readonly catalogoAbierto = computed(() => {
    const id = this.catalogoId();
    if (!id) return null;
    return { id, nombre: this.opcionesProveedor().find((o) => o.valor === id)?.texto ?? '' };
  });
  protected readonly columnasProveedor = computed<ColumnaTabla<Fila>[]>(() => [
    ...columnasDe(this.metaProveedor()).map((c: ColumnaMeta) => ({ clave: c.nombre, titulo: c.etiqueta ?? c.nombre, valor: (f: Fila) => textoCelda(c, f[c.nombre], this.opcionesFkProveedor()) })),
    { clave: '__acciones', titulo: 'Acciones', plantilla: true },
  ]);

  protected readonly columnasOrdenes: ColumnaTabla<Fila>[] = [
    { clave: 'id', titulo: 'N.º', valor: (o) => String(o['id'] ?? '') },
    { clave: 'proveedor', titulo: 'Proveedor', valor: (o) => String((o['proveedor'] as Fila | undefined)?.['nombre'] ?? o['proveedor'] ?? o['proveedorId'] ?? '') },
    { clave: 'fecha', titulo: 'Fecha', valor: (o) => fechaLocal(o['fecha']) },
    { clave: 'fechaEntrega', titulo: 'Entrega', valor: (o) => (o['fechaEntrega'] ? fechaLocal(o['fechaEntrega']) : '') },
    { clave: 'lineas', titulo: 'Líneas', clase: 'text-end', valor: (o) => String(o['lineas'] ?? '') },
    { clave: 'monto', titulo: 'Monto', clase: 'text-end', valor: (o) => formatearPrecio(o['monto']) },
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'estadoPago', titulo: 'Pago', plantilla: true, insignia: false },
    { clave: 'saldo', titulo: 'Saldo', clase: 'text-end', insignia: false, valor: (o) => (o['estadoPago'] === null || o['estadoPago'] === undefined ? '—' : formatearPrecio(o['saldo'])) },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  protected minimo = minimoLinea;
  protected readonly etiquetaEmpaques = etiquetaEmpaques;
  protected readonly resumenEmpaques = resumenEmpaques;
  protected readonly equivalente = equivalenteEmpaques;
  protected numero = (v: string): number => (v === '' ? 0 : Number(v));

  ngOnInit(): void {
    void this.cargarOpcionesProveedor();
    void this.listarOrdenes();
    this.ruta.queryParamMap.subscribe((q) => {
      const id = q.get('catalogo') ?? '';
      this.catalogoId.set(id);
      if (id) this.pestana.set('proveedores');
    });
    void this.listarProveedores();
  }

  private async cargarOpcionesProveedor(): Promise<void> {
    try {
      this.opcionesProveedor.set(opcionesDe(await firstValueFrom(this.admin.tablaOpciones('proveedor'))));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo cargar la lista de proveedores.'));
    }
  }

  // ---------------- Órdenes ----------------
  private readonly peticionesOrdenes = new UltimaPeticion();
  protected async listarOrdenes(): Promise<void> {
    const vigente = this.peticionesOrdenes.nueva();
    this.cargando.set(true);
    try {
      const r = (await firstValueFrom(this.api.listar({ page: this.paginaOrdenes(), limit: this.limite, ...(this.estadoFiltro() ? { estado: this.estadoFiltro() } : {}) }))) as Pagina<Fila> | Fila[] | null;
      if (!vigente()) return;
      this.ordenes.set(lista<Fila>(r as never));
      const pg = !Array.isArray(r) ? r?.pagination : undefined;
      this.totalOrdenes.set(pg?.total ?? this.ordenes().length);
      if (pg?.page) this.paginaOrdenes.set(pg.page);
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar las órdenes de compra.'));
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }
  protected filtrarOrdenes(): void {
    this.paginaOrdenes.set(1);
    void this.listarOrdenes();
  }
  protected limpiarOrdenes(): void {
    this.estadoFiltro.set('');
    this.filtrarOrdenes();
  }
  protected irAPagina(p: number): void {
    this.paginaOrdenes.set(p);
    void this.listarOrdenes();
  }

  protected accionesOrden(o: Fila): AccionFila[] {
    const id = String(o['id']);
    const estado = String(o['estado']);
    return [
      { texto: 'Detalle', permiso: 'compras', etiqueta: `Detalle de la orden ${id}`, ejecutar: () => this.detalle.ver(`Orden de compra ${id}`, () => this.detalleConPagos(id, o)) },
      ...(puedePagar(o) && this.permisos.puede('compras:pagar')
        ? [{ texto: 'Registrar pago', permiso: 'compras:pagar', etiqueta: `Registrar pago de la orden ${id}`, ejecutar: () => void this.pagoOrden.set(o) } as AccionFila]
        : []),
      ...(tienePagos(o) ? [{ texto: 'Ver pagos', permiso: ['compras:leer', 'compras:pagar'], etiqueta: `Ver pagos de la orden ${id}`, ejecutar: () => this.detalle.ver(`Pagos de la orden ${id}`, async () => seccionPagos(desenvolver(await firstValueFrom(this.api.pagos(id))))) } as AccionFila] : []),
      ...(estado === 'P' && this.permisos.esAdm()
        ? [
            {
              texto: 'Autorizar',
              permiso: 'compras:gestionar',
              etiqueta: `Autorizar la orden ${id}`,
              confirmar: { titulo: `Autorizar la orden ${id}`, mensaje: 'Solo un administrador puede autorizar. Después se podrá recibir la mercadería.', resumen: [`Proveedor: ${this.proveedorDe(o)}`, `Monto: ${formatearPrecio(o['monto'])}`], textoConfirmar: 'Autorizar' },
              ejecutar: async () => {
                await firstValueFrom(this.api.autorizar(id));
                return 'Orden autorizada.';
              },
            } as AccionFila,
          ]
        : []),
      ...(['A', 'M'].includes(estado) ? [{ texto: 'Recibir', permiso: 'compras:gestionar', etiqueta: `Recibir mercadería de la orden ${id}`, ejecutar: () => this.abrirRecepcion(id) } as AccionFila] : []),
      ...(['M', 'R'].includes(estado) ? [{ texto: 'Devolver al proveedor', permiso: 'compras:gestionar', etiqueta: `Devolver al proveedor mercadería de la orden ${id}`, ejecutar: () => this.devolver(id) } as AccionFila] : []),
      ...(['P', 'A'].includes(estado)
        ? [
            {
              texto: 'Anular',
              permiso: 'compras:gestionar',
              peligro: true,
              etiqueta: `Anular la orden ${id}`,
              ejecutar: () =>
                this.formularios.formulario({
                  titulo: `Anular la orden ${id}`,
                  mensaje: 'La orden queda anulada y ya no se podrá recibir. No se puede deshacer.',
                  peligro: true,
                  textoConfirmar: 'Anular orden',
                  campos: [{ nombre: 'motivo', etiqueta: 'Motivo', tipo: 'textarea', requerido: true, maxlength: 200 }],
                  alConfirmar: (v) => firstValueFrom(this.api.anular(id, String(v['motivo']))),
                  exito: 'Orden anulada.',
                }),
            } as AccionFila,
          ]
        : []),
    ];
  }

  /** Detalle de la orden con la sección «Pagos» (resumen y lista) cuando ya tiene recepción. */
  private async detalleConPagos(id: string, o: Fila): Promise<Fila> {
    const orden = ordenConEmpaques(desenvolver(await firstValueFrom(this.api.detalle(id))));
    if (o['estadoPago'] === null || o['estadoPago'] === undefined || !this.puedeVerPagos()) return orden;
    try {
      return { ...orden, pagos: seccionPagos(desenvolver(await firstValueFrom(this.api.pagos(id)))) };
    } catch (e) {
      return { ...orden, pagos: { aviso: mensajeDe(e, 'No se pudieron cargar los pagos.') } };
    }
  }

  /** Tras registrar un pago: mensaje, refrescar la fila (lista) y la pestaña de cuentas por pagar. */
  protected async pagoRegistrado(mensaje: string): Promise<void> {
    this.pagoOrden.set(null);
    this.exito.set(mensaje);
    this.recargaCxp.update((n) => n + 1);
    await this.listarOrdenes();
  }

  private proveedorDe(o: Fila): string {
    return String((o['proveedor'] as Fila | undefined)?.['nombre'] ?? o['proveedor'] ?? o['proveedorId'] ?? '');
  }

  // ---------------- Nueva orden ----------------
  protected abrirNueva(): void {
    this.nuevaAbierta.set(true);
    this.proveedorOrden.setValue('');
    this.fechaEntrega.setValue('');
    this.catalogoOrden.set([]);
    this.lineasOrden.set([]);
    this.erroresLinea.set({});
    this.errorOrden.set('');
    this.avisoCatalogo.set('');
  }
  protected cerrarNueva(): void {
    this.nuevaAbierta.set(false);
  }

  /** Cada proveedor tiene su catálogo: al cambiar de proveedor se vacían las líneas (con aviso). */
  protected async cambiarProveedor(): Promise<void> {
    const id = this.proveedorOrden.value;
    this.lineasOrden.set([]);
    this.catalogoOrden.set([]);
    this.avisoCatalogo.set('');
    if (!id) return;
    try {
      const activos = lista<Fila>((await firstValueFrom(this.api.catalogo(id))) as never).filter((c) => c['estado'] === 'A');
      if (id !== this.proveedorOrden.value) return;
      this.catalogoOrden.set(activos);
      if (!activos.length) this.avisoCatalogo.set('Este proveedor no tiene productos activos en su catálogo. Agrégalos en la pestaña Proveedores, con «Productos que vende».');
    } catch (e) {
      this.errorOrden.set(mensajeDe(e, 'No se pudo cargar el catálogo del proveedor.'));
    }
  }

  protected agregarLinea(o: OpcionCombo | null): void {
    if (!o) return;
    const c = this.catalogoOrden().find((x) => String(x['productoId']) === o.valor);
    if (!c) return;
    this.lineasOrden.update((ls) => [...ls, lineaDesdeCatalogo(c)]);
    this.productoOrden.setValue('');
    setTimeout(() => document.getElementById(`orden-cantidad-${this.lineasOrden().length - 1}`)?.focus());
  }
  protected quitarLinea(id: string): void {
    this.lineasOrden.update((ls) => ls.filter((l) => l.productoId !== id));
    this.erroresLinea.update((e) => ({ ...e, [id]: '' }));
  }
  protected cambiarCantidad(i: number, valor: string): void {
    this.lineasOrden.update((ls) => ls.map((l, j) => (j === i ? { ...l, cantidad: Number(valor) || 0 } : l)));
    this.erroresLinea.set({});
  }

  protected cambiarEmpaques(i: number, cambio: { empaques?: number; sueltas?: number }): void {
    this.lineasOrden.update((ls) => ls.map((l, j) => (j === i ? conEmpaques(l, cambio) : l)));
    this.erroresLinea.set({});
  }

  protected async crearOrden(): Promise<void> {
    const proveedorId = this.proveedorOrden.value;
    if (!proveedorId) {
      this.errorOrden.set('Elige un proveedor.');
      return;
    }
    const errores = erroresOrden(this.lineasOrden());
    this.erroresLinea.set(errores.lineas);
    if (errores.general || Object.keys(errores.lineas).length) {
      this.errorOrden.set(errores.general ?? 'Corrige las cantidades marcadas.');
      return;
    }
    this.errorOrden.set('');
    this.guardando.set(true);
    try {
      await firstValueFrom(this.api.crear(cuerpoOrden(proveedorId, this.fechaEntrega.value, this.lineasOrden())));
      this.cerrarNueva();
      this.exito.set('Orden de compra creada. Un administrador debe autorizarla.');
      this.paginaOrdenes.set(1);
      await this.listarOrdenes();
    } catch (e) {
      const mensaje = mensajeDe(e, 'No se pudo crear la orden.');
      // 409 «El producto X no está en el catálogo del proveedor»: el error va junto a esa línea.
      const linea = this.lineasOrden().find((l) => mensaje.includes(l.nombre));
      if (linea && !(e instanceof ApiError && Array.isArray(e.detalles) && e.detalles.length)) this.erroresLinea.set({ [linea.productoId]: mensaje });
      this.errorOrden.set(mensaje);
    } finally {
      this.guardando.set(false);
    }
  }

  // ---------------- Recepción en tabla ----------------
  protected async abrirRecepcion(id: string): Promise<void> {
    this.error.set('');
    try {
      if (!this.caducan.size) {
        const r = await firstValueFrom(this.admin.productos({ limit: 100 })).catch(() => []);
        this.caducan = new Set(lista<Fila>(r as never).filter((p) => p['controlaCaducidad'] === 'S' || p['controlaCaducidad'] === true).map((p) => String(p['id'])));
      }
      const orden = desenvolver(await firstValueFrom(this.api.detalle(id)));
      this.recibiendoId.set(id);
      this.recepcion.set(lineasDeRecepcion(orden, (p) => this.caducan.has(p)));
      this.observacionRecepcion.setValue('');
      this.errorRecibir.set('');
      setTimeout(() => {
        const t = document.getElementById('titulo-recepcion');
        t?.scrollIntoView({ block: 'start' });
        t?.focus({ preventScroll: true });
      });
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo abrir la orden para recibir.'));
    }
  }
  protected cerrarRecepcion(): void {
    this.recibiendoId.set('');
    this.recepcion.set([]);
  }
  protected cambiarRecepcion(i: number, parche: Partial<LineaRecepcion>): void {
    this.recepcion.update((ls) =>
      ls.map((l, j) => {
        if (j !== i) return l;
        const nueva = { ...l, ...parche };
        return { ...nueva, error: errorLineaRecepcion(nueva) };
      }),
    );
  }

  /** H5: confirmación con resumen antes de recibir; los errores del servidor se muestran en la fila. */
  protected async confirmarRecepcion(): Promise<void> {
    this.recepcion.update((ls) => ls.map((l) => ({ ...l, error: errorLineaRecepcion(l) })));
    const fallo = errorRecepcion(this.recepcion());
    if (fallo) {
      this.errorRecibir.set(fallo);
      return;
    }
    this.errorRecibir.set('');
    const lineas = this.recepcion().filter((l) => l.cantidad > 0);
    const ok = await this.dialogo.confirmar({
      titulo: `Recibir mercadería de la orden ${this.recibiendoId()}`,
      mensaje: 'Entra al inventario y no se puede deshacer.',
      resumen: lineas.map((l) => `${l.cantidad} × ${l.producto}${l.caduca ? ` (caduca ${l.fechaCaducidad})` : ''}`),
      textoConfirmar: 'Registrar recepción',
    });
    if (!ok) return;
    this.guardando.set(true);
    try {
      await firstValueFrom(this.api.recibir(this.recibiendoId(), cuerpoRecepcion(this.recepcion(), this.observacionRecepcion.value)));
      this.exito.set(`Recepción registrada en la orden ${this.recibiendoId()}.`);
      this.cerrarRecepcion();
      await this.listarOrdenes();
    } catch (e) {
      const mensaje = mensajeDe(e, 'No se pudo registrar la recepción.');
      const i = this.recepcion().findIndex((l) => l.cantidad > 0 && (mensaje.includes(l.producto) || mensaje.includes(l.productoId)));
      if (i >= 0) this.recepcion.update((ls) => ls.map((l, j) => (j === i ? { ...l, error: mensaje } : l)));
      else this.errorRecibir.set(mensaje);
    } finally {
      this.guardando.set(false);
    }
  }

  // ---------------- Devolución a proveedor (DPR) ----------------
  protected async devolver(id: string): Promise<string | null> {
    let orden: Fila;
    try {
      orden = desenvolver(await firstValueFrom(this.api.detalle(id)));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo abrir la orden.'));
      return null;
    }
    const items = ((orden['items'] as Fila[] | undefined) ?? []).filter((l) => Number(l['recibido']) > 0 && ((l['lotes'] as Fila[] | undefined) ?? []).length);
    if (!items.length) {
      this.error.set('Esta orden no tiene mercadería recibida para devolver.');
      return null;
    }
    const disponibles: Record<string, number> = {};
    await Promise.all(
      items.map(async (l) => {
        try {
          lista<Fila>((await firstValueFrom(this.inventario.lotes({ productoId: String(l['productoId']), limit: 100 }))) as never).forEach((x) => (disponibles[String(x['id'])] = Number(x['cantidadDisponible']) || 0));
        } catch (e) {
          this.error.set(mensajeDe(e, 'No se pudo consultar el disponible de los lotes: puede no ser exacto.'));
        }
      }),
    );
    const opciones = items.flatMap((l) => {
      const nombre = String(typeof l['producto'] === 'object' && l['producto'] ? ((l['producto'] as Fila)['nombre'] ?? l['productoId']) : (l['producto'] ?? l['productoId']));
      return ((l['lotes'] as Fila[]) ?? []).map((x) => ({ valor: `${l['productoId']}|${x['id']}`, texto: `${nombre} · lote ${x['id']} · disponible ${disponibles[String(x['id'])] ?? 0}${x['fechaCaducidad'] ? ` · caduca ${x['fechaCaducidad']}` : ''}` }));
    });
    const m = await this.formularios.formulario({
      titulo: `Devolver al proveedor (orden ${id})`,
      mensaje: 'Sale del stock al costo del lote y queda una nota de crédito a favor del gimnasio.',
      textoConfirmar: 'Registrar devolución',
      campos: [
        { nombre: 'lote', etiqueta: 'Producto y lote', tipo: 'select', requerido: true, opciones },
        { nombre: 'cantidad', etiqueta: 'Cantidad', tipo: 'number', paso: '1', min: 1, requerido: true, inputmode: 'numeric' },
        { nombre: 'numComprobanteProveedor', etiqueta: 'Número de nota del proveedor (opcional)', maxlength: 30 },
        { nombre: 'motivo', etiqueta: 'Motivo', tipo: 'textarea', requerido: true, maxlength: 200, ayuda: 'Mínimo 3 caracteres.' },
      ],
      validarExtra: (v) => {
        const [, loteId] = String(v['lote']).split('|');
        const disponible = disponibles[loteId] ?? 0;
        if (Number(v['cantidad']) > disponible) return `El lote tiene ${disponible} disponibles.`;
        return String(v['motivo'] ?? '').trim().length < 3 ? 'Escribe el motivo (mínimo 3 caracteres).' : null;
      },
      alConfirmar: (v) => {
        const [productoId, loteId] = String(v['lote']).split('|');
        const comprobante = String(v['numComprobanteProveedor'] ?? '').trim();
        return firstValueFrom(
          this.notas.devolverCompra(id, { motivo: String(v['motivo']).trim(), ...(comprobante ? { numComprobanteProveedor: comprobante } : {}), items: [{ productoId, loteId: Number(loteId), cantidad: Number(v['cantidad']) }] }),
        );
      },
      exito: (r) => {
        const nota = desenvolver(r);
        return `Devolución al proveedor registrada (nota ${nota['numComprobante'] ?? nota['id'] ?? ''}). Crédito a favor del gimnasio: ${formatearPrecio(nota['saldo'])}.`;
      },
    });
    if (m) {
      this.exito.set(m);
      await this.listarOrdenes();
    }
    return m;
  }

  // ---------------- Proveedores ----------------
  protected async listarProveedores(): Promise<void> {
    this.cargandoProveedores.set(true);
    try {
      if (!this.metaProveedor()) {
        const meta = (await firstValueFrom(this.admin.tablaMeta('proveedor'))) as MetaTabla;
        this.metaProveedor.set(meta);
        const refs = [...new Set(columnasDe(meta).map(referenciaDe).filter(Boolean))];
        const cache: OpcionesPorTabla = {};
        await Promise.all(refs.map(async (t) => (cache[t] = await firstValueFrom(this.admin.tablaOpciones(t)).then((r) => normalizarOpciones(r), () => []))));
        this.opcionesFkProveedor.set(cache);
      }
      this.proveedores.set(lista<Fila>((await firstValueFrom(this.admin.tablaFilas('proveedor', { limit: 100 }))) as never));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los proveedores.'));
    } finally {
      this.cargandoProveedores.set(false);
    }
  }

  protected accionesProveedor(p: Fila): AccionFila[] {
    const nombre = String(p['nombre'] ?? p['id']);
    const id = String(p['id']);
    return [
      { texto: 'Productos que vende', permiso: 'compras', etiqueta: `Productos que vende ${nombre}`, ejecutar: () => void this.router.navigate(['/admin/compras'], { queryParams: { catalogo: id } }) },
      ...(this.puedeGestionar() ? [{ texto: 'Editar', etiqueta: `Editar ${nombre}`, ejecutar: () => this.editarProveedor(p) } as AccionFila] : []),
    ];
  }

  protected async editarProveedor(fila: Fila | null): Promise<void> {
    const meta = this.metaProveedor();
    if (!meta) return;
    const modo = fila ? 'editar' : 'crear';
    const campos = camposDesdeMeta(meta, fila ?? {}, modo, this.opcionesFkProveedor(), 'proveedor').map((c) => {
      // Identificación: cédula (10) o RUC (13). Estado: siempre un select.
      if (/identificacion|ruc|cedula/i.test(c.nombre)) return { ...c, patron: PATRON_IDENTIFICACION, mensajePatron: 'Escribe una cédula (10 dígitos) o un RUC (13 dígitos), solo números.', maxlength: 13, inputmode: 'numeric', ayuda: c.ayuda ?? 'Cédula de 10 dígitos o RUC de 13.' };
      if (c.nombre === 'estado' && !c.opciones) return { ...c, tipo: 'select' as const, opciones: [{ valor: 'A', texto: 'Activo' }, { valor: 'I', texto: 'Inactivo' }] };
      return c;
    });
    const clave = fila ? claveFila(meta, fila) : '';
    const m = await this.formularios.formulario({
      titulo: fila ? 'Editar proveedor' : 'Nuevo proveedor',
      campos,
      alConfirmar: (v) => {
        const cuerpo = cuerpoDesdeValores(meta, v, modo);
        return firstValueFrom(fila ? this.admin.tablaEditar('proveedor', clave, cuerpo) : this.admin.tablaCrear('proveedor', cuerpo));
      },
      exito: 'Proveedor guardado.',
    });
    if (m) {
      this.exito.set(m);
      await Promise.all([this.listarProveedores(), this.cargarOpcionesProveedor()]);
    }
  }

  protected cerrarCatalogo(): void {
    void this.router.navigate(['/admin/compras'], { queryParams: { catalogo: null }, queryParamsHandling: 'merge' });
  }
}
