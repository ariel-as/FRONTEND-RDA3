import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { CajaApi } from '../../../core/api/fase2.api';
import { lista, mensajeDe } from '../../../core/models/api.models';
import { fechaCorta, formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { opcionesDe } from '../productos/proveedores-producto';
import {
  NOTA_TRANSFERENCIAS,
  TIPOS_MOVIMIENTO,
  conceptoMovimiento,
  devolucionPorBanco,
  diferenciaEstimada,
  diferenciaTexto,
  hoyGimnasio,
  inicioSemana,
  metodoMovimiento,
  montoMovimiento,
  movimientoNegativo,
  movimientosOrdenados,
  resumenCierreSemanal,
  resumenEfectivo,
  resumenTransferencias,
  turnoAbierto,
} from './caja.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;
type Pestana = 'turno' | 'cuadres' | 'cierres';

/** `/admin/caja` (admin-caja.controller.js): turno actual, gastos y devoluciones, cierre de turno, cuadres y cierre semanal. */
@Component({
  selector: 'app-caja',
  imports: [CurrencyPipe, NgTemplateOutlet, PageHeader, Mensaje, BotonAccion, TablaDatos, EstadoVacio, InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #detalleTurno let-t let-titulo="titulo" let-vacio="vacio" let-nivel="nivel">
      <div aria-live="polite">
        <p class="fw-semibold mb-1" role="heading" [attr.aria-level]="nivel"><i class="bi bi-cash-stack" aria-hidden="true"></i> Efectivo (cajón)</p>
        <dl class="row text-center g-2 mb-3">
          @for (r of efectivo(t); track r.etiqueta) {
            <div class="col-6 col-md-3">
              <div class="h-100 rounded p-2" [class.border]="r.destacado" [class.border-2]="r.destacado" [class.border-primary]="r.destacado">
                <dt class="small text-body-secondary">{{ r.etiqueta }}@if (r.nota) {<span class="d-block fw-normal" style="font-size: .75rem">{{ r.nota }}</span>}</dt>
                <dd class="fw-bold mb-0" [class.fs-5]="!r.destacado" [class.fs-4]="r.destacado">{{ r.valor | currency: 'USD' }}</dd>
              </div>
            </div>
          }
        </dl>
        <p class="fw-semibold mb-1" role="heading" [attr.aria-level]="nivel"><i class="bi bi-bank" aria-hidden="true"></i> Transferencias (banco)</p>
        <dl class="row text-center g-2 mb-1">
          @for (r of transferencias(t); track r.etiqueta) {
            <div class="col-4 col-md-3">
              <dt class="small text-body-secondary">{{ r.etiqueta }}</dt>
              <dd class="fs-5 fw-bold mb-0">{{ r.valor | currency: 'USD' }}</dd>
            </div>
          }
        </dl>
        <p class="small text-body-secondary mb-3"><i class="bi bi-info-circle" aria-hidden="true"></i> {{ nota }}</p>
      </div>
      <p class="h6" role="heading" [attr.aria-level]="nivel">Movimientos</p>
      <app-tabla-datos [columnas]="colMovimientos" [filas]="movimientos(t)" [titulo]="titulo" [buscable]="false" vacioTitulo="Aún no hay movimientos" [vacioMensaje]="vacio">
        <ng-template #celda let-m let-col="columna">
          @if (col.clave === 'monto') {
            @if (negativo(m)) {
              <span class="text-danger text-nowrap"><i class="bi bi-arrow-up-right" aria-hidden="true"></i> {{ monto(m) }}</span>
            } @else {
              <span class="text-success text-nowrap"><i class="bi bi-arrow-down-left" aria-hidden="true"></i> {{ monto(m) }}</span>
            }
          } @else if (col.clave === 'metodoPago') {
            <span class="text-nowrap">{{ metodo(m) }}</span>
            @if (porBanco(m)) {
              <app-insignia-estado class="ms-1" [vista]="{ texto: 'Por banco', variante: 'info', icono: 'bank' }" />
            }
          }
        </ng-template>
      </app-tabla-datos>
    </ng-template>

    <app-page-header titulo="Caja" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Caja' }]" />
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje [tipo]="alerta() ? 'advertencia' : 'exito'" [texto]="exito()" />

    <ul class="nav nav-tabs mb-3" role="tablist" aria-label="Secciones de caja">
      @if (puedeOperar()) {
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link" [class.active]="pestana() === 'turno'" role="tab" id="tab-turno" aria-controls="panel-turno" [attr.aria-selected]="pestana() === 'turno'" (click)="ir('turno')">Turno actual</button>
        </li>
      }
      @if (puedeVer()) {
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link" [class.active]="pestana() === 'cuadres'" role="tab" id="tab-cuadres" aria-controls="panel-cuadres" [attr.aria-selected]="pestana() === 'cuadres'" (click)="ir('cuadres')">Cuadres</button>
        </li>
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link" [class.active]="pestana() === 'cierres'" role="tab" id="tab-cierres" aria-controls="panel-cierres" [attr.aria-selected]="pestana() === 'cierres'" (click)="ir('cierres')">Cierres semanales</button>
        </li>
      }
    </ul>

    @if (pestana() === 'turno' && puedeOperar()) {
      <section class="card card-body mb-4" id="panel-turno" role="tabpanel" aria-labelledby="tab-turno" [attr.aria-busy]="cargandoTurno()">
        @if (cargandoTurno()) {
          <p class="mb-0" role="status">Cargando el turno…</p>
        } @else if (turno(); as t) {
          <p class="mb-2">Turno <strong>{{ t['turno'] ?? t['turnoId'] }}</strong> del {{ fecha(t['fecha']) }} · Responsable: {{ t['empleado'] ?? t['empleadoId'] }} · Estado: <app-insignia-estado [vista]="{ texto: 'Abierto', variante: 'exito', icono: 'check-circle-fill' }" /></p>
          <div class="d-flex flex-wrap gap-2 mb-3">
            <button type="button" class="btn btn-primary" (click)="movimiento('EGR')"><i class="bi bi-box-arrow-up" aria-hidden="true"></i> Registrar gasto</button>
            <button type="button" class="btn btn-primary" (click)="movimiento('DEV')"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Registrar devolución</button>
            <button type="button" class="btn btn-outline-danger" (click)="cerrarTurno(t)"><i class="bi bi-lock" aria-hidden="true"></i> Cerrar turno</button>
          </div>
          <ng-container [ngTemplateOutlet]="detalleTurno" [ngTemplateOutletContext]="{ $implicit: t, titulo: 'Movimientos del turno', nivel: 2, vacio: 'Las ventas, gastos y devoluciones del turno aparecerán aquí.' }" />
        } @else if (errorTurno()) {
          <p class="mb-0" role="alert">{{ errorTurno() }}</p>
        } @else {
          <app-estado-vacio icono="safe" titulo="No hay un turno de caja abierto hoy" mensaje="Abre el turno con el saldo inicial en efectivo para empezar a cobrar." />
          <div class="text-center"><app-boton-accion icono="unlock" (pulsado)="abrirTurno()">Abrir turno</app-boton-accion></div>
        }
      </section>
    }

    @if (pestana() === 'cuadres' && puedeVer()) {
      <section class="card card-body mb-4" id="panel-cuadres" role="tabpanel" aria-labelledby="tab-cuadres">
        <div class="row g-2 align-items-start mb-3">
          <div class="col-6 col-md-3">
            <label class="form-label" for="cuadres-desde">Desde</label>
            <input id="cuadres-desde" type="date" class="form-control" [value]="desde()" (change)="desde.set($any($event.target).value); cargarCuadres()" />
          </div>
          <div class="col-6 col-md-3">
            <label class="form-label" for="cuadres-hasta">Hasta</label>
            <input id="cuadres-hasta" type="date" class="form-control" [value]="hasta()" (change)="hasta.set($any($event.target).value); cargarCuadres()" />
          </div>
          <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
            <button type="button" class="btn btn-outline-secondary" (click)="limpiarCuadres()">Limpiar</button>
          </div>
        </div>
        <app-tabla-datos [columnas]="colCuadres" [filas]="cuadres()" titulo="Cuadres de turno" [cargando]="cargandoCuadres()" vacioTitulo="No hay cuadres" vacioMensaje="Prueba con otro rango de fechas.">
          <ng-template #celda let-c let-col="columna">
            @if (col.clave === 'detalle') {
              <button type="button" class="btn btn-sm btn-outline-secondary" [attr.aria-expanded]="cuadreDetalle() === c" aria-controls="detalle-cuadre" (click)="verCuadre(c)">
                <i class="bi bi-eye" aria-hidden="true"></i> {{ cuadreDetalle() === c ? 'Ocultar' : 'Ver detalle' }}
              </button>
            }
          </ng-template>
        </app-tabla-datos>
        @if (cuadreDetalle(); as d) {
          <div class="border-top pt-3 mt-3" id="detalle-cuadre">
            <h2 class="h5">Detalle del cuadre: turno {{ d['turno'] ?? d['turnoId'] }} del {{ fecha(d['fecha']) }}</h2>
            <p class="mb-2">Responsable: {{ d['empleado'] ?? d['empleadoId'] }} · {{ turnoAbierto(d) ? 'Turno abierto' : diferencia(d) }}</p>
            <ng-container [ngTemplateOutlet]="detalleTurno" [ngTemplateOutletContext]="{ $implicit: d, titulo: 'Movimientos del cuadre', nivel: 3, vacio: 'Este cuadre no tiene movimientos registrados.' }" />
          </div>
        }
      </section>
    }

    @if (pestana() === 'cierres' && puedeVer()) {
      <section class="card card-body mb-4" id="panel-cierres" role="tabpanel" aria-labelledby="tab-cierres">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 class="h5 mb-0">Cierres semanales</h2>
          @if (puedeCierre()) {
            <app-boton-accion icono="lock" (pulsado)="cierreSemanal()">Cierre semanal</app-boton-accion>
          }
        </div>
        <app-tabla-datos [columnas]="colCierres" [filas]="cierres()" titulo="Cierres semanales" [cargando]="cargandoCierres()" vacioTitulo="Aún no hay cierres semanales" vacioMensaje="El cierre semanal agrupa los cuadres de la semana." />
      </section>
    }
  `,
})
export class Caja implements OnInit {
  private readonly api = inject(CajaApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly dialogo = inject(DialogoService);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly puedeOperar = computed(() => this.permisos.puede('caja:operar'));
  protected readonly puedeVer = computed(() => this.permisos.puede('caja'));
  protected readonly puedeCierre = computed(() => this.permisos.puede('caja:cierre'));

  protected readonly pestana = signal<Pestana>('turno');
  protected readonly turno = signal<Fila | null>(null);
  protected readonly cargandoTurno = signal(false);
  protected readonly errorTurno = signal('');
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly alerta = signal(false);
  protected readonly cuadres = signal<Fila[]>([]);
  protected readonly cierres = signal<Fila[]>([]);
  protected readonly cargandoCuadres = signal(false);
  protected readonly cargandoCierres = signal(false);
  protected readonly desde = signal(inicioSemana());
  protected readonly hasta = signal(hoyGimnasio());

  protected readonly fecha = fechaCorta;
  protected readonly colMovimientos: ColumnaTabla<Fila>[] = [
    { clave: 'fecha', titulo: 'Hora', valor: (m) => fechaLocal(m['fecha']) },
    { clave: 'tipo', titulo: 'Tipo', valor: (m) => TIPOS_MOVIMIENTO[String(m['tipo'])] ?? String(m['tipo'] ?? '') },
    { clave: 'metodoPago', titulo: 'Método', plantilla: true, valor: (m) => metodoMovimiento(m) },
    { clave: 'concepto', titulo: 'Concepto', valor: (m) => conceptoMovimiento(m) },
    { clave: 'monto', titulo: 'Monto', clase: 'text-end', plantilla: true, valor: (m) => montoMovimiento(m) },
  ];
  protected readonly colCuadres: ColumnaTabla<Fila>[] = [
    { clave: 'fecha', titulo: 'Fecha', valor: (c) => fechaCorta(c['fecha']) },
    { clave: 'turno', titulo: 'Turno', valor: (c) => String(c['turno'] ?? c['turnoId'] ?? '') },
    { clave: 'empleado', titulo: 'Responsable', valor: (c) => String(c['empleado'] ?? c['empleadoId'] ?? '') },
    { clave: 'saldoFinal', titulo: 'Esperado', clase: 'text-end', valor: (c) => formatearPrecio(c['saldoFinal']) },
    { clave: 'efectivoContado', titulo: 'Contado', clase: 'text-end', valor: (c) => (turnoAbierto(c) ? '—' : formatearPrecio(c['efectivoContado'])) },
    { clave: 'diferencia', titulo: 'Diferencia', valor: (c) => (turnoAbierto(c) ? 'Turno abierto' : diferenciaTexto(c['diferencia']).texto) },
    { clave: 'cierreCajaId', titulo: 'Cierre semanal', valor: (c) => (c['cierreCajaId'] ? `N.º ${c['cierreCajaId']}` : 'Pendiente') },
    { clave: 'detalle', titulo: 'Detalle', plantilla: true },
  ];
  protected readonly colCierres: ColumnaTabla<Fila>[] = [
    { clave: 'id', titulo: 'N.º', valor: (c) => String(c['id'] ?? '') },
    { clave: 'fechaDesde', titulo: 'Desde', valor: (c) => fechaCorta(c['fechaDesde']) },
    { clave: 'fechaHasta', titulo: 'Hasta', valor: (c) => fechaCorta(c['fechaHasta']) },
    { clave: 'totalEfectivo', titulo: 'Efectivo', clase: 'text-end', valor: (c) => formatearPrecio(c['totalEfectivo']) },
    { clave: 'totalTransf', titulo: 'Transferencias', clase: 'text-end', valor: (c) => formatearPrecio(c['totalTransf']) },
    { clave: 'totalEgresos', titulo: 'Egresos', clase: 'text-end', valor: (c) => formatearPrecio(c['totalEgresos']) },
    { clave: 'diferencia', titulo: 'Diferencia', clase: 'text-end', valor: (c) => formatearPrecio(c['diferencia']) },
    { clave: 'observacion', titulo: 'Observación', valor: (c) => String(c['observacion'] ?? '') },
  ];

  constructor() {
    // `/admin/caja#cierres` abre la pestaña de cierres (también desde «Cierres de caja» del menú).
    this.ruta.fragment.pipe(takeUntilDestroyed()).subscribe((f) => {
      if (f === 'cierres' && this.puedeVer()) this.ir('cierres');
    });
  }

  ngOnInit(): void {
    if (this.pestana() !== 'cierres') this.pestana.set(this.puedeOperar() ? 'turno' : 'cuadres');
    if (this.puedeOperar()) void this.pintarTurno();
    if (this.puedeVer()) {
      void this.cargarCuadres();
      void this.cargarCierres();
    }
  }

  protected ir(p: Pestana): void {
    this.pestana.set(p);
  }

  protected readonly efectivo = resumenEfectivo;
  protected readonly transferencias = resumenTransferencias;
  protected readonly nota = NOTA_TRANSFERENCIAS;
  protected readonly negativo = movimientoNegativo;
  protected readonly metodo = metodoMovimiento;
  protected readonly porBanco = devolucionPorBanco;
  protected readonly monto = montoMovimiento;
  protected readonly turnoAbierto = turnoAbierto;
  protected readonly diferencia = (c: Fila): string => diferenciaTexto(c['diferencia']).texto;
  protected readonly cuadreDetalle = signal<Fila | null>(null);
  protected verCuadre(c: Fila): void {
    this.cuadreDetalle.set(this.cuadreDetalle() === c ? null : c);
  }
  protected readonly movimientos = movimientosOrdenados;

  /** Turno abierto de hoy (si no hay, se ofrece abrirlo). */
  protected async pintarTurno(): Promise<void> {
    this.cargandoTurno.set(true);
    this.errorTurno.set('');
    try {
      const t = (await firstValueFrom(this.api.turnoAbierto())) as Fila | null;
      this.turno.set(t);
    } catch (e) {
      this.turno.set(null);
      this.errorTurno.set(mensajeDe(e, 'No se pudo cargar la caja.'));
    } finally {
      this.cargandoTurno.set(false);
    }
  }

  private readonly peticionesCuadres = new UltimaPeticion();
  protected async cargarCuadres(): Promise<void> {
    const vigente = this.peticionesCuadres.nueva();
    this.cargandoCuadres.set(true);
    try {
      const r = await firstValueFrom(this.api.turnos({ desde: this.desde(), hasta: this.hasta(), limit: 100 }));
      if (!vigente()) return;
      this.cuadres.set(lista<Fila>(r as never));
      this.cuadreDetalle.set(null);
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar los cuadres.'));
    } finally {
      if (vigente()) this.cargandoCuadres.set(false);
    }
  }
  protected limpiarCuadres(): void {
    this.desde.set(inicioSemana());
    this.hasta.set(hoyGimnasio());
    void this.cargarCuadres();
  }

  protected async cargarCierres(): Promise<void> {
    this.cargandoCierres.set(true);
    try {
      this.cierres.set(lista<Fila>((await firstValueFrom(this.api.cierres({ limit: 100 }))) as never));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los cierres.'));
    } finally {
      this.cargandoCierres.set(false);
    }
  }

  private avisar(texto: string | null, alerta = false): void {
    if (!texto) return;
    this.alerta.set(alerta);
    this.exito.set(texto);
  }

  protected async abrirTurno(): Promise<void> {
    let turnos: { valor: string; texto: string }[];
    try {
      turnos = opcionesDe(await firstValueFrom(this.admin.tablaOpciones('turno')));
    } catch (e) {
      this.error.set(`No se pudo cargar la lista de turnos: ${mensajeDe(e, 'intenta de nuevo')}.`);
      return;
    }
    const m = await this.formularios.formulario({
      titulo: 'Abrir turno de caja',
      textoConfirmar: 'Abrir turno',
      campos: [
        { nombre: 'turnoId', etiqueta: 'Turno', tipo: 'select', requerido: true, opciones: turnos },
        { nombre: 'saldoInicial', etiqueta: 'Saldo inicial en efectivo', tipo: 'number', min: 0, requerido: true, ayuda: 'El efectivo con el que empieza la caja.' },
      ],
      alConfirmar: (v) => firstValueFrom(this.api.abrir({ turnoId: v['turnoId'], saldoInicial: Number(v['saldoInicial']) })),
      exito: 'Turno abierto.',
    });
    this.avisar(m);
    if (m) await this.pintarTurno();
  }

  protected async movimiento(tipo: 'EGR' | 'DEV'): Promise<void> {
    const m = await this.formularios.formulario({
      titulo: tipo === 'EGR' ? 'Registrar gasto' : 'Registrar devolución',
      textoConfirmar: 'Registrar',
      campos: [
        { nombre: 'concepto', etiqueta: 'Concepto', tipo: 'textarea', requerido: true, maxlength: 200 },
        { nombre: 'monto', etiqueta: 'Monto', tipo: 'number', min: 0.01, requerido: true },
        // El backend exige el número de pago en las devoluciones (corrección de la referencia).
        ...(tipo === 'DEV' ? [{ nombre: 'pagoId', etiqueta: 'Número de pago a devolver', tipo: 'number' as const, paso: '1', min: 1, requerido: true, inputmode: 'numeric', ayuda: 'Solo para pagos anulados sin devolución registrada.' }] : []),
      ],
      alConfirmar: (v) =>
        firstValueFrom(this.api.movimiento({ tipo, concepto: String(v['concepto']), monto: Number(v['monto']), ...(v['pagoId'] ? { pagoId: Number(v['pagoId']) } : {}) })),
      exito: tipo === 'EGR' ? 'Gasto registrado.' : 'Devolución registrada.',
    });
    this.avisar(m);
    if (m) await this.pintarTurno();
  }

  /** Efectivo contado → resumen con la diferencia → confirmación → cierre. */
  protected async cerrarTurno(t: Fila): Promise<void> {
    const contado = await this.formularios.abrir({
      titulo: 'Cerrar turno de caja',
      mensaje: `Saldo esperado en caja: ${formatearPrecio(t['saldoFinal'])}. Cuenta el efectivo y escríbelo; después de cerrar no se puede modificar.`,
      textoConfirmar: 'Revisar resumen',
      campos: [{ nombre: 'efectivoContado', etiqueta: 'Efectivo contado', tipo: 'number', min: 0, requerido: true }],
    });
    if (!contado) return;
    const efectivo = Number(contado.valores['efectivoContado']);
    const estimada = diferenciaTexto(diferenciaEstimada(efectivo, t['saldoFinal']));
    const ok = await this.dialogo.confirmar({
      titulo: 'Confirmar cierre de turno',
      mensaje: 'Revisa el resumen antes de cerrar. Esta acción no se puede deshacer.',
      resumen: [`Saldo esperado: ${formatearPrecio(t['saldoFinal'])}`, `Efectivo contado: ${formatearPrecio(efectivo)}`, `Diferencia estimada: ${estimada.texto}`],
      textoConfirmar: 'Cerrar turno',
      peligro: true,
    });
    if (!ok) return;
    try {
      const r = (await firstValueFrom(this.api.cuadrar(t['id'] as number, efectivo))) as { data?: Fila } | Fila | null;
      const c = ((r as { data?: Fila })?.data ?? r ?? {}) as Fila;
      const d = diferenciaTexto(c['diferencia']);
      this.error.set('');
      this.avisar(`Turno cerrado. ${d.texto}`, d.tono !== 'cero');
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo cerrar el turno.'));
      return;
    }
    await this.pintarTurno();
    void this.cargarCuadres();
  }

  /** Cierre semanal: fechas → resumen estimado → confirmación → cierre. */
  protected async cierreSemanal(): Promise<void> {
    const r = await this.formularios.abrir<Fila[]>({
      titulo: 'Cierre semanal de caja',
      textoConfirmar: 'Revisar resumen',
      campos: [
        { nombre: 'fechaDesde', etiqueta: 'Desde', tipo: 'date', requerido: true, valor: inicioSemana() },
        { nombre: 'fechaHasta', etiqueta: 'Hasta', tipo: 'date', requerido: true, valor: hoyGimnasio() },
        { nombre: 'observacion', etiqueta: 'Observación', tipo: 'textarea', maxlength: 300 },
      ],
      validarExtra: (v) => (String(v['fechaDesde']) > String(v['fechaHasta']) ? 'La fecha inicial debe ser anterior a la final.' : null),
      alConfirmar: async (v) => lista<Fila>((await firstValueFrom(this.api.turnos({ desde: v['fechaDesde'] as string, hasta: v['fechaHasta'] as string, limit: 100 }))) as never),
    });
    if (!r) return;
    const desde = String(r.valores['fechaDesde']);
    const hasta = String(r.valores['fechaHasta']);
    const observacion = String(r.valores['observacion'] ?? '').trim();
    const ok = await this.dialogo.confirmar({
      titulo: 'Confirmar cierre semanal',
      resumen: resumenCierreSemanal(r.resultado ?? [], desde, hasta),
      textoConfirmar: 'Cerrar la semana',
      peligro: true,
    });
    if (!ok) return;
    try {
      await firstValueFrom(this.api.cierre({ fechaDesde: desde, fechaHasta: hasta, ...(observacion ? { observacion } : {}) }));
      this.error.set('');
      this.avisar('Cierre semanal registrado.');
      void this.cargarCuadres();
      void this.cargarCierres();
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo registrar el cierre semanal.'));
    }
  }
}
