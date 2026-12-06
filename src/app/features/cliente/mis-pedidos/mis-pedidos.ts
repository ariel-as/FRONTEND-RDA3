import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { esApiError, mensajeDe } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { MensajesService } from '../../../core/services/mensajes.service';
import { PedidoService } from '../../../core/services/pedido.service';
import { SesionService } from '../../../core/services/sesion.service';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { AvisoPersonal } from '../aviso-personal';
import { TarjetaInscripcion } from '../tarjeta-inscripcion';
import { textoDeCarga } from '../mi-cuenta/mi-cuenta';

interface PedidoVista {
  pedido: Registro;
  orden: number;
}
interface PaginaPedidos {
  data?: Registro[];
  pedidos?: Registro[];
  pagination?: { page?: number; total?: number; totalPages?: number };
}

const METODOS: Record<string, string> = { EF: 'Efectivo al retirar', TR: 'Transferencia' };

/** `/cliente/mis-pedidos`: pedidos de la tienda (paginados, con cancelar) y planes. */
@Component({
  selector: 'app-mis-pedidos',
  imports: [RouterLink, PageHeader, EstadoVacio, InsigniaEstado, TarjetaInscripcion, AvisoPersonal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Mis pedidos" [migas]="[{ texto: 'Inicio', ruta: '/' }, { texto: 'Mis pedidos' }]" />
    @if (sesion.esPersonal()) {
      <app-aviso-personal />
    } @else {
      <section class="mb-5" aria-labelledby="titulo-pedidos-tienda" [attr.aria-busy]="cargando()">
        <h2 id="titulo-pedidos-tienda" class="h4">Pedidos de la tienda</h2>
        @if (cargando()) {
          <p class="placeholder-glow" role="status"><span class="placeholder col-12 py-5"></span><span class="visually-hidden">Cargando tus pedidos…</span></p>
        } @else if (error().texto) {
          <p class="alert" [class]="error().info ? 'alert-info' : 'alert-danger'" role="alert">{{ error().texto }}</p>
        } @else if (!lista().length) {
          <app-estado-vacio titulo="No tienes pedidos todavía." mensaje="Cuando compres en la tienda, tu pedido aparecerá aquí." icono="bag">
            <a routerLink="/" fragment="tienda" class="btn btn-primary">Ir a la tienda</a>
          </app-estado-vacio>
        } @else {
          <div class="d-grid gap-3">
            @for (v of lista(); track v.pedido.id) {
              <article class="card card-body">
                <div class="d-flex flex-wrap justify-content-between gap-2">
                  <div>
                    <h3 class="h5 mb-0">Tu pedido N.º {{ v.orden }}</h3>
                    <p class="small text-body-secondary mb-0">{{ fecha(v.pedido) }}</p>
                  </div>
                  <p class="mb-0"><app-insignia-estado tipo="pedidoCliente" [codigo]="$any(v.pedido['estado'])" /></p>
                </div>
                <p class="small mt-2 mb-1">Pago: {{ metodo(v.pedido) }}{{ v.pedido['refTransferencia'] ? ' (comprobante ' + v.pedido['refTransferencia'] + ')' : '' }}</p>
                <ul class="list-unstyled small mb-2">
                  @for (d of detalles(v.pedido); track $index) {
                    <li class="d-flex justify-content-between"><span>{{ d['nombre'] || d['productoId'] }} × {{ d['cantidad'] }}</span><span>{{ precio(d['subtotal'] ?? 0) }}</span></li>
                  }
                </ul>
                <p class="fw-bold mb-2">Total: {{ precio(v.pedido['total']) }}</p>
                @if (v.pedido['estado'] === 'P') {
                  <button type="button" class="btn btn-outline-danger align-self-start" [attr.aria-label]="'Cancelar tu pedido N.º ' + v.orden" (click)="cancelar(v)">Cancelar pedido</button>
                }
              </article>
            }
          </div>
          @if (totalPaginas() > 1) {
            <nav aria-label="Paginación de pedidos" class="d-flex align-items-center justify-content-center gap-3 mt-4">
              <button type="button" class="btn btn-outline-secondary" [disabled]="pagina() <= 1" (click)="irAPagina(pagina() - 1)">Anterior</button>
              <span aria-live="polite">Página {{ pagina() }} de {{ totalPaginas() }}</span>
              <button type="button" class="btn btn-outline-secondary" [disabled]="pagina() >= totalPaginas()" (click)="irAPagina(pagina() + 1)">Siguiente</button>
            </nav>
          }
        }
      </section>

      <section class="mb-5" aria-labelledby="titulo-mis-planes" [attr.aria-busy]="cargandoPlanes()">
        <h2 id="titulo-mis-planes" class="h4">Mis planes</h2>
        @if (cargandoPlanes()) {
          <p class="placeholder-glow" role="status"><span class="placeholder col-12 py-4"></span><span class="visually-hidden">Cargando tus planes…</span></p>
        } @else if (errorPlanes().texto) {
          <p class="alert" [class]="errorPlanes().info ? 'alert-info' : 'alert-danger'" role="alert">{{ errorPlanes().texto }}</p>
        } @else if (!planes().length) {
          <app-estado-vacio titulo="No tienes planes registrados." icono="card-checklist">
            <a routerLink="/" fragment="planes" class="btn btn-primary">Ver planes</a>
          </app-estado-vacio>
        } @else {
          <div class="row g-3">
            @for (p of planes(); track $index) {
              <div class="col-12 col-md-6"><app-tarjeta-inscripcion [ins]="p" /></div>
            }
          </div>
        }
      </section>
    }
  `,
})
export class MisPedidos implements OnInit {
  protected readonly sesion = inject(SesionService);
  private readonly pedidos = inject(PedidoService);
  private readonly dialogo = inject(DialogoService);
  private readonly mensajes = inject(MensajesService);
  private readonly router = inject(Router);

  protected readonly precio = formatearPrecio;
  protected readonly lista = signal<PedidoVista[]>([]);
  protected readonly pagina = signal(1);
  protected readonly totalPaginas = signal(1);
  protected readonly cargando = signal(true);
  protected readonly error = signal({ texto: '', info: false });
  protected readonly planes = signal<Registro[]>([]);
  protected readonly cargandoPlanes = signal(true);
  protected readonly errorPlanes = signal({ texto: '', info: false });

  async ngOnInit(): Promise<void> {
    if (this.sesion.esPersonal()) return;
    await Promise.all([this.cargarPedidos(), this.cargarPlanes()]);
  }

  protected fecha(p: Registro): string {
    return new Date(String(p['createdAt'] ?? p['fecha'] ?? Date.now())).toLocaleString('es-EC');
  }
  protected metodo(p: Registro): string {
    return METODOS[String(p['metodoPago'])] ?? String(p['metodoPago'] ?? '');
  }
  protected detalles(p: Registro): Registro[] {
    return (p['detalles'] as Registro[]) ?? [];
  }

  protected async irAPagina(n: number): Promise<void> {
    this.pagina.set(n);
    await this.cargarPedidos();
  }

  private async cargarPedidos(): Promise<void> {
    this.cargando.set(true);
    try {
      const res = (await this.pedidos.misPedidos(this.pagina(), 10)) as PaginaPedidos | Registro[];
      const lista = Array.isArray(res) ? res : (res?.data ?? res?.pedidos ?? []);
      const pag = (Array.isArray(res) ? undefined : res?.pagination) ?? { page: this.pagina(), totalPages: 1 };
      // Número propio del cliente (el más reciente tiene el mayor) además del número único del sistema.
      const total = Number(pag.total) || lista.length;
      const desde = ((Number(pag.page) || this.pagina()) - 1) * 10;
      this.lista.set(lista.map((pedido, i) => ({ pedido, orden: total - desde - i })));
      this.totalPaginas.set(Number(pag.totalPages) || 1);
      this.error.set({ texto: '', info: false });
    } catch (e) {
      if (esApiError(e) && e.status === 401) {
        await this.router.navigate(['/cliente/login'], { queryParams: { volver: '/cliente/mis-pedidos' } });
        return;
      }
      this.error.set(textoDeCarga(e, 'No se pudieron cargar los pedidos.'));
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarPlanes(): Promise<void> {
    try {
      const res = (await this.pedidos.misInscripciones()) as Registro[] | { data?: Registro[]; inscripciones?: Registro[] };
      this.planes.set(Array.isArray(res) ? res : (res?.data ?? res?.inscripciones ?? []));
    } catch (e) {
      this.errorPlanes.set(textoDeCarga(e, 'No se pudieron cargar los planes.'));
    } finally {
      this.cargandoPlanes.set(false);
    }
  }

  protected async cancelar(v: PedidoVista): Promise<void> {
    const ok = await this.dialogo.confirmar({
      titulo: 'Cancelar pedido',
      mensaje: `¿Cancelar tu pedido N.º ${v.orden}? Esta acción no se puede deshacer.`,
      textoConfirmar: 'Cancelar pedido',
      textoCancelar: 'Conservar pedido',
      peligro: true,
    });
    if (!ok) return;
    try {
      await this.pedidos.cancelarPedido(v.pedido.id as string);
      this.mensajes.exito('Pedido cancelado.');
      await this.cargarPedidos();
    } catch (e) {
      this.mensajes.error(mensajeDe(e, 'No se pudo cancelar el pedido.'));
    }
  }
}
