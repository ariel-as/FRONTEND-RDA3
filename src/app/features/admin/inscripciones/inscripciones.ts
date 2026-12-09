import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ClientesApi, InscripcionesApi, MembresiasAdminApi } from '../../../core/api/fase2.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { fechaCorta, formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { DetalleDialogoService } from '../../../shared/detalle-dialogo/detalle-dialogo.service';
import { FacturaDialogoService } from '../../../shared/factura/factura-dialogo.service';
import { FormGroup } from '@angular/forms';
import { FormularioDialogoService, Valores } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { hoyGimnasio } from '../caja/caja.logic';
import { InscripcionNueva } from './inscripcion-nueva';
import {
  aceptaAcompanantes,
  cuerpoRenovar,
  insigniaSuspension,
  opcionesAdministradores,
  opcionesPlanes,
  opcionesPromociones,
  precioConDescuento,
  precioPlan,
  promocionDe,
  planDeInscripcion,
  promocionesVigentes,
  puedeAgregarAcompanante,
  puedeCobrarInscripcion,
  requiereAutorizacion,
  sinPasesDiarios,
} from './inscripciones.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';
import { opcionesDeClientes } from '../../../shared/opciones-clientes';

type Fila = Record<string, unknown>;

/** Cédula de un integrante (el servidor puede enviarla como clienteId, cedula o id). */
const cedulaDe = (x: Fila): string => String(x['clienteId'] ?? x['cedula'] ?? (x['cliente'] as Fila | undefined)?.['cedula'] ?? x['id'] ?? '');
const esTitular = (x: Fila): boolean => [true, 'S', 'T', 'TITULAR'].includes((x['esTitular'] ?? x['titular'] ?? x['rol'] ?? x['tipo']) as never);
/** Acompañantes de la inscripción: los integrantes que no son el titular. */
export function acompanantesDe(integrantes: Fila[], titularId: string): Fila[] {
  return integrantes.filter((x) => !esTitular(x) && cedulaDe(x) !== titularId);
}
const nombreIntegrante = (x: Fila): string => {
  const c = (x['cliente'] as Fila | undefined) ?? x;
  const nombre = `${c['nombre'] ?? ''} ${c['apellido'] ?? ''}`.trim();
  return nombre ? `${nombre} — ${cedulaDe(x)}` : cedulaDe(x);
};

