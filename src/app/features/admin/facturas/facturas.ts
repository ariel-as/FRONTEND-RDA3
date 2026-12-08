import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FacturasApi } from '../../../core/api/fase2.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';
import { FacturaDialogoService } from '../../../shared/factura/factura-dialogo.service';
import { numeroFactura } from '../../../shared/factura/factura.logic';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { PATRON_CLAVE_ACCESO, PATRON_NUM_COMPROBANTE, clientePendiente, estadoFacturaTexto, numeroPendiente, origenPendiente, tipoPendiente } from './facturas.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;
type Pestana = 'pendientes' | 'facturas' | 'porAnular';
const nombre = (x: unknown): string => String(typeof x === 'object' && x ? ((x as Fila)['nombre'] ?? '') : (x ?? ''));

/** `/admin/facturas` (admin-facturas.controller.js): pendientes, facturas y por anular en el SRI. */
@Component({
  selector: 'app-facturas',
  imports: [PageHeader, Mensaje, TablaDatos, AccionesFila],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Facturas" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Facturas' }]">
      <p descripcion class="mb-0">Facturas emitidas, operaciones sin facturar y anulaciones por confirmar en el SRI.</p>
      @if (puedeGenerar()) {
        <button accion type="button" class="btn btn-primary" (click)="generar()"><i class="bi bi-receipt" aria-hidden="true"></i> Generar factura</button>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />

    <ul class="nav nav-tabs mb-3" role="tablist" aria-label="Secciones de facturas">
      @for (p of pestanas(); track p.id) {
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link" [class.active]="pestana() === p.id" role="tab" [id]="'tab-' + p.id" [attr.aria-selected]="pestana() === p.id" (click)="pestana.set(p.id)">
            {{ p.texto }} @if (p.id === 'pendientes' && pendientes().length) { <span class="badge text-bg-warning">{{ pendientes().length }}</span> }
          </button>
        </li>
      }
    </ul>

    @switch (pestana()) {
      @case ('pendientes') {
        <section class="card card-body mb-4" role="tabpanel" aria-labelledby="tab-pendientes">
          <h2 class="h5">Pendientes de facturar</h2>
          <app-tabla-datos [columnas]="colPendientes" [filas]="pendientes()" titulo="Pendientes de facturar" [cargando]="cargando()" vacioTitulo="Todo está facturado" vacioMensaje="No hay ventas ni inscripciones sin factura.">
            <ng-template #celda let-p let-c="columna">
              @if (c.clave === 'acciones') {
                <app-acciones-fila [acciones]="accionesPendiente(p)" (hecho)="cargar()" />
              }
            </ng-template>
          </app-tabla-datos>
        </section>
      }
      @case ('facturas') {
        <section class="card card-body mb-4" role="tabpanel" aria-labelledby="tab-facturas">
          <h2 class="h5">Facturas</h2>
          <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); filtrar()">
            <div class="col-12 col-md-4">
              <label class="form-label" for="facturas-estado">Estado</label>
              <select id="facturas-estado" class="form-select" [value]="estado()" (change)="estado.set($any($event.target).value); filtrar()">
                <option value="" [selected]="estado() === ''">Todas</option>
                <option value="E" [selected]="estado() === 'E'">Registrada en el SRI</option>
                <option value="A" [selected]="estado() === 'A'">Anulada</option>
              </select>
            </div>
            <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
              <button type="button" class="btn btn-outline-secondary" (click)="estado.set(''); filtrar()">Limpiar</button>
            </div>
          </form>
          <app-tabla-datos [columnas]="colFacturas" [filas]="facturas()" titulo="Facturas" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="No hay facturas" vacioMensaje="Quita el filtro o genera una factura." (paginaCambio)="irAPagina($event)">
            <ng-template #celda let-f let-c="columna">
              @if (c.clave === 'acciones') {
                <app-acciones-fila [acciones]="accionesFactura(f)" (hecho)="cargar()" />
              }
            </ng-template>
          </app-tabla-datos>
        </section>
      }
      @case ('porAnular') {
        <section class="card card-body mb-4" role="tabpanel" aria-labelledby="tab-porAnular">
          <h2 class="h5">Facturas por anular en el SRI</h2>
          <p class="small text-body-secondary">Ventas o inscripciones anuladas: confirma aquí cuando la factura ya se anuló en el SRI.</p>
          <app-tabla-datos [columnas]="colFacturas" [filas]="porAnular()" titulo="Facturas por anular" [cargando]="cargando()" vacioTitulo="Nada por anular" vacioMensaje="No hay facturas esperando su anulación en el SRI.">
            <ng-template #celda let-f let-c="columna">
              @if (c.clave === 'acciones') {
                <app-acciones-fila [acciones]="accionesPorAnular(f)" (hecho)="cargar()" />
              }
            </ng-template>
          </app-tabla-datos>
        </section>
      }
    }
  `,
})
export class Facturas implements OnInit {
  private readonly api = inject(FacturasApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly vista = inject(FacturaDialogoService);

  protected readonly limite = 20;
  protected readonly puedeGenerar = computed(() => this.permisos.puede('facturas:generar'));
  protected readonly pestana = signal<Pestana>('pendientes');
  protected readonly pestanas = computed<{ id: Pestana; texto: string }[]>(() => [
    { id: 'pendientes', texto: 'Pendientes de facturar' },
    { id: 'facturas', texto: 'Facturas' },
    ...(this.permisos.puede('facturas:sri') ? [{ id: 'porAnular' as Pestana, texto: 'Por anular en el SRI' }] : []),
  ]);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly cargando = signal(false);
  protected readonly pendientes = signal<Fila[]>([]);
  protected readonly facturas = signal<Fila[]>([]);
  protected readonly porAnular = signal<Fila[]>([]);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly estado = signal('');

  private readonly colComunes: ColumnaTabla<Fila>[] = [
    { clave: 'num', titulo: 'N.º de factura', valor: (f) => numeroFactura(f) },
    { clave: 'fecha', titulo: 'Fecha', valor: (f) => fechaLocal(f['fecha']) },
    { clave: 'cliente', titulo: 'Cliente', valor: (f) => nombre(f['cliente']) || String(f['clienteId'] ?? '') },
    { clave: 'origen', titulo: 'Origen', valor: (f) => [f['ventaId'] && `Venta ${f['ventaId']}`, f['inscripcionId'] && `Inscripción ${f['inscripcionId']}`].filter(Boolean).join(' · ') },
    { clave: 'total', titulo: 'Total', clase: 'text-end', valor: (f) => formatearPrecio(f['total']) },
    { clave: 'estado', titulo: 'Estado', valor: (f) => estadoFacturaTexto(f) },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];
  protected readonly colFacturas = this.colComunes;
  protected readonly colPendientes: ColumnaTabla<Fila>[] = [
    { clave: 'tipo', titulo: 'Tipo', valor: (p) => tipoPendiente(p) },
    { clave: 'num', titulo: 'N.º', valor: (p) => numeroPendiente(p) },
    { clave: 'fecha', titulo: 'Fecha', valor: (p) => fechaLocal(p['fecha']) },
    { clave: 'cliente', titulo: 'Cliente', valor: (p) => clientePendiente(p) },
    { clave: 'total', titulo: 'Total', clase: 'text-end', valor: (p) => formatearPrecio(p['total']) },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    void this.cargar();
  }

  private readonly peticiones = new UltimaPeticion();
  protected async cargar(): Promise<void> {
    const vigente = this.peticiones.nueva();
    this.cargando.set(true);
    const seguro = async <T>(p: Promise<T>, texto: string): Promise<T | null> => p.catch((e) => (vigente() && this.error.set(mensajeDe(e, texto)), null));
    const [pend, fac, anu] = await Promise.all([
      seguro(firstValueFrom(this.api.pendientes({ limit: 500 })), 'No se pudieron cargar los pendientes.'),
      seguro(firstValueFrom(this.api.listar({ page: this.pagina(), limit: this.limite, ...(this.estado() ? { estado: this.estado() } : {}) })), 'No se pudieron cargar las facturas.'),
      this.permisos.puede('facturas:sri') ? seguro(firstValueFrom(this.api.porAnular({ limit: 500 })), 'No se pudieron cargar las facturas por anular.') : Promise.resolve(null),
    ]);
    if (!vigente()) return;
    this.pendientes.set(lista<Fila>(pend as never));
    this.facturas.set(lista<Fila>(fac as never));
    this.porAnular.set(lista<Fila>(anu as never));
    const pg = fac && !Array.isArray(fac) ? (fac as Pagina<Fila>).pagination : undefined;
    this.total.set(pg?.total ?? this.facturas().length);
    this.cargando.set(false);
  }

  protected filtrar(): void {
    this.pagina.set(1);
    void this.cargar();
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.cargar();
  }

  protected accionesPendiente(p: Fila): AccionFila[] {
    const quien = `${tipoPendiente(p)} ${numeroPendiente(p)}`;
    return [{ texto: 'Generar factura', permiso: 'facturas:generar', etiqueta: `Generar la factura de ${quien}`, ejecutar: () => this.vistaGenerar(origenPendiente(p)) }];
  }

  private async vistaGenerar(origen: Record<string, string>): Promise<string | null> {
    return this.vista.ofrecer(origen);
  }

  protected accionesFactura(f: Fila): AccionFila[] {
    const n = numeroFactura(f);
    return [
      { texto: 'Ver e imprimir', permiso: 'facturas:leer', etiqueta: `Ver e imprimir la factura ${n}`, ejecutar: () => this.vista.mostrar(String(f['id'])) },
      {
        texto: 'Corregir datos del SRI',
        permiso: 'facturas:sri',
        etiqueta: `Corregir datos del SRI de la factura ${n}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: `Corregir datos del SRI de la factura ${n}`,
            mensaje: 'Acción de corrección para administración y contabilidad; la emisión normal la hace el sistema.',
            campos: [
              { nombre: 'numComprobante', etiqueta: 'Número de comprobante', requerido: true, maxlength: 17, patron: PATRON_NUM_COMPROBANTE, mensajePatron: 'Formato 001-001-000000123.', ayuda: 'Formato 001-001-000000123.' },
              { nombre: 'claveAcceso', etiqueta: 'Clave de acceso', requerido: true, maxlength: 49, inputmode: 'numeric', patron: PATRON_CLAVE_ACCESO, mensajePatron: 'La clave de acceso tiene 49 dígitos.', ayuda: '49 dígitos.' },
            ],
            alConfirmar: (v) => firstValueFrom(this.api.sri(String(f['id']), { numComprobante: String(v['numComprobante']), claveAcceso: String(v['claveAcceso']) })),
            exito: 'Datos del SRI corregidos.',
          }),
      },
    ];
  }

  protected accionesPorAnular(f: Fila): AccionFila[] {
    const n = numeroFactura(f);
    return [
      {
        texto: 'Marcar anulada en el SRI',
        permiso: 'facturas:sri',
        peligro: true,
        etiqueta: `Marcar anulada la factura ${n}`,
        confirmar: { titulo: 'Marcar anulada en el SRI', mensaje: `Confirma que la factura ${n} ya fue anulada en el SRI. No se puede deshacer.`, textoConfirmar: 'Marcar anulada' },
        ejecutar: async () => {
          await firstValueFrom(this.api.anular(String(f['id'])));
          return 'Factura marcada como anulada.';
        },
      },
    ];
  }

  /** «Generar factura»: elige la venta y/o inscripción sin factura (pueden ir juntas en una sola). */
  protected async generar(): Promise<void> {
    const ventas = this.pendientes().filter((p) => tipoPendiente(p) === 'Venta');
    const insc = this.pendientes().filter((p) => tipoPendiente(p) === 'Inscripción');
    if (!ventas.length && !insc.length) {
      this.error.set('No hay ventas ni inscripciones pendientes de factura.');
      return;
    }
    const op = (p: Fila): { valor: string; texto: string } => ({ valor: numeroPendiente(p), texto: `${tipoPendiente(p)} ${numeroPendiente(p)} · ${clientePendiente(p)} · ${formatearPrecio(p['total'] ?? 0)}` });
    const r = await this.formularios.abrir({
      titulo: 'Generar factura',
      mensaje: 'Elige las operaciones sin factura. Puedes juntar una venta de productos y una inscripción de un plan en una sola factura.',
      textoConfirmar: 'Continuar',
      campos: [
        { nombre: 'ventaId', etiqueta: 'Venta de productos sin factura', tipo: 'select', opciones: [{ valor: '', texto: 'Ninguna' }, ...ventas.map(op)] },
        { nombre: 'inscripcionId', etiqueta: 'Inscripción de plan sin factura', tipo: 'select', opciones: [{ valor: '', texto: 'Ninguna' }, ...insc.map(op)] },
      ],
      validarExtra: (v) => (!v['ventaId'] && !v['inscripcionId'] ? 'Elige al menos una operación.' : null),
    });
    if (!r) return;
    const origen: Record<string, string> = {};
    if (r.valores['ventaId']) origen['ventaId'] = String(r.valores['ventaId']);
    if (r.valores['inscripcionId']) origen['inscripcionId'] = String(r.valores['inscripcionId']);
    const m = await this.vista.ofrecer(origen);
    if (m) {
      this.exito.set(m);
      await this.cargar();
    }
  }
}
