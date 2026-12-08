import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { AliadosApi } from '../../../core/api/fase2.api';
import { Pagina, mensajeDe } from '../../../core/models/api.models';
import { PermisosService } from '../../../core/services/permisos.service';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';
import { CampoDialogo, FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { PantallaTabla } from '../../../shared/pantalla-tabla/pantalla-tabla';
import { ConfigPantallaTabla } from '../../../shared/pantalla-tabla/pantalla-tabla.logic';
import { normalizarOpciones } from '../tablas/tablas.logic';
import { cuerpoCobro, errorCobro, errorFiltrosComision, estadoComision, filasComisiones, metodoTexto, montoTexto, nombreAliado } from './aliados.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;

/** `/admin/aliados` (admin-aliados.controller.js): comisiones por periodo, cobrar comisión y profesionales aliados. */
@Component({
  selector: 'app-aliados',
  imports: [PageHeader, Mensaje, TablaDatos, PantallaTabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Aliados y comisiones" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Aliados y comisiones' }]">
      <p descripcion class="mb-0">Profesionales aliados y las comisiones que pagan por periodo.</p>
      @if (puedeCobrar()) {
        <button accion type="button" class="btn btn-primary" (click)="cobrar()"><i class="bi bi-cash-coin" aria-hidden="true"></i> Cobrar comisión</button>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    <section class="card card-body mb-4" aria-labelledby="titulo-comisiones">
      <h2 id="titulo-comisiones" class="h5">Comisiones de aliados</h2>
      <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); filtrar()">
        <div class="col-6 col-md-3"><label class="form-label" for="comisiones-desde">Desde</label><input class="form-control" type="date" id="comisiones-desde" [value]="desde()" (change)="desde.set($any($event.target).value); filtrar()" /></div>
        <div class="col-6 col-md-3"><label class="form-label" for="comisiones-hasta">Hasta</label><input class="form-control" type="date" id="comisiones-hasta" [value]="hasta()" (change)="hasta.set($any($event.target).value); filtrar()" /></div>
        <div class="col-12 col-md-3"><label class="form-label" for="comisiones-cedula">Cédula del aliado</label><input class="form-control" type="search" id="comisiones-cedula" inputmode="numeric" maxlength="10" [value]="cedula()" (input)="cedula.set($any($event.target).value.trim()); filtrarEnUnRato()" /></div>
        <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
          <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
        </div>
      </form>
      <app-tabla-datos [columnas]="columnas" [filas]="filas()" titulo="Comisiones de aliados" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="Sin comisiones" vacioMensaje="Registra una con «Cobrar comisión» o cambia el rango." (paginaCambio)="irAPagina($event)" />
    </section>
    @if (verAliados()) { <app-pantalla-tabla [config]="configAliados" /> }
  `,
})
export class Aliados implements OnInit {
  private readonly api = inject(AliadosApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private espera?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
  }

  protected readonly limite = 20;
  protected readonly puedeCobrar = computed(() => this.permisos.puede('aliados:cobrar'));
  protected readonly verAliados = computed(() => this.permisos.puede(['aliados:editar', 'tablas:leer', 'aliados']));
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly cedula = signal('');
  protected readonly configAliados: ConfigPantallaTabla = { tabla: 'profesional_aliado', titulo: 'Profesionales aliados', permisoEscritura: 'aliados:editar', mensajeExito: 'Registro guardado.' };

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'aliado', titulo: 'Aliado', valor: nombreAliado },
    { clave: 'fechaDesde', titulo: 'Desde', valor: (c) => fechaLocal(c['fechaDesde']) },
    { clave: 'fechaHasta', titulo: 'Hasta', valor: (c) => fechaLocal(c['fechaHasta']) },
    { clave: 'monto', titulo: 'Monto', valor: montoTexto },
    { clave: 'metodo', titulo: 'Método', valor: (c) => metodoTexto(c) || '—' },
    { clave: 'estado', titulo: 'Estado', valor: estadoComision },
  ];

  ngOnInit(): void {
    void this.listar();
  }

  private readonly peticiones = new UltimaPeticion();
  protected async listar(): Promise<void> {
    const vigente = this.peticiones.nueva();
    this.cargando.set(true);
    try {
      const p: Record<string, string | number> = { page: this.pagina(), limit: this.limite };
      if (this.desde()) p['desde'] = this.desde();
      if (this.hasta()) p['hasta'] = this.hasta();
      if (this.cedula()) p['cedula'] = this.cedula();
      const r = (await firstValueFrom(this.api.comisiones(p))) as Pagina<Fila> | Fila[] | null;
      if (!vigente()) return;
      this.filas.set(filasComisiones(r));
      this.total.set((!Array.isArray(r) ? r?.pagination?.total : undefined) ?? this.filas().length);
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar las comisiones.'));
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
    this.error.set(errorFiltrosComision(this.desde(), this.hasta(), this.cedula()));
    if (this.error()) return;
    this.pagina.set(1);
    void this.listar();
  }
  protected limpiar(): void {
    this.desde.set('');
    this.hasta.set('');
    this.cedula.set('');
    this.filtrar();
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected async cobrar(): Promise<void> {
    this.error.set('');
    this.exito.set('');
    let aliados: { valor: string; texto: string }[];
    try {
      aliados = normalizarOpciones(await firstValueFrom(this.admin.tablaOpciones('profesional_aliado')));
    } catch {
      // Sin la lista se pide la cédula escrita, como en la referencia.
      aliados = [];
    }
    const campoAliado: CampoDialogo = aliados.length
      ? { nombre: 'cedula', etiqueta: 'Profesional aliado', tipo: 'select', requerido: true, buscable: aliados.length > 8, opciones: aliados }
      : { nombre: 'cedula', etiqueta: 'Cédula del aliado', requerido: true, maxlength: 10, inputmode: 'numeric' };
    const m = await this.formularios.formulario({
      titulo: 'Cobrar comisión de un periodo',
      textoConfirmar: 'Registrar cobro',
      campos: [
        campoAliado,
        { nombre: 'fechaDesde', etiqueta: 'Desde', tipo: 'date', requerido: true },
        { nombre: 'fechaHasta', etiqueta: 'Hasta', tipo: 'date', requerido: true },
        { nombre: 'monto', etiqueta: 'Monto', tipo: 'number', min: 0.01, paso: '0.01', inputmode: 'decimal', requerido: true },
        { nombre: 'metodoPago', etiqueta: 'Método de pago', tipo: 'select', requerido: true, opciones: [{ valor: 'EF', texto: 'Efectivo' }, { valor: 'TR', texto: 'Transferencia' }], valor: 'EF' },
        { nombre: 'referencia', etiqueta: 'Referencia (obligatoria en transferencia)', maxlength: 30, visibleSi: (v) => v['metodoPago'] === 'TR' },
      ],
      validarExtra: errorCobro,
      alConfirmar: (v) => firstValueFrom(this.api.cobrar(String(v['cedula']), cuerpoCobro(v))),
      exito: 'Comisión cobrada.',
    });
    if (m) {
      this.exito.set(m);
      await this.listar();
    }
  }
}