/** `/admin/inscripciones` (admin-inscripciones.controller.js): crear, cobrar las pendientes, integrantes, renovar, suspender y anular. */
@Component({
  selector: 'app-inscripciones',
  imports: [ReactiveFormsModule, PageHeader, Mensaje, BotonAccion, TablaDatos, AccionesFila, InsigniaEstado, InscripcionNueva],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Inscripciones" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Inscripciones' }]">
      @if (puedeGestionar() && !creando()) {
        <app-boton-accion accion icono="person-plus" (pulsado)="nueva()">Nueva inscripción</app-boton-accion>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />

    @if (creando()) {
      <app-inscripcion-nueva [planes]="planes()" (creada)="alCrear($event)" (cancelada)="creando.set(false)" />
    }

    <section class="card card-body mb-4" aria-labelledby="titulo-lista-inscripciones">
      <h2 id="titulo-lista-inscripciones" class="h5">Listado</h2>
      <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); filtrar()">
        <div class="col-6 col-md-3">
          <label class="form-label" for="filtro-inscripcion-estado">Estado</label>
          <select id="filtro-inscripcion-estado" class="form-select" [value]="estado()" (change)="estado.set($any($event.target).value); filtrar()">
            <option value="">Todos</option>
            <option value="P">Pendiente de pago</option>
            <option value="A">Activa</option>
            <option value="V">Vencida</option>
            <option value="S">Suspendida</option>
            <option value="X">Anulada</option>
          </select>
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label" for="filtro-inscripcion-canal">Canal</label>
          <select id="filtro-inscripcion-canal" class="form-select" [value]="canal()" (change)="canal.set($any($event.target).value); filtrar()">
            <option value="">Todos</option>
            <option value="W">Web</option>
            <option value="L">Local</option>
          </select>
        </div>
        <div class="col-12 col-md-3">
          <label class="form-label" for="filtro-inscripcion-cliente">Cédula del cliente</label>
          <input id="filtro-inscripcion-cliente" class="form-control" type="search" inputmode="numeric" maxlength="10" autocomplete="off" [value]="clienteId()" (input)="clienteId.set($any($event.target).value); filtrarEnUnRato()" />
        </div>
        <div class="col-12 col-md-auto pf-accion-campo">
          <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
        </div>
        <div class="col-12 d-flex flex-wrap align-items-center gap-3">
          <div class="form-check form-switch pf-interruptor mb-0">
            <input id="filtro-inscripcion-diarios" class="form-check-input" type="checkbox" role="switch" [checked]="ocultarDiarios()" (change)="ocultarDiarios.set($any($event.target).checked)" />
            <label class="form-check-label" for="filtro-inscripcion-diarios">Ocultar pases diarios</label>
          </div>
          <button type="button" class="btn btn-outline-secondary" [attr.aria-pressed]="webPendientes()" [class.active]="webPendientes()" (click)="alternarWebPendientes()">Web pendientes de cobro</button>
        </div>
      </form>
      <app-tabla-datos
        [columnas]="columnas()"
        [filas]="filasVisibles()"
        titulo="Inscripciones"
        [cargando]="cargando()"
        [buscable]="false"
        [servidor]="true"
        [totalServidor]="total()"
        [paginaServidor]="pagina()"
        [tamPagina]="limite"
        vacioTitulo="No hay inscripciones"
        vacioMensaje="Prueba con otro filtro o registra una nueva inscripción."
        (paginaCambio)="irAPagina($event)"
      >
        <ng-template #celda let-i let-c="columna">
          @switch (c.clave) {
            @case ('estado') {
              <app-insignia-estado tipo="inscripcion" [codigo]="i.estado" />
              @if (suspension(i); as s) {
                <span class="badge ms-1" [class.text-bg-warning]="s.enCurso" [class.text-bg-info]="!s.enCurso"><i class="bi bi-pause-circle" aria-hidden="true"></i> {{ s.texto }}</span>
              }
            }
            @case ('acciones') {
              <app-acciones-fila [acciones]="acciones(i)" (hecho)="alHacer()" />
            }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class Inscripciones implements OnInit {
  private readonly api = inject(InscripcionesApi);
  private readonly membresias = inject(MembresiasAdminApi);
  private readonly clientes = inject(ClientesApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly facturas = inject(FacturaDialogoService);
  private readonly detalle = inject(DetalleDialogoService);
  private espera?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
  }

  protected readonly limite = 20;
  protected readonly puedeGestionar = computed(() => this.permisos.puede('inscripciones:gestionar'));
  /** El entrenador solo lee inscripciones: no ve montos. */
  protected readonly verDinero = computed(() => this.permisos.puede(['inscripciones:gestionar', 'ventas', 'caja', 'facturas', 'reportes:todos']));

  protected readonly planes = signal<Fila[]>([]);
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly creando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly estado = signal('');
  protected readonly canal = signal('');
  protected readonly clienteId = signal('');
  protected readonly sinFactura = signal<Set<string>>(new Set());
  /** Oculta los pases diarios (planes de 1 día); activo por defecto y se aplica al momento. */
  protected readonly ocultarDiarios = signal(true);
  protected readonly filasVisibles = computed(() => (this.ocultarDiarios() ? sinPasesDiarios(this.filas(), this.planes()) : this.filas()));
  protected readonly webPendientes = computed(() => this.estado() === 'P' && this.canal() === 'W');

  protected readonly columnas = computed<ColumnaTabla<Fila>[]>(() => [
    { clave: 'id', titulo: 'N.º', valor: (i) => String(i['id'] ?? '') },
    { clave: 'plan', titulo: 'Plan', valor: (i) => String(i['plan'] ?? i['membresiaId'] ?? '') },
    { clave: 'titular', titulo: 'Titular', valor: (i) => this.titular(i) },
    { clave: 'fechaInicio', titulo: 'Inicio', valor: (i) => fechaCorta(i['fechaInicio']) },
    { clave: 'fechaFin', titulo: 'Fin', valor: (i) => fechaCorta(i['fechaFin']) },
    { clave: 'ingresosTotal', titulo: 'Ingresos', valor: (i) => String(i['ingresosTotal'] ?? 'Ilimitados') },
    { clave: 'canal', titulo: 'Canal', valor: (i) => (i['canal'] === 'W' ? 'Web' : 'Local') },
    ...(this.verDinero() ? [{ clave: 'total', titulo: 'Total', clase: 'text-end', valor: (i: Fila) => formatearPrecio(i['total']) }] : []),
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ]);

  ngOnInit(): void {
    void this.cargarPlanes();
    void this.listar();
    void this.actualizarSinFactura();
  }

  protected suspension(i: Fila): { texto: string; enCurso: boolean } | null {
    return insigniaSuspension(i, hoyGimnasio());
  }

  private titular(i: Fila): string {
    const t = i['titular'] as { nombre?: string; clienteId?: string } | undefined;
    return String(t?.nombre || t?.clienteId || '');
  }
  private titularId = (i: Fila): string => String((i['titular'] as { clienteId?: unknown } | undefined)?.clienteId ?? i['clienteId'] ?? '');

  private async cargarPlanes(): Promise<void> {
    if (this.planes().length) return;
    try {
      this.planes.set(lista<Fila>((await firstValueFrom(this.membresias.listar())) as never));
    } catch (e) {
      this.planes.set([]);
      this.error.set(`No se pudieron cargar los planes: ${mensajeDe(e, 'intenta de nuevo')}.`);
    }
  }

  private async actualizarSinFactura(): Promise<void> {
    this.sinFactura.set(await this.facturas.idsSinFactura());
  }

  private readonly peticiones = new UltimaPeticion();
  protected async listar(): Promise<void> {
    const vigente = this.peticiones.nueva();
    this.cargando.set(true);
    try {
      const r = (await firstValueFrom(this.api.listar({ page: this.pagina(), limit: this.limite, estado: this.estado(), canal: this.canal(), clienteId: this.clienteId().trim() }))) as Pagina<Fila> | Fila[] | null;
      if (!vigente()) return;
      this.filas.set(lista<Fila>(r as never));
      const pg = !Array.isArray(r) ? r?.pagination : undefined;
      this.total.set(pg?.total ?? this.filas().length);
      if (pg?.page) this.pagina.set(pg.page);
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar las inscripciones.'));
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }
  /** Campos de texto: filtra 400 ms después de la última tecla. */
  protected filtrarEnUnRato(): void {
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.filtrar(), 400);
  }
  protected filtrar(): void {
    clearTimeout(this.espera);
    this.pagina.set(1);
    void this.listar();
  }
  protected limpiar(): void {
    this.estado.set('');
    this.canal.set('');
    this.clienteId.set('');
    this.filtrar();
  }
  protected alternarWebPendientes(): void {
    const activo = this.webPendientes();
    this.estado.set(activo ? '' : 'P');
    this.canal.set(activo ? '' : 'W');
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

  protected async nueva(): Promise<void> {
    await this.cargarPlanes();
    this.exito.set('');
    this.creando.set(true);
  }

  protected async alCrear(r: Registro): Promise<void> {
    this.creando.set(false);
    this.error.set('');
    this.exito.set(`Inscripción ${r['id'] ?? ''} registrada y cobrada.`);
    void this.listar();
    if (r['id']) {
      const f = await this.facturas.ofrecer({ inscripcionId: r['id'] as number });
      if (f) {
        this.exito.set(`Inscripción ${r['id']} registrada y cobrada. ${f}`);
        void this.actualizarSinFactura();
        void this.listar();
      }
    }
  }

  /** Cobro de las pendientes de pago (las que vienen de la web) con el componente de pagos. */
  protected async cobrar(i: Fila): Promise<string | null> {
    const id = String(i['id']);
    const r = await this.formularios.abrir({
      titulo: `Cobrar la inscripción ${id}`,
      mensaje: `${i['plan'] ?? ''} · Titular: ${this.titular(i)}`,
      campos: [],
      textoConfirmar: 'Confirmar y cobrar',
      pagos: { total: Number(i['total'] ?? 0), cliente: this.titularId(i) },
      alConfirmar: (_, pagos) => firstValueFrom(this.api.cobrar(id, pagos)),
    });
    if (!r) return null;
    const f = await this.facturas.ofrecer({ inscripcionId: id });
    return f ? `Inscripción cobrada. ${f}` : 'Inscripción cobrada.';
  }

  private async tabla(tabla: string, params: Record<string, string>): Promise<Fila[]> {
    try {
      return lista<Fila>((await firstValueFrom(this.admin.tablaFilas(tabla, { limit: 100, ...params }))) as never);
    } catch {
      return [];
    }
  }

  /** Promociones vigentes del plan (membresia_promocion + promocion por fechas, igual que la inscripción nueva). */
  private async promocionesDelPlan(plan: string): Promise<Fila[]> {
    if (!plan) return [];
    const relaciones = await this.tabla('membresia_promocion', { membresiaId: plan });
    const promos = relaciones.length ? await this.tabla('promocion', {}) : [];
    return promocionesVigentes(relaciones, promos, hoyGimnasio());
  }

  protected async renovar(i: Fila): Promise<string | null> {
    await this.cargarPlanes();
    const id = String(i['id']);
    const planes = this.planes();
    const promos = signal<Fila[]>([]);
    const administradores = signal<Fila[]>([]);
    let planCargado: string | null = null;
    let admCargados = false;
    const total = (v: Valores): number => precioConDescuento(precioPlan(planes, v['membresiaId']), promocionDe(promos(), v['promocionId'])?.['porcentaje']);
    const alCambiar = (v: Valores, form: FormGroup): void => {
      const plan = String(v['membresiaId'] ?? '');
      if (plan !== planCargado) {
        planCargado = plan;
        promos.set([]);
        if (v['promocionId']) form.patchValue({ promocionId: '', empAutorizaId: '' });
        void this.promocionesDelPlan(plan).then((l) => {
          if (planCargado === plan) promos.set(l);
        });
      }
      if (!admCargados && requiereAutorizacion(promos(), v['promocionId'])) {
        admCargados = true;
        void this.tabla('empleado', { cargoId: 'ADM', estado: 'A' }).then((l) => administradores.set(l));
      }
    };
    return this.formularios.formulario({
      titulo: `Renovar la inscripción ${id}`,
      textoConfirmar: 'Confirmar y cobrar',
      campos: [
        { nombre: 'membresiaId', etiqueta: 'Plan', tipo: 'select', requerido: true, opciones: opcionesPlanes(planes), valor: String(i['membresiaId'] ?? '') },
        { nombre: 'promocionId', etiqueta: 'Promoción vigente para el plan', tipo: 'select', opcionesDe: () => opcionesPromociones(promos()), ayuda: 'Solo las promociones vigentes ligadas al plan elegido.' },
        { nombre: 'empAutorizaId', etiqueta: 'ADM que autoriza la promoción', tipo: 'select', requerido: true, opcionesDe: () => opcionesAdministradores(administradores()), visibleSi: (v) => requiereAutorizacion(promos(), v['promocionId']) },
      ],
      alCambiar,
      pagos: {
        total,
        cliente: this.titularId(i),
        visibleSi: (v) => Boolean(v['membresiaId']),
        nota: (v) => {
          if (!v['membresiaId']) return '';
          const promo = promocionDe(promos(), v['promocionId']);
          const desc = promo ? ` (incluye ${promo['porcentaje'] ?? 0} % de descuento)` : '';
          return `Total estimado: ${formatearPrecio(total(v))}${desc}. Si hay cambio de IVA, el servidor indicará el total exacto.`;
        },
      },
      alConfirmar: (v, pagos) => firstValueFrom(this.api.renovar(id, cuerpoRenovar(v, pagos))),
      exito: 'Inscripción renovada.',
    });
  }

  /** Personas que admite el plan de la inscripción (titular incluido). */
  private personasDe(i: Fila): number {
    const plan = planDeInscripcion(this.planes(), i);
    return Number(i['personas'] ?? i['numPersonas'] ?? plan?.['personas'] ?? plan?.['numPersonas'] ?? 1);
  }

  /** Con la lista de integrantes en la fila se sabe si hay acompañantes; con solo el conteo, si pasa de 1; sin datos se consulta al abrir el diálogo. */
  private podriaTenerAcompanantes(i: Fila): boolean {
    if (Array.isArray(i['integrantes'])) return acompanantesDe(i['integrantes'] as Fila[], this.titularId(i)).length > 0;
    const n = Number(i['integrantes'] ?? i['numIntegrantes'] ?? i['totalIntegrantes']);
    return Number.isFinite(n) && n > 0 ? n > 1 : true;
  }

  /** Integrantes de la fila o, si no los trae, del detalle (solo al abrir el diálogo). */
  private async integrantes(i: Fila): Promise<Fila[]> {
    if (Array.isArray(i['integrantes'])) return i['integrantes'] as Fila[];
    const r = (await firstValueFrom(this.api.detalle(String(i['id'])))) as Fila | null;
    const d = ((r?.['data'] as Fila | undefined) ?? r ?? {}) as Fila;
    return Array.isArray(d['integrantes']) ? (d['integrantes'] as Fila[]) : [];
  }

  protected async agregarAcompanante(i: Fila): Promise<string | null> {
    const id = String(i['id']);
    const ya = new Set([this.titularId(i), ...(await this.integrantes(i)).map(cedulaDe)]);
    const opciones = signal<{ valor: string; texto: string }[]>([]);
    void firstValueFrom(this.clientes.listar({ limit: 200 }))
      .then((r) => opciones.set(opcionesDeClientes(r).filter((o) => !ya.has(o.valor)).map((o) => ({ valor: o.valor, texto: o.texto === o.valor ? o.valor : `${o.texto} — ${o.valor}` }))))
      .catch(() => opciones.set([]));
    return this.formularios.formulario({
      titulo: 'Agregar acompañante',
      campos: [{ nombre: 'clienteId', etiqueta: 'Acompañante', tipo: 'select', buscable: true, requerido: true, opcionesDe: () => opciones(), ayuda: 'Busca por nombre o cédula. Si no está registrado, créalo antes en Clientes.' }],
      alConfirmar: (v) => firstValueFrom(this.api.agregarIntegrante(id, String(v['clienteId']))),
      exito: 'Acompañante agregado.',
    });
  }

  protected async quitarAcompanante(i: Fila): Promise<string | null> {
    const id = String(i['id']);
    const lista = acompanantesDe(await this.integrantes(i), this.titularId(i));
    if (!lista.length) return this.formularios.formulario({ titulo: 'Quitar acompañante', mensaje: 'Esta inscripción no tiene acompañantes.', campos: [], textoConfirmar: 'Entendido' }).then(() => null);
    return this.formularios.formulario({
      titulo: 'Quitar acompañante',
      mensaje: 'Solo se puede quitar a un acompañante que todavía no tenga entradas.',
      peligro: true,
      textoConfirmar: 'Quitar',
      campos: [{ nombre: 'cedula', etiqueta: 'Acompañante', tipo: 'select', requerido: true, opciones: lista.map((x) => ({ valor: cedulaDe(x), texto: nombreIntegrante(x) })), valor: lista.length === 1 ? cedulaDe(lista[0]) : '' }],
      alConfirmar: (v) => firstValueFrom(this.api.quitarIntegrante(id, String(v['cedula']))),
      exito: 'Acompañante quitado.',
    });
  }

  protected acciones(i: Fila): AccionFila[] {
    const id = String(i['id']);
    const estado = String(i['estado']);
    const acc: AccionFila[] = [{ texto: 'Detalle', permiso: 'inscripciones:leer', etiqueta: `Detalle de la inscripción ${id}`, ejecutar: () => this.detalle.ver(`Inscripción ${id}`, () => this.api.detalle(id)) }];
    if (puedeCobrarInscripcion(i)) acc.push({ texto: 'Cobrar', permiso: 'inscripciones:gestionar', etiqueta: `Cobrar la inscripción ${id}`, ejecutar: () => this.cobrar(i) });
    if (aceptaAcompanantes(i) && this.personasDe(i) > 1) {
      if (puedeAgregarAcompanante(i, this.planes()))
        acc.push({ texto: 'Agregar acompañante', permiso: 'inscripciones:gestionar', etiqueta: `Agregar acompañante a la inscripción ${id}`, ejecutar: () => this.agregarAcompanante(i) });
      if (this.podriaTenerAcompanantes(i))
        acc.push({ texto: 'Quitar acompañante', permiso: 'inscripciones:gestionar', etiqueta: `Quitar acompañante de la inscripción ${id}`, ejecutar: () => this.quitarAcompanante(i) });
    }
    if (['A', 'V'].includes(estado)) acc.push({ texto: 'Renovar', permiso: 'inscripciones:gestionar', etiqueta: `Renovar la inscripción ${id}`, ejecutar: () => this.renovar(i) });
    // Acción principal según el estado: Cobrar si está pendiente; si no, Renovar o Detalle (nunca las de acompañantes).
    const principal = acc.find((a) => a.texto === 'Cobrar') ?? acc.find((a) => a.texto === 'Renovar') ?? acc[0];
    principal.principal = true;
    if (estado === 'A') {
      acc.push({
        texto: 'Suspender',
        permiso: 'inscripciones:gestionar',
        etiqueta: `Suspender la inscripción ${id}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: `Suspender la inscripción ${id}`,
            mensaje: 'Suspensión por motivo médico. Los días suspendidos se recuperan al final del plan.',
            textoConfirmar: 'Suspender',
            campos: [
              { nombre: 'fechaInicio', etiqueta: 'Desde', tipo: 'date', requerido: true },
              { nombre: 'fechaFin', etiqueta: 'Hasta', tipo: 'date', requerido: true },
              { nombre: 'motivo', etiqueta: 'Motivo', tipo: 'textarea', requerido: true, maxlength: 200 },
              { nombre: 'certificado', etiqueta: 'Número o detalle del certificado médico', requerido: true, maxlength: 100 },
            ],
            validarExtra: (v) => (String(v['fechaInicio']) > String(v['fechaFin']) ? 'La fecha inicial debe ser anterior a la final.' : null),
            alConfirmar: (v) => firstValueFrom(this.api.suspender(id, { fechaInicio: v['fechaInicio'], fechaFin: v['fechaFin'], motivo: v['motivo'], certificado: v['certificado'] })),
            exito: 'Inscripción suspendida.',
          }),
      });
    }
    if (estado === 'S') {
      acc.push({
        texto: 'Anular suspensión',
        permiso: 'inscripciones:anular',
        peligro: true,
        etiqueta: `Anular suspensión de la inscripción ${id}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: 'Anular suspensión',
            mensaje: 'El número de suspensión aparece en el detalle de la inscripción.',
            peligro: true,
            textoConfirmar: 'Anular suspensión',
            campos: [
              { nombre: 'suspensionId', etiqueta: 'Número de suspensión', tipo: 'number', paso: '1', min: 1, requerido: true, inputmode: 'numeric', ayuda: 'Lo encuentras en «Detalle» de esta inscripción.' },
              { nombre: 'motivo', etiqueta: 'Motivo', tipo: 'textarea', requerido: true, maxlength: 200 },
            ],
            alConfirmar: (v) => firstValueFrom(this.api.anularSuspension(Number(v['suspensionId']), String(v['motivo']))),
            exito: 'Suspensión anulada.',
          }),
      });
    }
    if (estado !== 'X' && this.sinFactura().has(`inscripcion:${id}`)) {
      acc.push({ texto: 'Generar factura', permiso: 'facturas:generar', etiqueta: `Generar factura de la inscripción ${id}`, ejecutar: () => this.facturas.ofrecer({ inscripcionId: id }) });
    }
    if (estado !== 'X') {
      acc.push({
        texto: 'Anular',
        permiso: 'inscripciones:anular',
        peligro: true,
        etiqueta: `Anular la inscripción ${id}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: `Anular la inscripción ${id}`,
            mensaje: 'Esta acción no se puede deshacer.',
            peligro: true,
            textoConfirmar: 'Anular inscripción',
            campos: [{ nombre: 'motivo', etiqueta: 'Motivo', tipo: 'textarea', requerido: true, maxlength: 200 }],
            alConfirmar: (v) => firstValueFrom(this.api.anular(id, String(v['motivo']))),
            exito: 'Inscripción anulada.',
          }),
      });
    }
    return acc;
  }
}
