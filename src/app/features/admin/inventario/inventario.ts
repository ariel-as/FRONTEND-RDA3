import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { InventarioApi } from '../../../core/api/fase2.api';
import { lista, mensajeDe } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { ComboboxBusqueda, OpcionCombo } from '../../../shared/components/combobox-busqueda/combobox-busqueda';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { hoyGimnasio } from '../caja/caja.logic';
import {
  OPCIONES_ESTADO_LOTE, TIPOS_KARDEX, coincideEstado, cuerpoAjuste, cuerpoEntrada, errorAjuste, esFefo, estadoParaServidor,
  cantidadConSigno, movimientoVista, proximaCaducidad, puedeDarseDeBaja, situacionCaducidad, tipoInventarioTexto,
} from './inventario.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;
type Pestana = 'lotes' | 'kardex' | 'alertas' | 'productos';
type GrupoAlerta = 'porCaducar' | 'caducados' | 'sinStock';

const nombreDe = (x: unknown): string => String(x ?? '');
const dinero = (x: unknown): string => (x === null || x === undefined || x === '' ? '' : formatearPrecio(x));

/** `/admin/inventario` (admin-inventario.controller.js): lotes, kárdex, alertas, ajustes y recepción sin orden. */
@Component({
  selector: 'app-inventario',
  imports: [ReactiveFormsModule, PageHeader, Mensaje, TablaDatos, AccionesFila, InsigniaEstado, ComboboxBusqueda],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Lotes y kárdex" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Lotes y kárdex' }]">
      <p descripcion class="mb-0">Lotes por producto, movimientos del kárdex y alertas de caducidad y stock.</p>
      @if (puedeGestionar()) {
        <div accion class="d-flex flex-wrap gap-2">
          <button type="button" class="btn btn-outline-secondary" (click)="ajustar()"><i class="bi bi-sliders" aria-hidden="true"></i> Ajuste de inventario</button>
          <button type="button" class="btn btn-primary" (click)="recibir()"><i class="bi bi-box-arrow-in-down" aria-hidden="true"></i> Recibir mercadería</button>
        </div>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    @if (resumenAlertas()) {
      <app-mensaje tipo="advertencia" [texto]="resumenAlertas()" />
    }

    <ul class="nav nav-tabs mb-3" role="tablist" aria-label="Secciones del inventario">
      @for (p of pestanas; track p.id) {
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link" [class.active]="pestana() === p.id" role="tab" [id]="'tab-' + p.id" [attr.aria-selected]="pestana() === p.id" [attr.aria-controls]="'panel-' + p.id" (click)="pestana.set(p.id)">{{ p.texto }}</button>
        </li>
      }
    </ul>

    @if (pestana() === 'lotes') {
      <section id="panel-lotes" role="tabpanel" aria-labelledby="tab-lotes" class="card card-body mb-4">
        <h2 class="h5">Lotes</h2>
        <form class="row g-2 align-items-end mb-3" (submit)="$event.preventDefault(); filtrarLotes()">
          <div class="col-12 col-md-6 col-lg-3">
            <label class="form-label" for="lotes-tipo">Tipo de inventario</label>
            <select id="lotes-tipo" class="form-select" [value]="fTipo()" (change)="fTipo.set($any($event.target).value)">
              <option value="">Todos</option>
              <option value="FEFO">Con caducidad (FEFO)</option>
              <option value="FIFO">Sin caducidad (FIFO)</option>
            </select>
          </div>
          <div class="col-12 col-md-6 col-lg-3">
            <label class="form-label" for="lotes-producto">Producto</label>
            <select id="lotes-producto" class="form-select" (change)="fProducto.set($any($event.target).value)">
              <option value="" [selected]="fProducto() === ''">Todos</option>
              @for (p of productos(); track p['id']) {
                <option [value]="p['id']" [selected]="fProducto() === '' + p['id']">{{ p['nombre'] }} ({{ p['id'] }})</option>
              }
            </select>
          </div>
          <div class="col-12 col-md-6 col-lg-3">
            <label class="form-label" for="lotes-categoria">Categoría</label>
            <select id="lotes-categoria" class="form-select" (change)="fCategoria.set($any($event.target).value)">
              <option value="" [selected]="fCategoria() === ''">Todas</option>
              @for (c of categorias(); track c['id']) {
                <option [value]="c['id']" [selected]="fCategoria() === '' + c['id']">{{ c['descripcion'] ?? c['nombre'] ?? c['id'] }}</option>
              }
            </select>
          </div>
          <div class="col-12 col-md-6 col-lg-3">
            <label class="form-label" for="lotes-estado">Estado</label>
            <select id="lotes-estado" class="form-select" (change)="fEstado.set($any($event.target).value)">
              <option value="" [selected]="fEstado() === ''">Todos</option>
              @for (o of opcionesEstado; track o.valor) {
                <option [value]="o.valor" [selected]="fEstado() === o.valor">{{ o.texto }}</option>
              }
            </select>
          </div>
          @if (fTipo() === 'FEFO') {
            <div class="col-6 col-md-3">
              <label class="form-label" for="lotes-desde">Caduca desde</label>
              <input id="lotes-desde" type="date" class="form-control" [value]="fDesde()" (change)="fDesde.set($any($event.target).value)" />
            </div>
            <div class="col-6 col-md-3">
              <label class="form-label" for="lotes-hasta">Caduca hasta</label>
              <input id="lotes-hasta" type="date" class="form-control" [value]="fHasta()" (change)="fHasta.set($any($event.target).value)" />
            </div>
          }
          <div class="col-12 d-flex flex-wrap gap-3 align-items-center">
            <div class="form-check">
              <input id="lotes-caducar" class="form-check-input" type="checkbox" [checked]="fPorCaducar()" (change)="fPorCaducar.set($any($event.target).checked)" />
              <label class="form-check-label" for="lotes-caducar">Solo por caducar</label>
            </div>
            <div class="form-check">
              <input id="lotes-stock" class="form-check-input" type="checkbox" [checked]="fConStock()" (change)="fConStock.set($any($event.target).checked)" />
              <label class="form-check-label" for="lotes-stock">Solo con stock</label>
            </div>
            <button type="submit" class="btn btn-outline-primary">Filtrar</button>
            <button type="button" class="btn btn-outline-secondary" (click)="limpiarLotes()">Limpiar</button>
          </div>
        </form>
        <app-tabla-datos [columnas]="columnasLotes()" [filas]="lotesVista()" titulo="Lotes de productos" [cargando]="cargandoLotes()" [buscable]="false" vacioTitulo="No hay lotes con estos filtros" vacioMensaje="Quita algún filtro para ver más lotes.">
          <ng-template #celda let-l let-c="columna">
            @switch (c.clave) {
              @case ('estado') {
                <app-insignia-estado tipo="lote" [codigo]="l.estado" [extras]="{ cantidadDisponible: l.cantidadDisponible }" />
              }
              @case ('acciones') {
                <app-acciones-fila [acciones]="accionesLote(l)" (hecho)="recargarTodo()" />
              }
            }
          </ng-template>
        </app-tabla-datos>
      </section>
    }

    @if (pestana() === 'kardex') {
      <section id="panel-kardex" role="tabpanel" aria-labelledby="tab-kardex" class="card card-body mb-4">
        <h2 id="titulo-kardex" class="h5" tabindex="-1">Kárdex</h2>
        <div class="row g-2 align-items-start mb-3">
          <div class="col-12 col-md-6">
            <app-combobox-busqueda etiqueta="Producto" [opciones]="opcionesProductos()" [formControl]="productoKardex" [obligatorio]="true" ayuda="Elige un producto para ver sus movimientos." />
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label" for="kardex-tipo">Tipo de movimiento</label>
            <select id="kardex-tipo" class="form-select" (change)="tipoKardex.set($any($event.target).value)">
              <option value="" [selected]="tipoKardex() === ''">Todos</option>
              @for (t of tiposKardex; track t[0]) {
                <option [value]="t[0]" [selected]="tipoKardex() === t[0]">{{ t[1] }}</option>
              }
            </select>
          </div>
          <div class="col-12 col-md-auto pf-accion-campo">
            <button type="button" class="btn btn-outline-secondary" (click)="limpiarKardex()">Limpiar</button>
          </div>
        </div>
        <app-tabla-datos [columnas]="columnasKardex()" [filas]="kardexVista()" titulo="Kárdex del producto" [cargando]="cargandoKardex()" [buscable]="false" [vacioTitulo]="productoKardex.value ? 'Sin movimientos' : 'Elige un producto'" [vacioMensaje]="productoKardex.value ? 'Este producto no tiene movimientos con ese filtro.' : 'Aquí verás el kárdex del producto elegido.'">
          <ng-template #celda let-k let-c="columna">
            @switch (c.clave) {
              @case ('tipo') {
                @let m = movimiento(k);
                <div class="text-start pf-kardex-mov" [attr.title]="detalleKardex(k)">
                  <span class="badge pf-kardex-insignia" [class]="'pf-tono-' + m.tono"><i class="bi" [class]="'bi-' + m.icono" aria-hidden="true"></i> {{ m.texto }}</span>
                  @if (k['observacion']) {
                    <small class="d-block text-body-secondary mt-1 pf-kardex-obs">{{ k['observacion'] }}</small>
                  }
                </div>
              }
              @case ('cantidad') {
                @let q = cantidad(k);
                <span class="fw-semibold text-nowrap" [class.text-success]="q.sentido === 'entrada'" [class.text-danger]="q.sentido === 'salida'">
                  @if (q.sentido !== 'neutro') {
                    <i class="bi" [class]="q.sentido === 'entrada' ? 'bi-arrow-up-short' : 'bi-arrow-down-short'" aria-hidden="true"></i>
                    <span class="visually-hidden">{{ q.sentido === 'entrada' ? 'Entrada' : 'Salida' }}</span>
                  }{{ q.texto }}
                </span>
              }
            }
          </ng-template>
        </app-tabla-datos>
      </section>
    }

    @if (pestana() === 'alertas') {
      <section id="panel-alertas" role="tabpanel" aria-labelledby="tab-alertas" class="mb-4">
        @for (g of gruposAlerta; track g.clave) {
          <div class="card card-body mb-3" [id]="'alerta-' + g.clave">
            <h2 class="h6">{{ g.titulo }} <span class="badge text-bg-secondary">{{ filasAlerta(g.clave).length }}</span></h2>
            <app-tabla-datos [columnas]="columnasAlerta(g.clave)" [filas]="filasAlerta(g.clave)" [titulo]="g.titulo" [buscable]="false" [tamPagina]="5" vacioTitulo="Sin alertas" vacioMensaje="No hay nada pendiente en este grupo.">
              <ng-template #celda let-f let-c="columna">
                @if (c.clave === 'acciones') {
                  <app-acciones-fila [acciones]="accionesAlerta(f, g.clave)" (hecho)="recargarTodo()" />
                }
              </ng-template>
            </app-tabla-datos>
          </div>
        }
      </section>
    }

    @if (pestana() === 'productos') {
      <section id="panel-productos" role="tabpanel" aria-labelledby="tab-productos" class="card card-body mb-4">
        <div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-2">
          <h2 class="h5 mb-0">Stock por producto</h2>
          <div>
            <label class="form-label" for="orden-productos">Ordenar por</label>
            <select id="orden-productos" class="form-select" (change)="ordenProductos.set($any($event.target).value)">
              <option value="caducidad" [selected]="ordenProductos() === 'caducidad'">Próxima caducidad</option>
              <option value="nombre" [selected]="ordenProductos() === 'nombre'">Nombre</option>
            </select>
          </div>
        </div>
        <app-tabla-datos [columnas]="columnasProductos" [filas]="productosOrdenados()" titulo="Productos del inventario" [cargando]="cargandoProductos()" vacioTitulo="No hay productos">
          <ng-template #celda let-p let-c="columna">
            @if (c.clave === 'estado') {
              <app-insignia-estado tipo="producto" [codigo]="p.estado" />
            }
          </ng-template>
        </app-tabla-datos>
      </section>
    }
  `,
})
export class Inventario implements OnInit {
  private readonly api = inject(InventarioApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly pestanas: { id: Pestana; texto: string }[] = [
    { id: 'lotes', texto: 'Lotes' },
    { id: 'kardex', texto: 'Kárdex' },
    { id: 'alertas', texto: 'Alertas' },
    { id: 'productos', texto: 'Stock por producto' },
  ];
  protected readonly opcionesEstado = OPCIONES_ESTADO_LOTE;
  protected readonly tiposKardex = Object.entries(TIPOS_KARDEX);
  protected readonly movimiento = (k: Fila) => movimientoVista(k['tipo']);
  protected readonly cantidad = (k: Fila) => cantidadConSigno(k);
  protected readonly gruposAlerta: { clave: GrupoAlerta; titulo: string }[] = [
    { clave: 'porCaducar', titulo: 'Lotes por caducar' },
    { clave: 'caducados', titulo: 'Caducados con unidades' },
    { clave: 'sinStock', titulo: 'Sin stock o en stock mínimo' },
  ];

  protected readonly puedeGestionar = computed(() => this.permisos.puede('inventario:gestionar'));
  protected readonly verCostos = computed(() => this.permisos.puede(['inventario:gestionar', 'compras', 'reportes:todos']));
  private readonly hoy = hoyGimnasio();

  protected readonly pestana = signal<Pestana>('lotes');
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly productos = signal<Fila[]>([]);
  protected readonly categorias = signal<Fila[]>([]);
  protected readonly lotesConStock = signal<Fila[]>([]);

  protected readonly fTipo = signal('');
  protected readonly fProducto = signal('');
  protected readonly fCategoria = signal('');
  protected readonly fEstado = signal('');
  protected readonly fDesde = signal('');
  protected readonly fHasta = signal('');
  protected readonly fPorCaducar = signal(false);
  protected readonly fConStock = signal(false);
  private readonly lotes = signal<Fila[]>([]);
  protected readonly cargandoLotes = signal(false);
  protected readonly lotesVista = computed(() => this.lotes().filter((l) => coincideEstado(l, this.fEstado())));

  protected readonly productoKardex = new FormControl('', { nonNullable: true });
  protected readonly tipoKardex = signal('');
  private readonly kardex = signal<Fila[]>([]);
  protected readonly cargandoKardex = signal(false);
  protected readonly kardexVista = computed(() => this.kardex().filter((k) => !this.tipoKardex() || k['tipo'] === this.tipoKardex()));

  private readonly alertas = signal<Record<GrupoAlerta, Fila[]>>({ porCaducar: [], caducados: [], sinStock: [] });
  protected readonly resumenAlertas = computed(() => {
    const a = this.alertas();
    const partes = [
      a.porCaducar.length ? `${a.porCaducar.length} lotes por caducar` : '',
      a.caducados.length ? `${a.caducados.length} caducados con unidades` : '',
      a.sinStock.length ? `${a.sinStock.length} sin stock o en stock mínimo` : '',
    ].filter(Boolean);
    return partes.length ? `Alertas: ${partes.join(' · ')}.` : '';
  });

  protected readonly ordenProductos = signal('caducidad');
  protected readonly cargandoProductos = signal(false);
  protected readonly opcionesProductos = computed<OpcionCombo[]>(() => this.productos().map((p) => ({ valor: String(p['id']), texto: nombreDe(p['nombre']), detalle: String(p['id']) })));
  protected readonly productosOrdenados = computed(() => {
    const lotes = this.lotesConStock();
    const filas = this.productos().map((p) => ({ ...p, __cad: nombreDe(p['proximaCaducidad']).slice(0, 10) || proximaCaducidad(p['id'], lotes) || '' }));
    const porNombre = (a: Fila, b: Fila): number => nombreDe(a['nombre']).localeCompare(nombreDe(b['nombre']), 'es');
    return this.ordenProductos() === 'nombre' ? filas.sort(porNombre) : filas.sort((a, b) => (a.__cad || '9999').localeCompare(b.__cad || '9999') || porNombre(a, b));
  });

  protected readonly columnasLotes = computed<ColumnaTabla<Fila>[]>(() => [
    { clave: 'id', titulo: 'Lote', valor: (l) => nombreDe(l['id']) },
    { clave: 'producto', titulo: 'Producto', valor: (l) => this.nombreProducto(l) },
    { clave: 'tipo', titulo: 'Tipo', valor: (l) => tipoInventarioTexto(l, this.productos().find((x) => String(x['id']) === String(l['productoId']))) },
    { clave: 'fechaIngreso', titulo: 'Ingreso', valor: (l) => fechaLocal(l['fechaIngreso']) },
    { clave: 'fechaCaducidad', titulo: 'Caducidad', valor: (l) => (l['fechaCaducidad'] ? fechaLocal(l['fechaCaducidad']) : 'No caduca') },
    { clave: 'situacion', titulo: 'Situación', valor: (l) => situacionCaducidad(l['fechaCaducidad'], this.hoy) },
    { clave: 'disponible', titulo: 'Disponible', valor: (l) => `${l['cantidadDisponible'] ?? ''} de ${l['cantidadInicial'] ?? ''}` },
    ...(this.verCostos() ? [{ clave: 'costoUnit', titulo: 'Costo unitario', clase: 'text-end', valor: (l: Fila) => dinero(l['costoUnit']) }] : []),
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ]);

  /** Siete columnas como máximo para entrar en 1280 px sin scroll; el resto del detalle va en el tooltip del movimiento. */
  protected readonly columnasKardex = computed<ColumnaTabla<Fila>[]>(() => [
    { clave: 'fecha', titulo: 'Fecha', valor: (k) => fechaLocal(k['fecha']) },
    { clave: 'tipo', titulo: 'Movimiento', plantilla: true },
    { clave: 'lote', titulo: 'Lote', valor: (k) => nombreDe(k['loteProductoId']) },
    { clave: 'cantidad', titulo: 'Cantidad', clase: 'text-end', plantilla: true },
    { clave: 'saldoCantidad', titulo: 'Saldo', clase: 'text-end', valor: (k) => nombreDe(k['saldoCantidad']) },
    ...(this.verCostos()
      ? [
          { clave: 'costoPromedio', titulo: 'Costo prom.', clase: 'text-end', valor: (k: Fila) => dinero(k['costoPromedio']) },
          { clave: 'saldoValor', titulo: 'Saldo valor', clase: 'text-end', valor: (k: Fila) => dinero(k['saldoValor']) },
        ]
      : []),
  ]);

  /** Detalle completo del movimiento (tooltip): nombre, lote, costo unitario y observación. */
  protected detalleKardex(k: Fila): string {
    const partes = [movimientoVista(k['tipo']).texto, k['loteProductoId'] ? `Lote ${nombreDe(k['loteProductoId'])}` : '', this.verCostos() && k['costoUnit'] !== undefined && k['costoUnit'] !== null ? `Costo unitario ${dinero(k['costoUnit'])}` : '', nombreDe(k['observacion'])];
    return partes.filter(Boolean).join(' · ');
  }

  protected readonly columnasProductos: ColumnaTabla<Fila>[] = [
    { clave: 'nombre', titulo: 'Producto', valor: (p) => nombreDe(p['nombre']) },
    { clave: 'tipo', titulo: 'Tipo', valor: (p) => (esFefo(p) ? 'FEFO' : 'FIFO') },
    { clave: 'categoria', titulo: 'Categoría', valor: (p) => nombreDe((p['categoria'] as Fila | undefined)?.['descripcion'] ?? p['categoria'] ?? p['categoriaId']) },
    { clave: 'stock', titulo: 'Stock', valor: (p) => this.stockTexto(p) },
    { clave: 'caducidad', titulo: 'Próxima caducidad', valor: (p) => (p['__cad'] ? `${fechaLocal(p['__cad'])} · ${situacionCaducidad(p['__cad'], this.hoy)}` : 'No caduca') },
    { clave: 'estado', titulo: 'Estado', plantilla: true },
  ];

  ngOnInit(): void {
    const q = this.ruta.snapshot.queryParamMap;
    if (q.get('estado')) this.fEstado.set(q.get('estado') ?? '');
    if (q.get('productoId')) this.fProducto.set(q.get('productoId') ?? '');
    if (q.get('alerta')) this.pestana.set('alertas');
    const p = q.get('pestana');
    if (p === 'kardex' || p === 'alertas' || p === 'productos' || p === 'lotes') this.pestana.set(p);
    this.productoKardex.valueChanges.subscribe(() => void this.cargarKardex());
    void this.cargarBase();
  }

  private async cargarBase(): Promise<void> {
    this.cargandoProductos.set(true);
    try {
      const [r, c, l] = await Promise.all([
        firstValueFrom(this.admin.productos({ limit: 100, orden: 'caducidad' })),
        firstValueFrom(this.admin.categorias()).catch(() => []),
        firstValueFrom(this.api.lotes({ conStock: 'S', limit: 100 })).catch(() => []),
      ]);
      this.productos.set(lista<Fila>(r as never));
      this.categorias.set(lista<Fila>(c as never));
      this.lotesConStock.set(lista<Fila>(l as never));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los productos.'));
    } finally {
      this.cargandoProductos.set(false);
    }
    await Promise.all([this.cargarLotes(), this.cargarAlertas()]);
  }

  protected recargarTodo(): void {
    void this.cargarBase();
    void this.cargarKardex();
  }

  private nombreProducto(l: Fila): string {
    const p = l['producto'];
    const propio = typeof p === 'object' && p ? nombreDe((p as Fila)['nombre']) : nombreDe(p);
    return propio || nombreDe(this.productos().find((x) => String(x['id']) === String(l['productoId']))?.['nombre']) || nombreDe(l['productoId']);
  }

  private stockTexto(p: Fila): string {
    const stock = Number(p['stock'] ?? p['cantidadDisponible'] ?? 0);
    const minimo = Number(p['stockMin'] ?? p['stock_min'] ?? 0);
    if (p['stockVendible'] !== undefined && p['stockVendible'] !== null && Number(p['stockVendible']) !== stock) return `Stock ${stock} (vendible ${Number(p['stockVendible'])}) · hay caducados pendientes de baja`;
    if (stock <= 0) return 'Sin stock';
    return minimo > 0 && stock <= minimo ? `${stock} · Stock mínimo` : String(stock);
  }

  // ---- Lotes ----
  protected async cargarLotes(): Promise<void> {
    this.cargandoLotes.set(true);
    const p: Record<string, string | number> = { limit: 100 };
    const poner = (k: string, v: string): void => {
      if (v) p[k] = v;
    };
    poner('metodoSalida', this.fTipo());
    poner('productoId', this.fProducto());
    poner('categoriaId', this.fCategoria());
    poner('estado', estadoParaServidor(this.fEstado()));
    if (this.fTipo() === 'FEFO') {
      poner('caducaDesde', this.fDesde());
      poner('caducaHasta', this.fHasta());
    }
    if (this.fPorCaducar()) p['porCaducar'] = 'S';
    if (this.fConStock()) p['conStock'] = 'S';
    try {
      const filas = lista<Fila>((await firstValueFrom(this.api.lotes(p))) as never);
      this.lotes.set(filas.sort((a, b) => nombreDe(a['fechaCaducidad'] || '9999').localeCompare(nombreDe(b['fechaCaducidad'] || '9999')) || this.nombreProducto(a).localeCompare(this.nombreProducto(b), 'es')));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los lotes.'));
    } finally {
      this.cargandoLotes.set(false);
    }
  }
  protected filtrarLotes(): void {
    void this.cargarLotes();
  }
  protected limpiarLotes(): void {
    [this.fTipo, this.fProducto, this.fCategoria, this.fEstado, this.fDesde, this.fHasta].forEach((s) => s.set(''));
    this.fPorCaducar.set(false);
    this.fConStock.set(false);
    void this.cargarLotes();
  }

  protected accionesLote(l: Fila): AccionFila[] {
    const id = nombreDe(l['id']);
    const bloqueado = l['estado'] === 'B';
    const verbo = bloqueado ? 'Desbloquear' : 'Bloquear';
    const bloqueo: AccionFila = {
      texto: verbo,
      permiso: 'inventario:gestionar',
      etiqueta: `${verbo} el lote ${id}`,
      confirmar: { titulo: `${verbo} el lote ${id}`, mensaje: bloqueado ? 'El lote volverá a usarse en las ventas.' : 'El lote no se usará en las ventas mientras esté bloqueado.', textoConfirmar: verbo },
      ejecutar: async () => {
        await firstValueFrom(this.api.bloqueo(id, !bloqueado));
        return 'Estado del lote actualizado.';
      },
    };
    return [
      { texto: 'Ver kárdex', etiqueta: `Ver kárdex del lote ${id}`, ejecutar: () => this.verKardex(nombreDe(l['productoId'])) },
      ...(l['estado'] !== 'C' ? [bloqueo] : []),
      ...(puedeDarseDeBaja(l, this.hoy) && this.permisos.esAdm() ? [this.accionBaja(l)] : []),
    ];
  }

  /** Baja por caducidad (tipo CAD): solo ADM, con observación y confirmación con resumen. */
  private accionBaja(l: Fila): AccionFila {
    const id = nombreDe(l['id']);
    return {
      texto: 'Dar de baja',
      permiso: 'inventario:gestionar',
      peligro: true,
      etiqueta: `Dar de baja el lote ${id}`,
      ejecutar: () =>
        this.formularios.formulario({
          titulo: `Dar de baja el lote ${id}`,
          mensaje: `Salen ${l['cantidadDisponible']} unidades de ${this.nombreProducto(l)} y se registra en el kárdex (baja por caducidad). No se puede deshacer.`,
          peligro: true,
          textoConfirmar: 'Dar de baja',
          campos: [{ nombre: 'observacion', etiqueta: 'Observación', tipo: 'textarea', requerido: true, maxlength: 200 }],
          alConfirmar: (v) => firstValueFrom(this.api.baja(id, String(v['observacion']))),
          exito: 'Lote dado de baja por caducidad.',
        }),
    };
  }

  // ---- Kárdex ----
  /** «Ver kárdex»: filtra por el producto, abre la pestaña y lleva el foco al título de la tabla. */
  protected verKardex(productoId: string): void {
    if (!productoId) return;
    this.pestana.set('kardex');
    if (this.productoKardex.value === productoId) void this.cargarKardex();
    else this.productoKardex.setValue(productoId);
    setTimeout(() => {
      const titulo = document.getElementById('titulo-kardex');
      if (!titulo) return;
      const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      titulo.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
      titulo.focus({ preventScroll: true });
    }, 50);
  }

  private readonly peticionesKardex = new UltimaPeticion();
  private async cargarKardex(): Promise<void> {
    const id = this.productoKardex.value;
    const vigente = this.peticionesKardex.nueva();
    if (!id) {
      this.kardex.set([]);
      this.cargandoKardex.set(false);
      return;
    }
    this.cargandoKardex.set(true);
    try {
      const r = await firstValueFrom(this.api.kardex(id, { limit: 100 }));
      if (!vigente()) return;
      this.kardex.set(lista<Fila>(r as never));
    } catch (e) {
      if (!vigente()) return;
      this.kardex.set([]);
      this.error.set(mensajeDe(e, 'No se pudo cargar el kárdex.'));
    } finally {
      if (vigente()) this.cargandoKardex.set(false);
    }
  }
  protected limpiarKardex(): void {
    this.tipoKardex.set('');
    this.productoKardex.setValue('');
  }

  // ---- Alertas ----
  private async cargarAlertas(): Promise<void> {
    try {
      const r = (await firstValueFrom(this.api.alertas())) as { data?: Record<string, unknown> } | Record<string, unknown>;
      const d = ((r as { data?: Record<string, unknown> }).data ?? r) as Record<string, unknown>;
      const l = (x: unknown): Fila[] => lista<Fila>(x as never);
      this.alertas.set({ porCaducar: l(d['porCaducar']), caducados: l(d['caducadosConUnidades']), sinStock: l(d['sinStockYMinimo']) });
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar las alertas.'));
    }
  }
  protected filasAlerta(g: GrupoAlerta): Fila[] {
    return this.alertas()[g];
  }
  protected columnasAlerta(g: GrupoAlerta): ColumnaTabla<Fila>[] {
    if (g === 'sinStock') {
      return [
        { clave: 'nombre', titulo: 'Producto', valor: (p) => nombreDe(p['nombre'] ?? p['productoId']) },
        { clave: 'id', titulo: 'Código', valor: (p) => nombreDe(p['id'] ?? p['productoId']) },
        { clave: 'stock', titulo: 'Stock / mínimo', valor: (p) => `${p['stock'] ?? p['cantidadDisponible'] ?? 0} / ${p['stockMin'] ?? p['stock_min'] ?? 0}` },
        { clave: 'situacion', titulo: 'Situación', valor: (p) => (Number(p['stock'] ?? 0) <= 0 ? 'Sin stock' : 'Stock mínimo') },
        { clave: 'acciones', titulo: 'Acciones', plantilla: true },
      ];
    }
    return [
      { clave: 'id', titulo: 'Lote', valor: (l) => nombreDe(l['id']) },
      { clave: 'producto', titulo: 'Producto', valor: (l) => this.nombreProducto(l) },
      { clave: 'cantidad', titulo: 'Cantidad', valor: (l) => nombreDe(l['cantidadDisponible'] ?? l['stock']) },
      { clave: 'caducidad', titulo: 'Caducidad', valor: (l) => fechaLocal(l['fechaCaducidad']) },
      { clave: 'situacion', titulo: 'Situación', valor: (l) => situacionCaducidad(l['fechaCaducidad'], this.hoy, l['diasParaCaducar']) },
      { clave: 'acciones', titulo: 'Acciones', plantilla: true },
    ];
  }
  protected accionesAlerta(f: Fila, g: GrupoAlerta): AccionFila[] {
    if (g === 'sinStock') {
      const id = nombreDe(f['id'] ?? f['productoId']);
      return [
        { texto: 'Recibir mercadería', permiso: 'inventario:gestionar', etiqueta: `Recibir mercadería de ${nombreDe(f['nombre'])}`, ejecutar: () => this.recibir(id) },
        { texto: 'Ver kárdex', etiqueta: `Ver kárdex de ${nombreDe(f['nombre'])}`, ejecutar: () => this.verKardex(id) },
      ];
    }
    return this.accionesLote(f);
  }

  // ---- Recibir y ajustar ----
  protected recibir(productoId = ''): Promise<string | null> {
    return this.formularios
      .formulario({
        titulo: 'Recibir mercadería sin orden',
        mensaje: 'Para mercadería que llegó sin orden de compra. Si hay orden, recíbela desde Compras.',
        textoConfirmar: 'Registrar ingreso',
        campos: [
          { nombre: 'productoId', etiqueta: 'Producto', tipo: 'select', requerido: true, buscable: true, valor: productoId, opciones: this.productos().map((p) => ({ valor: String(p['id']), texto: `${p['nombre']} (${p['id']})` })) },
          { nombre: 'cantidad', etiqueta: 'Cantidad', tipo: 'number', paso: '1', min: 1, requerido: true, inputmode: 'numeric' },
          { nombre: 'costoUnit', etiqueta: 'Costo unitario', tipo: 'number', min: 0, paso: '0.01', requerido: true, inputmode: 'decimal', ayuda: 'Lo que pagó el gimnasio por unidad, sin IVA.' },
          { nombre: 'fechaCaducidad', etiqueta: 'Fecha de caducidad (si el producto la controla)', tipo: 'date' },
          { nombre: 'numFabricante', etiqueta: 'Lote del fabricante', maxlength: 30, ayuda: 'Código impreso en el envase, por ejemplo L2405A (opcional).' },
          { nombre: 'observacion', etiqueta: 'Observación', tipo: 'textarea', maxlength: 200, ayuda: 'Ejemplo: llegaron 24, se reciben 23 (1 rota).' },
        ],
        alConfirmar: (v) => firstValueFrom(this.api.recibir(cuerpoEntrada(v))),
        exito: 'Mercadería registrada.',
      })
      .then((m) => this.terminar(m));
  }

  protected ajustar(): Promise<string | null> {
    const producto = (v: Record<string, unknown>): Registro | undefined => this.productos().find((p) => String(p['id']) === String(v['productoId']));
    return this.formularios
      .formulario({
        titulo: 'Ajuste de inventario',
        mensaje: 'Cantidad positiva para sumar y negativa para restar. NO es para registrar compras: la mercadería nueva se recibe con «Recibir mercadería» o desde una orden de compra. El ajuste es para correcciones (dañados, perdidos, no contados o bonificaciones).',
        textoConfirmar: 'Registrar ajuste',
        campos: [
          { nombre: 'productoId', etiqueta: 'Producto', tipo: 'select', requerido: true, buscable: true, opciones: this.productos().map((p) => ({ valor: String(p['id']), texto: `${p['nombre']} (${p['id']})` })) },
          { nombre: 'cantidad', etiqueta: 'Cantidad (+ o −)', tipo: 'number', paso: '1', requerido: true, inputmode: 'numeric' },
          { nombre: 'fechaCaducidad', etiqueta: 'Fecha de caducidad del lote', tipo: 'date', ayuda: 'Obligatoria solo si entra un lote de un producto que caduca.' },
          { nombre: 'costoUnit', etiqueta: 'Costo unitario (opcional)', tipo: 'number', min: 0, paso: '0.01', inputmode: 'decimal' },
          { nombre: 'observacion', etiqueta: 'Motivo / observación', tipo: 'textarea', requerido: true, maxlength: 200, ayuda: 'Ejemplo: 1 unidad en mal estado, envase roto.' },
        ],
        validarExtra: (v) => errorAjuste(v, producto(v), this.hoy)?.mensaje ?? null,
        alConfirmar: (v) => firstValueFrom(this.api.ajustar(cuerpoAjuste(v, producto(v)))),
        exito: 'Ajuste registrado.',
      })
      .then((m) => this.terminar(m));
  }

  private terminar(m: string | null): string | null {
    if (m) {
      this.exito.set(m);
      this.recargarTodo();
    }
    return m;
  }
}
