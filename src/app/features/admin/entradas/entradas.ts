import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ClientesApi, EntradasApi } from '../../../core/api/fase2.api';
import { ApiError, lista, mensajeDe } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { ComboboxBusqueda, OpcionCombo } from '../../../shared/components/combobox-busqueda/combobox-busqueda';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';
import { FacturaDialogoService } from '../../../shared/factura/factura-dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { cedulaEcuatorianaValida } from '../../../shared/validators';
import { hoyGimnasio } from '../caja/caja.logic';
import {
  ESPERA_BUSQUEDA,
  POR_PAGINA_HISTORIAL,
  buscaSugerencias,
  cedulaAConsultar,
  cedulaEntrada,
  claseEntrada,
  clienteEntrada,
  duracion,
  filtrarHistorial,
  ingresoEntrada,
  paseConEntrada,
  planEntrada,
  salidaEntrada,
  sugerenciasClientes,
} from './entradas.logic';

type Fila = Record<string, unknown>;

export const PRECIO_PASE = 3;
export const PATRON_REFERENCIA = '^[A-Za-z0-9\\-]{4,30}$';
const datos = (r: unknown): Fila => ((r as { data?: Fila } | null)?.data ?? r ?? {}) as Fila;
const nombreDe = (x: unknown): string => String(typeof x === 'object' && x ? ((x as Fila)['nombre'] ?? '') : (x ?? ''));

/** Color de la barra de aforo (nunca solo color: también lleva el porcentaje en texto). */
export const claseAforo = (pct: number): string => (pct >= 90 ? 'bg-danger' : pct >= 70 ? 'bg-warning text-dark' : 'bg-success');

