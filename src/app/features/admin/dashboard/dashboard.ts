import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { lista, mensajeDe } from '../../../core/models/api.models';
import { MenuService } from '../../../core/services/menu.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { SesionService } from '../../../core/services/sesion.service';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { INDICADORES_ROL, DashboardService, normalizarAlertas, textoAlertas } from './dashboard.service';
import { VentasSemana, rangoSemana, ventasSemana as armarVentasSemana } from './ventas-semana';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';


interface Tarjeta {
  titulo: string;
  valor: string | number;
  ruta: string;
  params?: Record<string, string>;
  fragmento?: string;
}

interface PedidoReciente {
  id: string | number;
  usuario?: { login?: string };
  userId?: string;
  createdAt?: string;
  estado?: string;
  estadoNombre?: string;
  total?: number | string;
}

const ICONOS_KPI: [RegExp, string][] = [
  [/aforo/i, 'bi-people-fill'],
  [/caja|cuadre/i, 'bi-safe'],
  [/pedido/i, 'bi-bag-check'],
  [/inscrip|plan/i, 'bi-person-plus'],
  [/factura/i, 'bi-receipt'],
  [/rutina/i, 'bi-clipboard-pulse'],
  [/producto/i, 'bi-box-seam'],
  [/stock/i, 'bi-exclamation-triangle'],
  [/cliente/i, 'bi-people'],
  [/mensaje/i, 'bi-chat-dots'],
];

/** Ícono de una tarjeta de indicador según su título. */
export function iconoIndicador(titulo: string): string {
  return ICONOS_KPI.find(([r]) => r.test(titulo))?.[1] ?? 'bi-graph-up';
}

