import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FacturasApi, NotasCreditoApi, VentasApi } from '../../../core/api/fase2.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { DetalleDialogoService } from '../../../shared/detalle-dialogo/detalle-dialogo.service';
import { fechaLocal } from '../../../shared/etiquetas';
import { esConsumidorFinal, numeroFactura } from '../../../shared/factura/factura.logic';
import { CampoDialogo, FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { DESTINOS, ESTADOS_NOTA, TIPOS_NOTA, cuerpoDevolucion, errorDevolucion, lineasDevolvibles, origenNota, puedeAnularse, terceroNota } from './notas-credito.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;
const datos = (r: unknown): Fila => ((r as { data?: Fila } | null)?.data ?? r ?? {}) as Fila;

/** `/admin/notas-credito` (admin-notas-credito.controller.js): lista, detalle, anular y crear desde una factura. */
@Component({
  selector: 'app-notas-credito',
  imports: [PageHeader, Mensaje, TablaDatos, AccionesFila, InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Notas de crédito" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Notas de crédito' }]">
      <p descripcion class="mb-0">Devoluciones de clientes y a proveedores, con su saldo a favor.</p>
      @if (puedeCrear()) {
        <button accion type="button" class="btn btn-primary" (click)="nueva()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Nueva nota desde una factura</button>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    <section class="card card-body mb-4" aria-labelledby="titulo-notas">
      <h2 id="titulo-notas" class="h5">Notas de crédito</h2>
      <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); filtrar()">
        <div class="col-6 col-md-3">
          <label class="form-label" for="notas-tipo">Tipo</label>
          <select id="notas-tipo" class="form-select" [value]="tipo()" (change)="tipo.set($any($event.target).value); filtrar()">
            <option value="" [selected]="tipo() === ''">Todos</option>
            @for (t of tipos; track t[0]) { <option [value]="t[0]" [selected]="tipo() === t[0]">{{ t[1] }}</option> }
          </select>
        </div>
        <div class="col-6 col-md-3">
          <label class="form-label" for="notas-estado">Estado</label>
          <select id="notas-estado" class="form-select" [value]="estado()" (change)="estado.set($any($event.target).value); filtrar()">
            <option value="" [selected]="estado() === ''">Todos</option>
            @for (e of estados; track e[0]) { <option [value]="e[0]" [selected]="estado() === e[0]">{{ e[1] }}</option> }
          </select>
        </div>
        <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
          <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
        </div>
      </form>
      <app-tabla-datos [columnas]="columnas" [filas]="filas()" titulo="Notas de crédito" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="No hay notas de crédito con estos filtros" vacioMensaje="Quita algún filtro o crea una desde una factura." (paginaCambio)="irAPagina($event)">
        <ng-template #celda let-n let-c="columna">
          @switch (c.clave) {
            @case ('estado') { <app-insignia-estado tipo="nota" [codigo]="n.estado" /> }
            @case ('acciones') { <app-acciones-fila [acciones]="acciones(n)" (hecho)="listar()" /> }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class NotasCredito implements OnInit {
  private readonly api = inject(NotasCreditoApi);
  private readonly facturas = inject(FacturasApi);
  private readonly ventas = inject(VentasApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly detalle = inject(DetalleDialogoService);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly limite = 20;
  protected readonly tipos = Object.entries(TIPOS_NOTA);
  protected readonly estados = Object.entries(ESTADOS_NOTA);
  protected readonly puedeCrear = computed(() => this.permisos.puede('facturas:generar'));
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly tipo = signal('');
  protected readonly estado = signal('');

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'num', titulo: 'Número', valor: (n) => String(n['numComprobante'] || `Sin número (${n['id']})`) },
    { clave: 'fecha', titulo: 'Fecha', valor: (n) => fechaLocal(n['fecha']) },
    { clave: 'tipo', titulo: 'Tipo', valor: (n) => String(n['tipoNombre'] ?? TIPOS_NOTA[String(n['tipo'])] ?? '') },
    { clave: 'tercero', titulo: 'Cliente o proveedor', valor: (n) => terceroNota(n) },
    { clave: 'origen', titulo: 'Origen', valor: (n) => origenNota(n) },
    { clave: 'total', titulo: 'Total', clase: 'text-end', valor: (n) => formatearPrecio(n['total']) },
    { clave: 'saldo', titulo: 'Saldo', clase: 'text-end', valor: (n) => formatearPrecio(n['saldo']) },
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    void this.listar();
    // Desde Ventas > Devolver: abre directamente la devolución de esa venta.
    const venta = this.ruta.snapshot.queryParamMap.get('venta');
    if (venta && this.puedeCrear()) void this.devolverVenta(venta);
  }

  private readonly peticiones = new UltimaPeticion();
  protected async listar(): Promise<void> {
    const vigente = this.peticiones.nueva();
    this.cargando.set(true);
    try {
      const r = (await firstValueFrom(this.api.listar({ page: this.pagina(), limit: this.limite, ...(this.tipo() ? { tipo: this.tipo() } : {}), ...(this.estado() ? { estado: this.estado() } : {}) }))) as Pagina<Fila> | Fila[] | null;
      if (!vigente()) return;
      this.filas.set(lista<Fila>(r as never));
      const pg = !Array.isArray(r) ? r?.pagination : undefined;
      this.total.set(pg?.total ?? this.filas().length);
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar las notas de crédito.'));
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }
  protected filtrar(): void {
    this.pagina.set(1);
    void this.listar();
  }
  protected limpiar(): void {
    this.tipo.set('');
    this.estado.set('');
    this.filtrar();
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected acciones(n: Fila): AccionFila[] {
    const num = String(n['numComprobante'] || n['id']);
    return [
      { texto: 'Ver detalle', permiso: 'facturas:leer', etiqueta: `Ver la nota de crédito ${num}`, ejecutar: () => this.detalle.ver(`Nota de crédito ${num}`, () => this.api.detalle(String(n['id']))) },
      ...(puedeAnularse(n)
        ? [
            {
              texto: 'Anular',
              permiso: 'facturas:sri',
              peligro: true,
              etiqueta: `Anular la nota de crédito ${num}`,
              ejecutar: () =>
                this.formularios.formulario({
                  titulo: `Anular la nota de crédito ${num}`,
                  mensaje: 'Solo se anulan notas que no se usaron. Se revierte el stock de la devolución. No se puede deshacer.',
                  peligro: true,
                  textoConfirmar: 'Anular nota',
                  campos: [{ nombre: 'motivo', etiqueta: 'Motivo', tipo: 'textarea', requerido: true, maxlength: 200, ayuda: 'Mínimo 5 caracteres.' }],
                  validarExtra: (v) => (String(v['motivo'] ?? '').trim().length < 5 ? 'Escribe el motivo (mínimo 5 caracteres).' : null),
                  alConfirmar: (v) => firstValueFrom(this.api.anular(String(n['id']), String(v['motivo']).trim())),
                  exito: 'Nota de crédito anulada.',
                }),
            } as AccionFila,
          ]
        : []),
    ];
  }

  /** Nota de cliente desde una factura de venta: elige la factura y luego las líneas y cantidades a devolver. */
  protected async nueva(): Promise<void> {
    this.error.set('');
    let opciones: { valor: string; texto: string }[];
    try {
      const fs = lista<Fila>((await firstValueFrom(this.facturas.listar({ estado: 'E', limit: 100 }))) as never).filter((f) => f['ventaId'] && !esConsumidorFinal(f));
      opciones = fs.map((f) => ({ valor: String(f['ventaId']), texto: `Factura ${numeroFactura(f)} · venta ${f['ventaId']} · ${formatearPrecio(f['total'])}` }));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar las facturas.'));
      return;
    }
    if (!opciones.length) {
      this.error.set('No hay facturas a clientes identificados para devolver. Las facturas a consumidor final no admiten nota de crédito (SRI).');
      return;
    }
    const eleccion = await this.formularios.abrir({
      titulo: 'Nueva nota de crédito',
      mensaje: 'Elige la factura de la venta a devolver.',
      textoConfirmar: 'Continuar',
      campos: [{ nombre: 'venta', etiqueta: 'Factura', tipo: 'select', requerido: true, buscable: true, opciones, ayuda: 'Las facturas a consumidor final no admiten nota de crédito (SRI).' }],
    });
    if (!eleccion) return;
    await this.devolverVenta(String(eleccion.valores['venta']));
  }

  /** Líneas y cantidades a devolver de una venta (también se usa desde Ventas). */
  async devolverVenta(ventaId: string): Promise<string | null> {
    try {
      const venta = datos(await firstValueFrom(this.ventas.detalle(ventaId)));
      const devuelto: Record<string, number> = {};
      if (venta['clienteId']) {
        const notas = lista<Fila>((await firstValueFrom(this.api.listar({ tipo: 'C', clienteId: String(venta['clienteId']), limit: 100 })).catch(() => [])) as never).filter((n) => String(n['ventaId']) === ventaId && n['estado'] !== 'X');
        const detalles = await Promise.all(notas.map((n) => firstValueFrom(this.api.detalle(String(n['id']))).then(datos, () => ({}) as Fila)));
        detalles.forEach((n) => ((n['detalle'] as Fila[] | undefined) ?? []).forEach((d) => (devuelto[String(d['productoId'])] = (devuelto[String(d['productoId'])] ?? 0) + (Number(d['cantidad']) || 0))));
      }
      const lineas = lineasDevolvibles(venta, devuelto);
      if (!lineas.some((l) => l.disponible > 0)) {
        this.error.set('Todo lo vendido en esta venta ya fue devuelto.');
        return null;
      }
      const campos: CampoDialogo[] = lineas.flatMap((l, i) => [
        { nombre: `cantidad-${i}`, etiqueta: `${l.nombre}: a devolver (vendido ${l.vendido}, ya devuelto ${l.devuelto}, máximo ${l.disponible})`, tipo: 'number' as const, min: 0, max: l.disponible, paso: '1', inputmode: 'numeric', valor: 0, soloLectura: l.disponible === 0 },
        { nombre: `destino-${i}`, etiqueta: `${l.nombre}: destino`, tipo: 'select' as const, valor: 'R', opciones: Object.entries(DESTINOS).map(([valor, texto]) => ({ valor, texto })) },
      ]);
      campos.push({ nombre: 'motivo', etiqueta: 'Motivo', tipo: 'textarea', requerido: true, maxlength: 200 });
      const m = await this.formularios.formulario({
        titulo: `Registrar devolución de la venta ${ventaId}`,
        mensaje: 'Se emite una nota de crédito con saldo a favor del cliente; no se devuelve dinero por la caja. Se usa el precio y el IVA cobrados en la venta.',
        textoConfirmar: 'Emitir nota de crédito',
        campos,
        validarExtra: (v) => errorDevolucion(lineas, v),
        alConfirmar: (v) => firstValueFrom(this.api.devolverVenta(ventaId, cuerpoDevolucion(lineas, v))),
        exito: (r) => {
          const n = datos(r);
          return `Nota de crédito ${n['numComprobante'] ?? n['id'] ?? ''} emitida por ${formatearPrecio(n['total'])}.`;
        },
      });
      if (m) {
        this.exito.set(m);
        await this.listar();
      }
      return m;
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo preparar la devolución.'));
      return null;
    }
  }
}