/** `/admin/entradas` (admin-entradas.controller.js): entrada por cédula, salida, aforo, pase diario. */
@Component({
  selector: 'app-entradas',
  imports: [ReactiveFormsModule, RouterLink, PageHeader, Mensaje, BotonAccion, ComboboxBusqueda, TablaDatos, AccionesFila],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Entradas y aforo" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Entradas y aforo' }]">
      <p descripcion class="mb-0">Registra quién entra y sale, y mira cuánta gente hay adentro.</p>
      @if (gestiona()) {
        <button accion type="button" class="btn btn-outline-secondary" (click)="paseDiario()"><i class="bi bi-ticket-perforated" aria-hidden="true"></i> Pase diario (cliente nuevo)</button>
      }
    </app-page-header>
    <app-mensaje tipo="exito" [texto]="exito()" />
    <app-mensaje tipo="error" [texto]="rechazo()" />

    <section class="card card-body mb-4" aria-labelledby="titulo-aforo">
      <h2 id="titulo-aforo" class="h5">Aforo actual</h2>
      <p class="mb-1" role="status" aria-live="polite">{{ textoAforo() }}</p>
      <div class="progress" role="progressbar" aria-label="Ocupación del gimnasio" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="pct()" [attr.aria-valuetext]="textoAforo() + ', ' + pct() + ' %'">
        <div class="progress-bar" [class]="claseBarra()" [style.width.%]="pct()">{{ pct() }} %</div>
      </div>
    </section>

    @if (gestiona()) {
      <section class="card card-body mb-4" aria-labelledby="titulo-entrada">
        <h2 id="titulo-entrada" class="h5">Registrar entrada</h2>
        <form class="row g-2 align-items-start" (submit)="$event.preventDefault(); consultar()" novalidate>
          <div class="col-12 col-md-6">
            <app-combobox-busqueda
              etiqueta="Cédula del cliente *"
              icono="search"
              idEntrada="cedula-entrada"
              placeholder="Cédula o nombre"
              [opciones]="sugerencias()"
              [formControl]="cedula"
              [obligatorio]="true"
              [ayuda]="errorCedula() ? '' : 'Desde 3 letras o números verás sugerencias; con los 10 dígitos pulsa Enter.'"
              textoVacio="Escribe al menos 3 letras o números."
              (busqueda)="buscarCliente($event)"
              (elegido)="alElegir($event)"
              (enterLibre)="consultar()"
            />
            @if (errorCedula()) {
              <div class="form-text text-danger" role="alert">{{ errorCedula() }}</div>
            }
          </div>
          <div class="col-12 col-md-auto pf-accion-campo">
            <app-boton-accion type="submit" icono="search" [cargando]="consultando()">Consultar</app-boton-accion>
          </div>
        </form>
        @if (acceso(); as a) {
          <div class="mt-3" aria-live="polite">
            <h3 class="h6">{{ a.nombre }}@if (a.inactivo) { (cliente inactivo) }</h3>
            @if (pase(); as p) {
              <div class="alert alert-success" role="status">
                @if (p.conEntrada) {
                  <p class="mb-0">Pase diario cobrado. La entrada de hoy ya quedó registrada.</p>
                } @else {
                  <p class="mb-2">Pase diario cobrado. Ya puede entrar.</p>
                  <button type="button" class="btn btn-success" (click)="entrar(p.inscripcion, null)">Registrar entrada</button>
                }
              </div>
            } @else {
              @for (i of a.inscripciones; track i['inscripcionId']) {
                <div class="border rounded p-2 mb-2">
                  <p class="mb-1">
                    <strong>{{ i['plan'] ?? i['membresiaId'] }}</strong> · Fin: {{ fecha(i['fechaFin']) }} ·
                    @if (i['ingresosTotal']) { Ingresos que quedan: {{ i['ingresosRestantes'] }} de {{ i['ingresosTotal'] }} } @else { Ingresos ilimitados }
                    @if (i['suspendida']) { · <strong>Suspendida</strong> }
                  </p>
                  <div class="d-flex flex-wrap gap-2">
                    <button type="button" class="btn btn-success" (click)="entrar(i, null)">Registrar entrada al gimnasio</button>
                    @for (c of clasesHoy(i); track c['horarioId']) {
                      <button type="button" class="btn btn-outline-success" (click)="entrar(i, c)">Entrada a {{ c['clase'] }} ({{ hora(c['horaInicio']) }})</button>
                    }
                  </div>
                </div>
              } @empty {
                <div class="alert alert-warning" role="alert">
                  <p class="mb-2"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> {{ a.nombre }} no tiene inscripciones activas: no tiene un plan vigente. Puede entrar hoy con un pase diario de {{ precioPase }}.</p>
                  <div class="d-flex flex-wrap gap-2">
                    <button type="button" class="btn btn-primary" (click)="paseDiario(consultada())"><i class="bi bi-ticket-perforated" aria-hidden="true"></i> Cobrar pase diario</button>
                    <a class="btn btn-outline-primary" routerLink="/admin/inscripciones" [queryParams]="{ cedula: consultada() }">Vender un plan</a>
                    <a class="btn btn-outline-secondary" routerLink="/admin/inscripciones" [queryParams]="{ estado: 'P', canal: 'W', clienteId: consultada() }">Ver inscripciones web pendientes</a>
                  </div>
                </div>
              }
            }
          </div>
        }
        @if (noRegistrada()) {
          <div class="mt-3"><a class="btn btn-outline-primary" routerLink="/admin/clientes" [queryParams]="{ cedula: consultada() }">Registrar cliente</a></div>
        }
      </section>

      <ul class="nav nav-tabs mb-3" role="tablist" aria-label="Secciones de entradas">
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link" [class.active]="pestana() === 'adentro'" role="tab" id="tab-adentro" aria-controls="panel-adentro" [attr.aria-selected]="pestana() === 'adentro'" (click)="ir('adentro')">Personas adentro</button>
        </li>
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link" [class.active]="pestana() === 'historial'" role="tab" id="tab-historial" aria-controls="panel-historial" [attr.aria-selected]="pestana() === 'historial'" (click)="ir('historial')">Historial</button>
        </li>
      </ul>

      @if (pestana() === 'adentro') {
        <section class="card card-body mb-4" id="panel-adentro" role="tabpanel" aria-labelledby="tab-adentro">
          <h2 class="visually-hidden">Personas adentro</h2>
          <app-tabla-datos [columnas]="columnas" [filas]="adentro()" titulo="Personas adentro" [cargando]="cargando()" [buscable]="false" vacioTitulo="No hay nadie adentro" vacioMensaje="Las entradas abiertas aparecen aquí hasta registrar su salida.">
            <ng-template #celda let-e let-c="columna">
              @if (c.clave === 'acciones') {
                <app-acciones-fila [acciones]="acciones(e)" (hecho)="refrescar()" />
              }
            </ng-template>
          </app-tabla-datos>
        </section>
      } @else {
        <section class="card card-body mb-4" id="panel-historial" role="tabpanel" aria-labelledby="tab-historial">
          <h2 class="visually-hidden">Historial de entradas</h2>
          <div class="row g-2 align-items-end mb-3">
            <div class="col-12 col-sm-auto">
              <label class="form-label" for="fecha-historial">Fecha</label>
              <input id="fecha-historial" class="form-control" type="date" [max]="hoy" [formControl]="fechaHistorial" (change)="cambiarFecha()" />
            </div>
            <div class="col-12 col-sm">
              <label class="form-label" for="filtro-historial">Buscar en esta página</label>
              <input id="filtro-historial" class="form-control" type="search" autocomplete="off" placeholder="Cliente, cédula, plan o clase" [value]="filtro()" (input)="filtro.set($any($event.target).value)" />
            </div>
          </div>
          <app-tabla-datos
            [columnas]="columnasHistorial"
            [filas]="historialVisible()"
            titulo="Historial de entradas"
            [cargando]="cargandoHistorial()"
            [buscable]="false"
            [servidor]="true"
            [totalServidor]="totalHistorial()"
            [paginaServidor]="paginaHistorial()"
            [tamPagina]="porPagina"
            vacioTitulo="No hay entradas"
            [vacioMensaje]="filtro() ? 'Ninguna entrada de esta página coincide con la búsqueda.' : 'No se registraron entradas en esta fecha.'"
            (paginaCambio)="irAPaginaHistorial($event)"
          />
        </section>
      }
    }
  `,
})
export class Entradas implements OnInit, OnDestroy {
  private readonly api = inject(EntradasApi);
  private readonly clientes = inject(ClientesApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly facturas = inject(FacturaDialogoService);

  protected readonly gestiona = computed(() => this.permisos.puede('entradas:gestionar'));
  protected readonly exito = signal('');
  protected readonly rechazo = signal('');
  protected readonly cedula = new FormControl('', { nonNullable: true });
  protected readonly errorCedula = signal('');
  protected readonly consultando = signal(false);
  protected readonly noRegistrada = signal(false);
  protected readonly acceso = signal<{ nombre: string; inactivo: boolean; inscripciones: Fila[] } | null>(null);
  /** Cédula de la última consulta (la de los enlaces, la entrada y el pase en contexto). */
  protected readonly consultada = signal('');
  /** Texto escrito en el combobox (la cédula si no se elige una sugerencia). */
  private readonly escrito = signal('');
  protected readonly sugerencias = signal<OpcionCombo[]>([]);
  /** Pase diario cobrado desde el resultado de la consulta. */
  protected readonly pase = signal<{ inscripcion: Fila; conEntrada: boolean } | null>(null);
  protected readonly precioPase = formatearPrecio(PRECIO_PASE);

  protected readonly pestana = signal<'adentro' | 'historial'>('adentro');
  protected readonly hoy = hoyGimnasio();
  protected readonly fechaHistorial = new FormControl(this.hoy, { nonNullable: true });
  protected readonly historial = signal<Fila[]>([]);
  protected readonly totalHistorial = signal(0);
  protected readonly paginaHistorial = signal(1);
  protected readonly cargandoHistorial = signal(false);
  protected readonly filtro = signal('');
  protected readonly historialVisible = computed(() => filtrarHistorial(this.historial(), this.filtro()));
  protected readonly porPagina = POR_PAGINA_HISTORIAL;
  protected readonly adentro = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  private readonly aforo = signal<{ adentro: number; max: number; disponible: number } | null>(null);
  protected readonly errorAforo = signal('');
  protected readonly pct = computed(() => {
    const a = this.aforo();
    return a?.max ? Math.min(100, Math.round((a.adentro / a.max) * 100)) : 0;
  });
  protected readonly claseBarra = computed(() => claseAforo(this.pct()));
  protected readonly textoAforo = computed(() => {
    const a = this.aforo();
    if (!a) return this.errorAforo() || 'Consultando el aforo…';
    return `${a.adentro} de ${a.max} personas${a.disponible === 0 ? ' (aforo completo)' : ''}`;
  });

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'cliente', titulo: 'Cliente', valor: (e) => nombreDe(e['cliente']) || String(e['clienteId'] ?? '') },
    { clave: 'ingreso', titulo: 'Ingreso', valor: (e) => String(e['horaIngreso'] ?? '').slice(0, 5) || fechaLocal(e['fecha']) },
    { clave: 'clase', titulo: 'Clase', valor: (e) => nombreDe(e['clase']) || (e['claseId'] ? `Clase ${e['claseId']}` : 'Gimnasio') },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  protected readonly columnasHistorial: ColumnaTabla<Fila>[] = [
    { clave: 'cliente', titulo: 'Cliente', valor: clienteEntrada },
    { clave: 'cedula', titulo: 'Cédula', valor: cedulaEntrada },
    { clave: 'plan', titulo: 'Plan/inscripción', valor: planEntrada },
    { clave: 'entrada', titulo: 'Entrada', valor: ingresoEntrada },
    {
      clave: 'salida',
      titulo: 'Salida',
      valor: (e) => salidaEntrada(e) || 'Adentro',
      insignia: (e) => (salidaEntrada(e) ? null : { texto: 'Adentro', variante: 'info', icono: 'door-open' }),
    },
    { clave: 'duracion', titulo: 'Duración', valor: (e) => duracion(ingresoEntrada(e), salidaEntrada(e)) || '—' },
    { clave: 'clase', titulo: 'Clase', valor: (e) => claseEntrada(e) || '—' },
  ];

  private reloj: ReturnType<typeof setInterval> | null = null;
  private espera: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    void this.refrescar();
    this.reloj = setInterval(() => void this.refrescar(), 60000);
  }
  ngOnDestroy(): void {
    if (this.reloj) clearInterval(this.reloj);
    if (this.espera) clearTimeout(this.espera);
  }

  protected fecha = fechaLocal;
  protected hora = (h: unknown): string => String(h ?? '').slice(0, 5);
  protected clasesHoy = (i: Fila): Fila[] => (i['clasesHoy'] as Fila[] | undefined) ?? [];

  protected async refrescar(): Promise<void> {
    await Promise.all([this.pintarAforo(), this.listar(), ...(this.pestana() === 'historial' ? [this.cargarHistorial()] : [])]);
  }

  protected ir(p: 'adentro' | 'historial'): void {
    this.pestana.set(p);
    if (p === 'historial') void this.cargarHistorial();
  }
  protected cambiarFecha(): void {
    this.paginaHistorial.set(1);
    void this.cargarHistorial();
  }
  protected irAPaginaHistorial(n: number): void {
    this.paginaHistorial.set(n);
    void this.cargarHistorial();
  }

  private async cargarHistorial(): Promise<void> {
    if (!this.gestiona()) return;
    const fecha = this.fechaHistorial.value || this.hoy;
    this.cargandoHistorial.set(true);
    try {
      const r = (await firstValueFrom(this.api.listar({ fecha, page: this.paginaHistorial(), limit: POR_PAGINA_HISTORIAL }))) as { pagination?: { total?: number } } | Fila[] | null;
      this.historial.set(lista<Fila>(r as never));
      this.totalHistorial.set((!Array.isArray(r) ? r?.pagination?.total : undefined) ?? this.historial().length);
    } catch (e) {
      this.rechazo.set(mensajeDe(e, 'No se pudo cargar el historial de entradas.'));
    } finally {
      this.cargandoHistorial.set(false);
    }
  }

  /** Sugerencias desde 3 caracteres, 300 ms después de la última tecla. */
  protected buscarCliente(texto: string): void {
    this.escrito.set(texto);
    if (this.espera) clearTimeout(this.espera);
    if (!buscaSugerencias(texto)) {
      this.sugerencias.set([]);
      return;
    }
    this.espera = setTimeout(() => void this.cargarSugerencias(texto.trim()), ESPERA_BUSQUEDA);
  }
  private async cargarSugerencias(buscar: string): Promise<void> {
    try {
      this.sugerencias.set(sugerenciasClientes(await firstValueFrom(this.clientes.listar({ limit: 10, buscar }))));
    } catch {
      this.sugerencias.set([]);
    }
  }
  protected alElegir(o: OpcionCombo | null): void {
    if (o) void this.consultar(o.valor);
  }

  private async pintarAforo(): Promise<void> {
    try {
      const a = datos(await firstValueFrom(this.api.aforo()));
      this.aforo.set({ adentro: Number(a['personasAdentro']) || 0, max: Number(a['aforoMax']) || 0, disponible: Number(a['disponible']) });
      this.errorAforo.set('');
    } catch (e) {
      this.errorAforo.set(mensajeDe(e, 'No se pudo consultar el aforo.'));
    }
  }

  private async listar(): Promise<void> {
    if (!this.gestiona()) return;
    this.cargando.set(true);
    try {
      this.adentro.set(lista<Fila>((await firstValueFrom(this.api.listar({ abiertas: 'S', limit: 100 }))) as never));
    } catch (e) {
      this.rechazo.set(mensajeDe(e, 'No se pudo cargar quién está adentro.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected acciones(e: Fila): AccionFila[] {
    const quien = nombreDe(e['cliente']) || String(e['clienteId']);
    return [
      {
        texto: 'Registrar salida',
        permiso: 'entradas:gestionar',
        etiqueta: `Registrar salida de ${quien}`,
        ejecutar: async () => {
          await firstValueFrom(this.api.salida(String(e['id'])));
          return 'Salida registrada.';
        },
      },
    ];
  }

  protected async consultar(cedula?: string, mantenerPase = false): Promise<void> {
    this.rechazo.set('');
    this.noRegistrada.set(false);
    this.acceso.set(null);
    if (!mantenerPase) this.pase.set(null);
    const c = (cedula ?? cedulaAConsultar(this.cedula.value, this.escrito())).trim();
    this.consultada.set(c);
    if (!/^\d{10}$/.test(c) || !cedulaEcuatorianaValida(c)) {
      this.errorCedula.set('Elige un cliente de la lista o escribe una cédula ecuatoriana válida de 10 dígitos.');
      return;
    }
    this.errorCedula.set('');
    this.consultando.set(true);
    try {
      const r = datos(await firstValueFrom(this.clientes.acceso(c)));
      const cli = (r['cliente'] as Fila | undefined) ?? {};
      const nombre = String(cli['nombre'] ?? c);
      const inscripciones = (r['inscripciones'] as Fila[] | undefined) ?? [];
      this.acceso.set({ nombre, inactivo: cli['estado'] === 'I', inscripciones });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        this.rechazo.set('La cédula no está registrada.');
        this.noRegistrada.set(true);
      } else this.rechazo.set(mensajeDe(e, 'No se pudo consultar la cédula.'));
    } finally {
      this.consultando.set(false);
    }
  }

  protected async entrar(i: Fila, clase: Fila | null): Promise<void> {
    this.rechazo.set('');
    const nombre = this.acceso()?.nombre ?? '';
    try {
      const r = datos(await firstValueFrom(this.api.registrar({ clienteId: this.consultada(), inscripcionId: i['inscripcionId'], ...(clase ? { claseId: clase['claseId'], horarioId: clase['horarioId'] } : {}) })));
      const restantes = r['ingresosRestantes'] !== null && r['ingresosRestantes'] !== undefined ? ` Le quedan ${r['ingresosRestantes']} ingresos.` : '';
      this.exito.set(`Entrada registrada: ${r['cliente'] ?? nombre}${r['clase'] ? ` a ${r['clase']}` : ''}.${restantes}`);
      this.limpiarConsulta();
      await this.refrescar();
    } catch (e) {
      this.rechazo.set(`Entrada rechazada: ${mensajeDe(e, 'no se pudo registrar.')}`);
    }
  }

  private limpiarConsulta(): void {
    this.acceso.set(null);
    this.pase.set(null);
    this.consultada.set('');
    this.escrito.set('');
    this.sugerencias.set([]);
    this.cedula.setValue('');
  }

  /**
   * Pase diario. Desde el encabezado (cliente nuevo) la cédula es opcional; desde el resultado de la consulta
   * llega cargada y, tras el cobro, el mismo resultado ofrece registrar la entrada.
   * La referencia solo se pide en transferencias.
   */
  protected async paseDiario(cedula = ''): Promise<void> {
    this.rechazo.set('');
    const r = await this.formularios.abrir<Fila>({
      titulo: 'Cobrar pase diario',
      mensaje: `Pase diario: ${formatearPrecio(PRECIO_PASE)}. La cédula es opcional: sin ella se factura a CONSUMIDOR FINAL.`,
      campos: [
        { nombre: 'clienteId', etiqueta: 'Cédula del cliente (opcional)', valor: cedula, maxlength: 10, inputmode: 'numeric', patron: '^\\d{10}$', mensajePatron: 'La cédula tiene 10 dígitos.' },
        { nombre: 'metodoPago', etiqueta: 'Forma de pago', tipo: 'select', requerido: true, valor: 'EF', opciones: [{ valor: 'EF', texto: 'Efectivo' }, { valor: 'TR', texto: 'Transferencia' }] },
        { nombre: 'referencia', etiqueta: 'Referencia de transferencia', maxlength: 30, ayuda: 'Solo para transferencias: de 4 a 30 letras, números o guiones.' },
      ],
      textoConfirmar: 'Cobrar pase',
      validarExtra: (v) => (v['metodoPago'] === 'TR' && !new RegExp(PATRON_REFERENCIA).test(String(v['referencia'] ?? '')) ? 'La referencia tiene entre 4 y 30 letras, números o guiones.' : null),
      alConfirmar: async (v) => {
        const c = String(v['clienteId'] ?? '').trim();
        return datos(await firstValueFrom(this.api.paseDiario({ ...(c ? { clienteId: c } : {}), metodoPago: v['metodoPago'], ...(v['metodoPago'] === 'TR' ? { referencia: String(v['referencia']).trim() } : {}) })));
      },
    });
    const pase = r?.resultado;
    if (!pase) return;
    if (cedula) {
      await this.consultar(cedula, true);
      const inscripcion = this.acceso()?.inscripciones[0] ?? { inscripcionId: pase['inscripcionId'] };
      this.pase.set({ inscripcion, conEntrada: paseConEntrada(pase) });
      this.exito.set('Pase diario cobrado.');
      await this.refrescar();
      const f = await this.facturas.ofrecer({ entradaId: pase['id'] as number });
      if (f) this.exito.set(`Pase diario cobrado. ${f}`);
      return;
    }
    this.exito.set('Pase diario cobrado y entrada registrada.');
    await this.refrescar();
    const f = await this.facturas.ofrecer({ entradaId: pase['id'] as number });
    if (f) this.exito.set(`Pase diario cobrado y entrada registrada. ${f}`);
  }
}