/** `/admin`: indicadores del rol, resumen, alertas de inventario, pedidos recientes y accesos rápidos. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, CurrencyPipe, PageHeader, Mensaje, BotonAccion, InsigniaEstado, EstadoVacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .indicador { text-decoration: none; color: inherit; transition: border-color .15s ease, transform .15s ease; }
    .indicador:hover { border-color: var(--color-borde); transform: translateY(-2px); }
    .valor { font-size: 2rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
    .icono-kpi { display: inline-flex; align-items: center; justify-content: center; width: 2.25rem; height: 2.25rem; border-radius: .75rem; background: var(--color-superficie-2); font-size: 1.1rem; }
    .acceso { display: flex; flex-direction: column; align-items: flex-start; gap: .5rem; min-width: 9.5rem; padding: 1rem; border-radius: 12px; text-align: left; font-weight: 600; }
    .acceso .bi { font-size: 1.4rem; }
    .pf-grafico-semana li { display: grid; grid-template-columns: 5.5rem 1fr auto; align-items: center; gap: .75rem; padding: .3rem 0; }
    .pf-grafico-semana .dia { font-weight: 600; font-size: .9rem; }
    .pf-grafico-semana .pista { display: block; height: 1.1rem; border-radius: .35rem; background: var(--color-superficie-2); overflow: hidden; }
    .pf-grafico-semana .barra { display: block; height: 100%; min-width: 2px; background: var(--color-accion-primaria); border-right: 2px solid var(--color-texto); }
    .pf-grafico-semana .monto { font-variant-numeric: tabular-nums; text-align: right; min-width: 6.5rem; }
    @media (forced-colors: active) { .pf-grafico-semana .barra { background: CanvasText; } }
    /* Rejilla de accesos: todas las tarjetas del mismo ancho (2 columnas en móvil). */
    .pf-accesos { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: .5rem; }
    .pf-accesos .acceso { min-width: 0; }
    @media (prefers-reduced-motion: reduce) { .indicador { transition: none; } .indicador:hover { transform: none; } }
  `,
  template: `
    <app-page-header titulo="Dashboard" />
    <app-mensaje tipo="error" [texto]="error()" />

    @if (accesos().length) {
      <section class="mb-4" aria-labelledby="titulo-rapidos">
        <h2 id="titulo-rapidos" class="h5">Accesos rápidos</h2>
        <div class="pf-accesos">
          @for (a of accesos(); track a.texto) {
            <a class="btn btn-outline-secondary acceso" [routerLink]="a.enlace.ruta" [queryParams]="a.enlace.params" [fragment]="a.enlace.fragmento">
              <i class="bi" [class]="'bi-' + a.icono" aria-hidden="true"></i> {{ a.texto }}
            </a>
          }
        </div>
      </section>
    }

    @if (indicadoresRol().length || cargandoRol()) {
      <section class="mb-4" aria-labelledby="titulo-mi-rol" [attr.aria-busy]="cargandoRol()">
        <h2 id="titulo-mi-rol" class="h5">Indicadores de tu rol</h2>
        <div class="row g-3">
          @for (t of indicadoresRol(); track t.titulo) {
            <div class="col-6 col-lg-3">
              <div class="card h-100"><div class="card-body">
                <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
                  <p class="small text-body-secondary mb-0">{{ t.titulo }}</p>
                  <span class="icono-kpi" aria-hidden="true"><i class="bi" [class]="icono(t.titulo)"></i></span>
                </div>
                <p class="valor mb-1">{{ t.valor }}</p>
                <a class="small" [routerLink]="t.ruta" [queryParams]="t.params" [fragment]="t.fragmento">Ver detalle<span class="visually-hidden">: {{ t.titulo }}</span></a>
              </div></div>
            </div>
          } @empty {
            <div class="col-12"><span class="pf-skeleton"></span></div>
          }
        </div>
      </section>
    }

    @if (puedeMarcar()) {
      <section class="mb-4" aria-labelledby="titulo-asistencia">
        <div class="card"><div class="card-body">
          <h2 id="titulo-asistencia" class="h5">Mi asistencia</h2>
          <div class="d-flex flex-wrap gap-2">
            <app-boton-accion [cargando]="marcando() === 'entrada'" [deshabilitado]="marcando() !== ''" icono="box-arrow-in-right" (pulsado)="marcar('entrada')">Marcar entrada</app-boton-accion>
            <app-boton-accion tipo="secundario" [cargando]="marcando() === 'salida'" [deshabilitado]="marcando() !== ''" icono="box-arrow-right" (pulsado)="marcar('salida')">Marcar salida</app-boton-accion>
          </div>
          <app-mensaje [tipo]="resultadoAsistencia().tipo" [texto]="resultadoAsistencia().texto" />
        </div></div>
      </section>
    }

    @if (puedeVentas()) {
      <section class="card card-body mb-4" aria-labelledby="titulo-ventas-semana" [attr.aria-busy]="cargandoVentas()">
        <div class="d-flex flex-wrap justify-content-between align-items-baseline gap-2">
          <h2 id="titulo-ventas-semana" class="h5 mb-0">Ventas de los últimos 7 días</h2>
          @if (ventasSemana(); as v) {
            @if (v.ventas || v.total) {
              <p class="mb-0 small text-body-secondary">Total: <strong class="text-body">{{ v.total | currency: 'USD' }}</strong> · {{ v.ventas }} {{ v.ventas === 1 ? 'venta' : 'ventas' }}</p>
            }
          }
        </div>
        @if (cargandoVentas()) {
          <div class="mt-3" role="status">
            @for (i of [1, 2, 3, 4, 5, 6, 7]; track i) {<span class="pf-skeleton mb-2"></span>}
            <span class="visually-hidden">Cargando ventas…</span>
          </div>
        } @else if (errorVentas()) {
          <app-mensaje tipo="error" [texto]="errorVentas()" />
        } @else if (ventasSemana(); as v) {
          @if (!v.ventas && !v.total) {
            <app-estado-vacio titulo="Sin ventas en los últimos 7 días" mensaje="Cuando registres ventas en mostrador o web aparecerán aquí." icono="bar-chart">
              <a routerLink="/admin/ventas" class="btn btn-outline-secondary"><i class="bi bi-cart" aria-hidden="true"></i> Ir a ventas</a>
            </app-estado-vacio>
          } @else {
            <figure class="mt-3 mb-0" aria-labelledby="titulo-ventas-semana">
              <figcaption class="visually-hidden">Total vendido por día, con el monto escrito junto a cada barra.</figcaption>
              <ul class="list-unstyled mb-0 pf-grafico-semana">
                @for (d of v.dias; track d.fecha) {
                  <li>
                    <span class="dia">{{ d.etiqueta }}</span>
                    <span class="pista" aria-hidden="true"><span class="barra" [style.width.%]="d.pct"></span></span>
                    <span class="monto">{{ d.total | currency: 'USD' }} <span class="small text-body-secondary">· {{ d.ventas }}</span></span>
                  </li>
                }
              </ul>
              <p class="small text-body-secondary mt-2 mb-0">El número tras el punto es la cantidad de ventas del día (local y web). <a routerLink="/admin/reportes">Ver reportes</a></p>
            </figure>
          }
        }
      </section>
    }

    @if (puedeResumen()) {
      <section class="mb-4" aria-labelledby="titulo-indicadores" [attr.aria-busy]="cargando()">
        <h2 id="titulo-indicadores" class="h5">Resumen del gimnasio</h2>
        <div class="row g-3">
          @for (t of tarjetas(); track t.titulo) {
            <div class="col-6 col-lg-4 col-xl-2">
              <a class="card h-100 indicador" [routerLink]="t.ruta" [queryParams]="t.params">
                <div class="card-body">
                  <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
                    <p class="small text-body-secondary mb-0">{{ t.titulo }}</p>
                    <span class="icono-kpi" aria-hidden="true"><i class="bi" [class]="icono(t.titulo)"></i></span>
                  </div>
                  <p class="valor mb-0">{{ cargando() ? '…' : t.valor }}</p>
                </div>
              </a>
            </div>
          }
        </div>
      </section>

      <section class="mb-4" aria-labelledby="titulo-alertas">
        <div class="card"><div class="card-body">
          <h2 id="titulo-alertas" class="h5">Alertas de inventario</h2>
          <app-mensaje tipo="advertencia" [texto]="avisoAlertas()" />
          <app-mensaje tipo="error" [texto]="errorAlertas()" />
          <div class="row g-2">
            <div class="col-6 col-lg-4"><a class="d-block p-2 rounded border" routerLink="/admin/inventario"><span class="small d-block">Lotes por caducar</span><strong class="h4 mb-0">{{ alertas().porCaducar }}</strong></a></div>
            <div class="col-6 col-lg-4"><a class="d-block p-2 rounded border" routerLink="/admin/inventario"><span class="small d-block">Caducados con unidades</span><strong class="h4 mb-0">{{ alertas().caducados }}</strong></a></div>
            <div class="col-12 col-sm-6 col-lg-4"><a class="d-block p-2 rounded border" routerLink="/admin/inventario"><span class="small d-block">Sin stock o stock mínimo</span>
<strong class="h4 mb-0">{{ alertas().sinStock }}</strong></a></div>
          </div>
        </div></div>
      </section>

      @if (puedePedidos()) {
        <section class="mb-4" aria-labelledby="titulo-recientes">
          <div class="card"><div class="card-body">
            <h2 id="titulo-recientes" class="h5">Pedidos recientes</h2>
            <div class="table-responsive">
              <table class="table align-middle">
                <caption class="visually-hidden">Pedidos recientes</caption>
                <thead><tr><th scope="col">Pedido</th><th scope="col">Cliente</th><th scope="col">Fecha</th><th scope="col">Estado</th><th scope="col" class="text-end">Total</th></tr></thead>
                <tbody>
                  @for (p of pedidos(); track p.id) {
                    <tr>
                      <th scope="row">{{ p.id }}</th>
                      <td>{{ p.usuario?.login || p.userId || '' }}</td>
                      <td>{{ p.createdAt | date: 'dd/MM/yyyy' }}</td>
                      <td><app-insignia-estado tipo="pedido" [codigo]="p.estado" [extras]="{ texto: p.estadoNombre }" /></td>
                      <td class="text-end">{{ p.total | currency: 'USD' }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="text-center text-body-secondary">No hay pedidos recientes.</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <a class="btn btn-outline-primary btn-sm" routerLink="/admin/pedidos">Ir a pedidos</a>
          </div></div>
        </section>
      }
    }

    <section aria-labelledby="titulo-accesos">
      <div class="card"><div class="card-body">
        <h2 id="titulo-accesos" class="h5">Todas tus pantallas</h2>
        <div class="row g-3">
          @for (g of grupos(); track g.grupo) {
            <div class="col-12 col-md-6 col-xl-4">
              <h3 class="h6">{{ g.grupo }}</h3>
              <ul class="list-unstyled mb-0">
                @for (e of g.entradas; track e.texto) {
                  <li><a class="d-inline-block py-1" [routerLink]="menu.enlace(e).ruta" [queryParams]="menu.enlace(e).params" [fragment]="e.fragmento">{{ e.texto }}</a></li>
                }
              </ul>
            </div>
          } @empty {
            <p class="mb-0 text-body-secondary">Todavía no tienes pantallas asignadas.</p>
          }
        </div>
      </div></div>
    </section>
  `,
})
export class Dashboard implements OnInit {
  protected icono(titulo: string): string {
    return iconoIndicador(titulo);
  }

  protected readonly menu = inject(MenuService);
  private readonly permisos = inject(PermisosService);
  private readonly sesion = inject(SesionService);
  private readonly datos = inject(DashboardService);

  protected readonly error = signal('');
  protected readonly cargando = signal(false);
  protected readonly cargandoRol = signal(false);
  protected readonly indicadoresRol = signal<Tarjeta[]>([]);
  protected readonly resumen = signal<Record<string, unknown>>({});
  protected readonly alertas = signal(normalizarAlertas(null));
  protected readonly avisoAlertas = signal('');
  protected readonly errorAlertas = signal('');
  protected readonly pedidos = signal<PedidoReciente[]>([]);
  protected readonly marcando = signal<'' | 'entrada' | 'salida'>('');
  protected readonly resultadoAsistencia = signal<{ tipo: 'exito' | 'error'; texto: string }>({ tipo: 'exito', texto: '' });

  protected readonly accesos = computed(() => {
    this.sesion.usuario();
    return this.menu.accesosRapidos();
  });
  protected readonly grupos = computed(() => {
    this.sesion.usuario();
    return this.menu.visible();
  });
  protected readonly puedeResumen = computed(() => this.permisos.puede('resumen:ver'));
  protected readonly puedeVentas = computed(() => this.permisos.puede('reportes:todos'));
  protected readonly ventasSemana = signal<VentasSemana | null>(null);
  protected readonly cargandoVentas = signal(false);
  protected readonly errorVentas = signal('');
  protected readonly puedePedidos = computed(() => this.permisos.puede('pedidos:leer'));
  protected readonly puedeMarcar = computed(() => this.permisos.puede(['asistencia:marcar', 'asistencia:gestionar']));
  protected readonly tarjetas = computed<Tarjeta[]>(() => {
    const r = this.resumen();
    const n = (...claves: string[]): number => Number(claves.map((c) => r[c]).find((v) => v !== undefined && v !== null) ?? 0);
    const filas: Tarjeta[] = [
      { titulo: 'Productos a la venta', valor: n('productosActivos', 'productos'), ruta: '/admin/productos' },
      { titulo: 'Bajo stock mínimo', valor: this.alertas().sinStock || n('bajoStock'), ruta: '/admin/inventario' },
      { titulo: 'Pedidos por atender', valor: n('pedidosPendientes', 'pedidos'), ruta: '/admin/pedidos', params: { estado: 'R' } },
      { titulo: 'Clientes activos', valor: n('clientesActivos', 'clientes'), ruta: '/admin/clientes', params: { estado: 'A' } },
      { titulo: 'Planes web por cobrar', valor: n('inscripcionesPendientes', 'inscripciones'), ruta: '/admin/inscripciones', params: { estado: 'P', canal: 'W' } },
      { titulo: 'Mensajes sin responder', valor: n('mensajesPendientes'), ruta: '/admin/mensajes', params: { estado: 'P' } },
    ];
    return filas;
  });

  ngOnInit(): void {
    void this.cargarIndicadoresRol();
    // Sin `resumen:ver` (por ejemplo, sin permisos del servidor) no se consulta /admin/resumen.
    if (this.puedeResumen()) void this.cargarResumen();
    if (this.puedeVentas()) void this.cargarVentas();
  }

  private async cargarVentas(): Promise<void> {
    this.cargandoVentas.set(true);
    this.errorVentas.set('');
    try {
      this.ventasSemana.set(armarVentasSemana(await this.datos.ventas(rangoSemana())));
    } catch (e) {
      this.errorVentas.set(mensajeDe(e, 'No se pudieron cargar las ventas de la semana.'));
    } finally {
      this.cargandoVentas.set(false);
    }
  }

  private async cargarIndicadoresRol(): Promise<void> {
    const roles = this.sesion.codigosRol().filter((c) => INDICADORES_ROL[c]);
    const definiciones = roles.flatMap((r) => INDICADORES_ROL[r]).filter((d) => this.permisos.puede(d.permiso));
    if (!definiciones.length) return;
    this.cargandoRol.set(true);
    const tarjetas = await Promise.all(
      definiciones.map(async (d): Promise<Tarjeta> => {
        try {
          return { titulo: d.titulo, valor: await this.datos.valorIndicador(d.clave), ruta: d.ruta, params: d.params, fragmento: d.fragmento };
        } catch {
          return { titulo: d.titulo, valor: 'Sin datos', ruta: d.ruta, params: d.params, fragmento: d.fragmento };
        }
      }),
    );
    this.indicadoresRol.set(tarjetas);
    this.cargandoRol.set(false);
  }

  private async cargarResumen(): Promise<void> {
    this.cargando.set(true);
    try {
      const [resumen, pedidos, alertas] = await Promise.all([
        this.datos.resumen(),
        this.puedePedidos() ? this.datos.pedidosRecientes() : Promise.resolve([]),
        this.datos.alertas().catch((e: unknown) => ({ __error: e })),
      ]);
      const falla = (alertas as { __error?: unknown } | null)?.__error;
      const normal = normalizarAlertas(falla ? null : alertas);
      this.resumen.set(resumen);
      this.alertas.set(normal);
      this.avisoAlertas.set(textoAlertas(normal));
      if (falla) this.errorAlertas.set(`No se pudieron cargar las alertas: ${mensajeDe(falla, 'intenta de nuevo más tarde')}`);
      this.pedidos.set(lista<PedidoReciente>(pedidos as never));
    } catch (error) {
      this.error.set(mensajeDe(error, 'No se pudo cargar el dashboard.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected async marcar(tipo: 'entrada' | 'salida'): Promise<void> {
    this.marcando.set(tipo);
    try {
      this.resultadoAsistencia.set({ tipo: 'exito', texto: await this.datos.marcar(tipo) });
    } catch (error) {
      this.resultadoAsistencia.set({ tipo: 'error', texto: mensajeDe(error, 'No se pudo registrar la asistencia.') });
    } finally {
      this.marcando.set('');
    }
  }
}
