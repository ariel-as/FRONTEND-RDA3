import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { AsistenciaApi } from '../../../core/api/fase2.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';
import { FormularioDialogoService, OpcionCampo } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { PantallaTabla } from '../../../shared/pantalla-tabla/pantalla-tabla';
import { ConfigPantallaTabla, cuerpoCambioEstado } from '../../../shared/pantalla-tabla/pantalla-tabla.logic';
import { MetaTabla, claveFila, filasDe } from '../tablas/tablas.logic';
import { ESTADO_EMPLEADO, PATRON_HORA, atrasoTexto, cuerpoCorreccion, errorCorreccion, errorFiltros, hora, mensajeMarca, nombreEmpleado, observacionTexto } from './personal.logic';

type Fila = Record<string, unknown>;

/** `/admin/personal` (admin-personal y admin-asistencia): asistencia (reporte, registrar y corregir), empleados, cargos y turnos. */
@Component({
  selector: 'app-personal',
  imports: [PageHeader, Mensaje, TablaDatos, AccionesFila, PantallaTabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Personal" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Personal' }]">
      <p descripcion class="mb-0">Los empleados no se eliminan: se pasan a inactivos. La cuenta de usuario vinculada se muestra en solo lectura y se gestiona en Usuarios.</p>
    </app-page-header>
    <section class="card card-body mb-4" aria-labelledby="titulo-asistencia">
      <h2 id="titulo-asistencia" class="h5">Asistencia del personal</h2>
      <app-mensaje tipo="error" [texto]="error()" />
      <app-mensaje tipo="exito" [texto]="exito()" />
      @if (gestiona()) {
        <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault()">
          <div class="col-12 col-md-5">
            <label class="form-label" for="marcar-empleado">Registrar a</label>
            <select id="marcar-empleado" class="form-select" [value]="empleadoMarca()" (change)="empleadoMarca.set($any($event.target).value)">
              <option value="">Mi propia asistencia</option>
              @for (o of empleados(); track o.valor) { <option [value]="o.valor">{{ o.texto }}</option> }
            </select>
          </div>
          <div class="col-12 col-md-auto d-flex flex-wrap gap-2 pf-accion-campo">
            <button type="button" class="btn btn-outline-primary" [disabled]="marcando()" (click)="marcar('entrada')"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i> Registrar entrada</button>
            <button type="button" class="btn btn-outline-primary" [disabled]="marcando()" (click)="marcar('salida')"><i class="bi bi-box-arrow-right" aria-hidden="true"></i> Registrar salida</button>
          </div>
        </form>
      } @else {
        <p class="small text-body-secondary">Para marcar tu entrada o salida usa el dashboard.</p>
      }
      @if (verReporte()) {
        <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); filtrar()">
          <div class="col-6 col-md-3"><label class="form-label" for="asistencia-desde">Desde</label><input class="form-control" type="date" id="asistencia-desde" [value]="desde()" (change)="desde.set($any($event.target).value)" /></div>
          <div class="col-6 col-md-3"><label class="form-label" for="asistencia-hasta">Hasta</label><input class="form-control" type="date" id="asistencia-hasta" [value]="hasta()" (change)="hasta.set($any($event.target).value)" /></div>
          <div class="col-12 col-md-3"><label class="form-label" for="asistencia-empleado">Cédula del empleado (opcional)</label><input class="form-control" type="search" id="asistencia-empleado" inputmode="numeric" maxlength="10" [value]="empleado()" (input)="empleado.set($any($event.target).value.trim())" /></div>
          <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
            <button type="submit" class="btn btn-outline-primary">Ver reporte</button>
            <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
          </div>
        </form>
        <app-tabla-datos [columnas]="columnas" [filas]="filas()" titulo="Reporte de asistencia del personal" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="Sin registros" vacioMensaje="No hay asistencia en ese rango. Cambia las fechas o la cédula." (paginaCambio)="irAPagina($event)">
          <ng-template #celda let-a let-c="columna">
            @if (c.clave === 'acciones') { <app-acciones-fila [acciones]="acciones(a)" (hecho)="listar()" /> }
          </ng-template>
        </app-tabla-datos>
      }
    </section>
    @if (verEmpleados()) {
      @for (c of configs(); track c.tabla) { <app-pantalla-tabla [config]="c" /> }
    }
  `,
})
export class Personal implements OnInit {
  private readonly api = inject(AsistenciaApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);

  protected readonly limite = 20;
  protected readonly gestiona = computed(() => this.permisos.puede('asistencia:gestionar'));
  protected readonly verReporte = computed(() => this.permisos.puede(['asistencia:reporte', 'asistencia:gestionar']));
  // Sin empleados:leer (por ejemplo ENT) solo se muestra la asistencia.
  protected readonly verEmpleados = computed(() => this.permisos.puede('empleados'));
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly empleado = signal('');
  protected readonly empleados = signal<OpcionCampo[]>([]);
  protected readonly empleadoMarca = signal('');
  protected readonly marcando = signal(false);
  protected readonly configs = signal<ConfigPantallaTabla[]>([]);

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'empleado', titulo: 'Empleado', valor: (a) => nombreEmpleado(a) },
    { clave: 'fecha', titulo: 'Fecha', valor: (a) => fechaLocal(a['fecha']) },
    { clave: 'horaEntrada', titulo: 'Entrada', valor: (a) => hora(a['horaEntrada']) || '—' },
    { clave: 'horaSalida', titulo: 'Salida', valor: (a) => hora(a['horaSalida']) || '—' },
    { clave: 'atraso', titulo: 'Atraso', valor: (a) => atrasoTexto(a) || '—' },
    { clave: 'observacion', titulo: 'Observación', valor: (a) => observacionTexto(a) || '—' },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    if (this.verReporte()) void this.listar();
    if (this.verEmpleados()) void this.iniciarEmpleados();
  }

  private async filasDe(tabla: string): Promise<Fila[]> {
    try {
      return filasDe(await firstValueFrom(this.admin.tablaFilas(tabla, { limit: 200 })));
    } catch {
      // Sin la tabla auxiliar se muestran los códigos, como en la referencia.
      return [];
    }
  }

  private async iniciarEmpleados(): Promise<void> {
    const [cargos, turnos, empleados] = await Promise.all([this.filasDe('cargo'), this.filasDe('turno'), this.filasDe('empleado')]);
    this.empleados.set(empleados.filter((e) => e['estado'] !== 'I').map((e) => ({ valor: String(e['id']), texto: `${e['nombre'] || ''} ${e['apellido'] || ''}`.trim() || String(e['id']) })));
    const mapa = (xs: Fila[]): Map<string, string> => new Map(xs.map((x) => [String(x['id']), String(x['descripcion'] || x['id'])]));
    const mCargos = mapa(cargos);
    const mTurnos = mapa(turnos);
    this.configs.set([
      {
        tabla: 'empleado',
        titulo: 'Empleados',
        columnas: ['id', 'nombre', 'apellido', 'cargoId', 'turnoId', 'telefono', 'estado'],
        etiquetas: { id: 'Cédula' },
        defaults: { estado: 'A' },
        soloLecturaCampos: ['usuarioId'],
        opcionesFijas: { estado: ESTADO_EMPLEADO },
        formato: { cargoId: (v) => mCargos.get(String(v)) || String(v ?? ''), turnoId: (v) => mTurnos.get(String(v)) || String(v ?? ''), estado: (v) => ESTADO_EMPLEADO[String(v)] || String(v || 'vacío') },
        accionEliminar: (fila) =>
          fila['estado'] === 'A'
            ? { etiqueta: 'Desactivar', confirmar: `¿Desactivar al empleado ${fila['nombre'] || ''} ${fila['apellido'] || ''}?`, mensajeExito: 'Empleado desactivado.', ejecutar: () => this.desactivar(fila) }
            : null,
        mensajeExito: 'Empleado guardado.',
      },
      { tabla: 'cargo', titulo: 'Cargos', columnas: ['id', 'descripcion', 'sueldoBase'], etiquetas: { id: 'Código', sueldoBase: 'Sueldo base' }, mensajeExito: 'Cargo guardado.' },
      { tabla: 'turno', titulo: 'Turnos', columnas: ['id', 'descripcion', 'horaInicio', 'horaFin'], etiquetas: { id: 'Código' }, mensajeExito: 'Turno guardado.' },
    ]);
  }

  /** cambiarEstadoTabla('empleado', fila, 'I'). */
  private async desactivar(fila: Fila): Promise<unknown> {
    const meta = (await firstValueFrom(this.admin.tablaMeta('empleado'))) as MetaTabla;
    return firstValueFrom(this.admin.tablaEditar('empleado', claveFila(meta, fila), cuerpoCambioEstado(meta, fila, 'I')));
  }

  protected async listar(): Promise<void> {
    this.cargando.set(true);
    try {
      const p: Record<string, string | number> = { page: this.pagina(), limit: this.limite };
      if (this.desde()) p['desde'] = this.desde();
      if (this.hasta()) p['hasta'] = this.hasta();
      if (this.empleado()) p['empleadoId'] = this.empleado();
      const r = (await firstValueFrom(this.api.reporte(p))) as Pagina<Fila> | Fila[] | null;
      this.filas.set(lista<Fila>(r as never));
      this.total.set((!Array.isArray(r) ? r?.pagination?.total : undefined) ?? this.filas().length);
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo cargar el reporte de asistencia.'));
    } finally {
      this.cargando.set(false);
    }
  }
  protected filtrar(): void {
    this.error.set(errorFiltros(this.desde(), this.hasta(), this.empleado()));
    if (this.error()) return;
    this.pagina.set(1);
    void this.listar();
  }
  protected limpiar(): void {
    this.desde.set('');
    this.hasta.set('');
    this.empleado.set('');
    this.filtrar();
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected async marcar(tipo: 'entrada' | 'salida'): Promise<void> {
    this.error.set('');
    this.exito.set('');
    this.marcando.set(true);
    const cuerpo = this.empleadoMarca() ? { empleadoId: this.empleadoMarca() } : {};
    try {
      const r = (await firstValueFrom(tipo === 'entrada' ? this.api.entrada(cuerpo) : this.api.salida(cuerpo))) as Fila | null;
      this.exito.set(mensajeMarca(tipo, ((r?.['data'] as Fila) ?? r) || null));
      if (this.verReporte()) await this.listar();
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo registrar la asistencia.'));
    } finally {
      this.marcando.set(false);
    }
  }

  protected acciones(a: Fila): AccionFila[] {
    const quien = nombreEmpleado(a);
    return [
      {
        texto: 'Corregir',
        permiso: 'asistencia:gestionar',
        etiqueta: `Corregir la asistencia de ${quien} del ${fechaLocal(a['fecha'])}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: `Corregir asistencia de ${quien}`,
            mensaje: `Fecha: ${fechaLocal(a['fecha'])}. Deja vacía una hora para quitarla.`,
            campos: [
              { nombre: 'horaEntrada', etiqueta: 'Hora de entrada', tipo: 'time', valor: hora(a['horaEntrada']), patron: PATRON_HORA, mensajePatron: 'Formato HH:MM.' },
              { nombre: 'horaSalida', etiqueta: 'Hora de salida', tipo: 'time', valor: hora(a['horaSalida']), patron: PATRON_HORA, mensajePatron: 'Formato HH:MM.' },
              { nombre: 'observacion', etiqueta: 'Observación', tipo: 'textarea', maxlength: 200, valor: String(a['observacion'] ?? '') },
            ],
            validarExtra: errorCorreccion,
            alConfirmar: (v) => firstValueFrom(this.api.corregir(String(a['id']), cuerpoCorreccion(v))),
            exito: 'Asistencia corregida.',
          }),
      },
    ];
  }
}
