import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { DetalleDialogoService } from '../../../shared/detalle-dialogo/detalle-dialogo.service';
import { FacturaDialogoService } from '../../../shared/factura/factura-dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { PAGOS_PEDIDO, PATRON_REF_PEDIDO, accionesDePedido, detallesDePedido, unidadesDePedido, ventaIdDe } from './pedidos.logic';

type Fila = Record<string, unknown>;

/** `/admin/pedidos` (admin-pedidos.controller.js): listar por estado, reportar pago, convertir en venta, entregar y cancelar. */
@Component({
  selector: 'app-pedidos',
  imports: [DatePipe, CurrencyPipe, PageHeader, Mensaje, TablaDatos, AccionesFila, InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Pedidos web" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Pedidos web' }]" />
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />

    <section class="card card-body mb-4" aria-labelledby="titulo-pedidos">
      <div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
        <h2 id="titulo-pedidos" class="h5 mb-0">Pedidos</h2>
        <div class="row g-2 align-items-start">
          <div class="col-12 col-md-auto pf-accion-campo">
            <button type="button" class="btn btn-outline-secondary" [class.active]="estado() === 'R'" [attr.aria-pressed]="estado() === 'R'" (click)="cambiarEstado(estado() === 'R' ? '' : 'R')">Por verificar</button>
          </div>
          <div class="col-12 col-md-auto">
            <label class="form-label mb-1" for="filtro-estado">Estado</label>
            <select id="filtro-estado" class="form-select w-auto" [value]="estado()" (change)="cambiarEstado($any($event.target).value)">
              <option value="">Todos</option>
              <option value="P">Pendiente de pago</option>
              <option value="R">Pago reportado, por verificar</option>
              <option value="C">Pagado</option>
              <option value="E">Entregado</option>
              <option value="X">Cancelado</option>
            </select>
          </div>
          @if (estado()) {
            <div class="col-12 col-md-auto pf-accion-campo">
              <button type="button" class="btn btn-outline-secondary" (click)="cambiarEstado('')">Limpiar</button>
            </div>
          }
        </div>
      </div>
      <app-tabla-datos
        [columnas]="columnas"
        [filas]="filas()"
        titulo="Pedidos"
        [cargando]="cargando()"
        [buscable]="false"
        [servidor]="true"
        [totalServidor]="total()"
        [paginaServidor]="pagina()"
        [tamPagina]="limite"
        vacioTitulo="No hay pedidos"
        vacioMensaje="Los pedidos de la tienda web aparecerán aquí."
        (paginaCambio)="irAPagina($event)"
      >
        <ng-template #celda let-p let-c="columna">
          @switch (c.clave) {
            @case ('fecha') {
              {{ p.createdAt | date: 'dd/MM/yyyy HH:mm' }}
            }
            @case ('pago') {
              {{ pago(p) }}
              @if (p.refTransferencia) {
                <div class="small">Comprobante: {{ p.refTransferencia }}</div>
              }
            }
            @case ('productos') {
              <details>
                <summary>{{ unidades(p) }} producto{{ unidades(p) === 1 ? '' : 's' }}</summary>
                <div class="small mt-1">
                  @for (d of detalles(p); track $index) {
                    <div>{{ d['nombre'] || d['productoId'] }} x{{ d['cantidad'] }}</div>
                  } @empty {
                    <div>Sin detalle.</div>
                  }
                </div>
              </details>
            }
            @case ('total') {
              {{ p.total | currency: 'USD' }}
            }
            @case ('estado') {
              <app-insignia-estado tipo="pedido" [codigo]="p.estado" [extras]="{ texto: p.estadoNombre }" />
            }
            @case ('acciones') {
              <app-acciones-fila [acciones]="acciones(p)" (hecho)="recargar()" />
            }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class Pedidos implements OnInit {
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly facturas = inject(FacturaDialogoService);
  private readonly detalle = inject(DetalleDialogoService);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly limite = 20;
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly estado = signal('');
  protected readonly puedeGestionar = computed(() => this.permisos.puede('pedidos:gestionar'));

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'id', titulo: '#', valor: (p) => String(p['id'] ?? '') },
    { clave: 'cliente', titulo: 'Cliente', valor: (p) => String((p['usuario'] as { login?: string } | undefined)?.login ?? p['userId'] ?? '') },
    { clave: 'fecha', titulo: 'Fecha', plantilla: true },
    { clave: 'pago', titulo: 'Pago', plantilla: true },
    { clave: 'productos', titulo: 'Productos', plantilla: true },
    { clave: 'total', titulo: 'Total', plantilla: true, clase: 'text-end' },
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    const desdeUrl = this.ruta.snapshot?.queryParamMap?.get('estado');
    if (desdeUrl) this.estado.set(desdeUrl);
    void this.listar();
  }

  protected pago = (p: Fila): string => PAGOS_PEDIDO[String(p['metodoPago'])] ?? String(p['metodoPago'] ?? '—');
  protected detalles = detallesDePedido;
  protected unidades = unidadesDePedido;

  protected async listar(): Promise<void> {
    this.cargando.set(true);
    try {
      const r = (await firstValueFrom(this.admin.pedidos({ page: this.pagina(), limit: this.limite, estado: this.estado() }))) as Pagina<Fila> | Fila[] | null;
      this.filas.set(lista<Fila>(r as never));
      const pg = !Array.isArray(r) ? r?.pagination : undefined;
      this.total.set(pg?.total ?? this.filas().length);
      if (pg?.page) this.pagina.set(pg.page);
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los pedidos.'));
    } finally {
      this.cargando.set(false);
    }
  }
  protected recargar(): void {
    void this.listar();
  }
  protected cambiarEstado(v: string): void {
    this.estado.set(v);
    this.pagina.set(1);
    void this.listar();
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected acciones(p: Fila): AccionFila[] {
    const id = String(p['id']);
    const acc: AccionFila[] = [{ texto: 'Detalle', permiso: 'pedidos', etiqueta: `Detalle del pedido número ${id}`, ejecutar: () => this.detalle.ver(`Pedido ${id}`, () => this.admin.pedido(id)) }];
    for (const a of accionesDePedido(p, this.puedeGestionar())) {
      if (a === 'reportar') acc.push({ texto: 'Reportar pago', permiso: 'pedidos:gestionar', etiqueta: `Reportar pago del pedido número ${id}`, ejecutar: () => this.reportarPago(p) });
      if (a === 'convertir') {
        acc.push({
          texto: p['estado'] === 'R' ? 'Verificar y convertir en venta' : 'Cobrar y convertir en venta',
          permiso: 'pedidos:gestionar',
          etiqueta: `${p['estado'] === 'R' ? 'Ver comprobante, verificar y convertir' : 'Cobrar en efectivo y convertir'} en venta el pedido número ${id}`,
          ejecutar: () => this.convertir(p),
        });
      }
      if (a === 'entregar') {
        acc.push({
          texto: 'Marcar entregado',
          permiso: 'pedidos:gestionar',
          etiqueta: `Marcar entregado el pedido número ${id}`,
          confirmar: { titulo: `Marcar entregado el pedido ${id}`, mensaje: 'Confirma que el cliente retiró sus productos. Después no se puede volver atrás.', textoConfirmar: 'Marcar entregado' },
          ejecutar: async () => {
            await firstValueFrom(this.admin.cambiarEstadoPedido(id, { estado: 'E' }));
            return `Pedido ${id} marcado como entregado.`;
          },
        });
      }
      if (a === 'cancelar') {
        acc.push({
          texto: 'Cancelar',
          permiso: 'pedidos:gestionar',
          peligro: true,
          etiqueta: `Cancelar el pedido número ${id}`,
          confirmar: { titulo: `Cancelar el pedido ${id}`, mensaje: '¿Cancelar este pedido? Esta acción no se puede deshacer.', textoConfirmar: 'Cancelar pedido' },
          ejecutar: async () => {
            await firstValueFrom(this.admin.cambiarEstadoPedido(id, { estado: 'X' }));
            return `Pedido ${id} cancelado.`;
          },
        });
      }
    }
    return acc;
  }

  protected reportarPago(p: Fila): Promise<string | null> {
    const id = String(p['id']);
    return this.formularios.formulario({
      titulo: `Reportar pago del pedido ${id}`,
      mensaje: `Total del pedido: ${formatearPrecio(p['total'])}. Escribe el número de comprobante si el cliente pagó por transferencia.`,
      textoConfirmar: 'Reportar pago',
      campos: [
        {
          nombre: 'refTransferencia',
          etiqueta: 'Número de comprobante',
          valor: String(p['refTransferencia'] ?? ''),
          maxlength: 30,
          patron: PATRON_REF_PEDIDO,
          mensajePatron: 'Usa de 4 a 30 letras, números o guion.',
          requerido: p['metodoPago'] === 'TR' && !p['refTransferencia'],
          ayuda: 'De 4 a 30 letras, números o guion.',
        },
      ],
      alConfirmar: (v) => {
        const ref = String(v['refTransferencia'] ?? '').trim();
        return firstValueFrom(this.admin.cambiarEstadoPedido(id, { estado: 'R', ...(ref ? { refTransferencia: ref } : {}) }));
      },
      exito: `Pago del pedido ${id} reportado.`,
    });
  }

  /** En efectivo se usa el componente de pagos; en transferencia el servidor toma la referencia del pedido. */
  protected async convertir(p: Fila): Promise<string | null> {
    const id = String(p['id']);
    const enEfectivo = p['estado'] === 'P';
    const comprobante = p['refTransferencia'] ? `Comprobante informado: ${p['refTransferencia']}.` : 'El pedido no tiene número de comprobante.';
    const r = await this.formularios.abrir({
      titulo: enEfectivo ? `Cobrar y convertir en venta el pedido ${id}` : `Verificar y convertir en venta el pedido ${id}`,
      mensaje: enEfectivo
        ? 'Registra el cobro en recepción. El pedido pasará a Pagado y se creará la venta.'
        : `Comprueba el comprobante antes de confirmar. ${comprobante} Total del pedido: ${formatearPrecio(p['total'])}. El pedido pasará a Pagado y se creará la venta.`,
      textoConfirmar: enEfectivo ? 'Cobrar y convertir' : 'Verificar y convertir',
      campos: [],
      ...(enEfectivo ? { pagos: { total: Number(p['total'] ?? 0) } } : {}),
      alConfirmar: (_, pagos) => firstValueFrom(this.admin.cambiarEstadoPedido(id, { estado: 'C', ...(enEfectivo ? { pagos } : {}) })),
    });
    if (!r) return null;
    const ventaId = ventaIdDe(r.resultado);
    const factura = ventaId ? await this.facturas.ofrecer({ ventaId }) : null;
    return `Pedido ${id} convertido en venta.${factura ? ` ${factura}` : ''}`;
  }
}
