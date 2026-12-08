import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { RutinasApi } from '../../../core/api/fase2.api';
import { DetalleError, esApiError, lista, mensajeDe } from '../../../core/models/api.models';
import { PermisosService } from '../../../core/services/permisos.service';
import { SesionService } from '../../../core/services/sesion.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import {
  DiaEditor, EjercicioEditor, Ficha, LIMITES, NIVELES, OBJETIVOS, diaVacio, diasParaDetalle, ejercicioVacio, erroresFechas, estadoRutina, fechaTexto, hoyISO,
  menorFecha, motivoFicha, mover, nivelValor, nombreEntrenador, normalizarDias, normalizarFicha, notaGeneral, partesEjercicio, puedeEditarRutina, resumenRutina,
  rutaDia, rutaEjercicio, sumarDias, textoNivel, textoPlanFicha, textoRutinaFicha, ubicarCampo, validarRutina,
} from './rutinas.logic';

type Fila = Record<string, unknown>;
type CampoEj = keyof EjercicioEditor;
interface Vista { titulo: string; objetivo: string; nivel: string; periodo: string; nota: string; dias: DiaEditor[]; texto: string; correo: string; resumen: string }

/** `/admin/rutinas` (admin-rutinas.controller.js): ficha por cédula, asignar con plantilla precargada, ver, imprimir y editar. */
@Component({
  selector: 'app-rutinas',
  imports: [PageHeader, Mensaje, TablaDatos, AccionesFila, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Rutinas" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Rutinas' }]">
      <p descripcion class="mb-0">Consulta al cliente por cédula, asígnale una rutina desde la plantilla de su nivel o edita la vigente.</p>
    </app-page-header>
    <div class="no-imprimir-rutina">
      <app-mensaje tipo="error" [texto]="error()" />
      <app-mensaje tipo="exito" [texto]="exito()" />
    </div>

    @if (!editor() && !vista()) {
      <section class="card card-body mb-4" aria-labelledby="titulo-ficha">
        <h2 id="titulo-ficha" class="h5">Ficha del cliente</h2>
        <form class="row g-2 align-items-start" (submit)="$event.preventDefault(); consultar()">
          <div class="col-12 col-md-6">
            <label class="form-label" for="rutina-cedula">Cédula del cliente <span aria-hidden="true">*</span><span class="visually-hidden">obligatorio</span></label>
            <input #cedulaInput id="rutina-cedula" class="form-control" inputmode="numeric" maxlength="10" autocomplete="off" [value]="cedula()" (input)="cedula.set($any($event.target).value)" aria-describedby="rutina-cedula-ayuda" />
            <div id="rutina-cedula-ayuda" class="form-text">10 dígitos. Enter consulta.</div>
          </div>
          <div class="col-12 col-md-auto pf-accion-campo">
            <button type="submit" class="btn btn-primary" [disabled]="consultando()">
              @if (consultando()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> } @else { <i class="bi bi-search" aria-hidden="true"></i> } Consultar
            </button>
          </div>
        </form>
        @if (ficha(); as f) {
          <dl class="row mt-3 mb-2">
            <dt class="col-sm-3">Cliente</dt><dd class="col-sm-9">{{ f.nombre || f.cedula }}</dd>
            <dt class="col-sm-3">Nivel</dt><dd class="col-sm-9">{{ f.nivel || nivelTexto(f.nivelId) }}</dd>
            <dt class="col-sm-3">Plan</dt><dd class="col-sm-9">{{ planTexto(f) }}</dd>
            <dt class="col-sm-3">Rutina</dt><dd class="col-sm-9">{{ rutinaTexto(f) }}</dd>
          </dl>
          @if (motivo()) { <p class="text-body-secondary"><i class="bi bi-info-circle" aria-hidden="true"></i> {{ motivo() }}</p> }
          <div class="d-flex flex-wrap gap-2">
            @if (puedeAsignar()) { <button type="button" class="btn btn-outline-primary" (click)="abrirEditor(null)"><i class="bi bi-clipboard-plus" aria-hidden="true"></i> Asignar rutina</button> }
            @if (f.rutina && puedeEditarFicha()) { <button type="button" class="btn btn-outline-secondary" (click)="abrirEditor(fichaRutina())">Editar rutina</button> }
            @if (f.rutina) { <button type="button" class="btn btn-outline-secondary" (click)="ver(fichaRutina())">Ver rutina</button> }
          </div>
        }
      </section>
      <section class="card card-body mb-4" aria-labelledby="titulo-mis">
        <h2 id="titulo-mis" class="h5">Mis clientes con rutina</h2>
        <app-tabla-datos [columnas]="columnas" [filas]="filas()" titulo="Mis clientes con rutina" [cargando]="cargando()" [tamPagina]="20" vacioTitulo="Sin rutinas" vacioMensaje="Consulta un cliente por cédula y usa «Asignar rutina».">
          <ng-template #celda let-r let-c="columna">
            @if (c.clave === 'acciones') { <app-acciones-fila [acciones]="acciones(r)" /> }
          </ng-template>
        </app-tabla-datos>
      </section>
    }

    @if (editor(); as ed) {
      <section class="card card-body mb-4" aria-labelledby="titulo-editor">
        <h2 id="titulo-editor" class="h5">{{ ed.editar ? 'Editar rutina' : 'Asignar rutina' }}</h2>
        <p class="mb-2">Cliente: {{ ed.cliente }}</p>
        @if (ed.aviso) { <p class="alert alert-warning py-2" role="alert">{{ ed.aviso }} Se muestran los datos de la lista; revisa los ejercicios antes de guardar.</p> }
        @if (resumenErrores().length) {
          <div class="alert alert-danger" role="alert">
            <p class="fw-semibold mb-1"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> Revisa {{ resumenErrores().length }} {{ resumenErrores().length === 1 ? 'campo' : 'campos' }}:</p>
            <ul class="mb-0">@for (e of resumenErrores(); track e.campo) { <li><a [href]="'#' + idDe(e.campo)" (click)="$event.preventDefault(); enfocar(e.campo)">{{ e.mensaje }}</a></li> }</ul>
          </div>
        }
        <form [formGroup]="cabecera" (submit)="$event.preventDefault(); guardar()" novalidate>
          <fieldset class="row g-2 mb-3">
            <legend class="h6">Datos de la rutina</legend>
            <div class="col-12 col-md-6 col-lg-3">
              <label class="form-label" [for]="idDe('nivelId')">Nivel *</label>
              <select class="form-select" [id]="idDe('nivelId')" formControlName="nivelId" (change)="cambiarNivel()" [class.is-invalid]="err('nivelId')" [attr.aria-describedby]="err('nivelId') ? idDe('nivelId') + '-e' : null">
                @for (n of niveles; track n.valor) { <option [value]="n.valor">{{ n.texto }}</option> }
              </select>
              @if (err('nivelId')) { <div class="invalid-feedback" [id]="idDe('nivelId') + '-e'">{{ err('nivelId') }}</div> }
            </div>
            <div class="col-12 col-md-6 col-lg-3">
              <label class="form-label" [for]="idDe('objetivo')">Objetivo *</label>
              <select class="form-select" [id]="idDe('objetivo')" formControlName="objetivo">
                @for (o of ed.objetivos; track o) { <option [value]="o">{{ o }}</option> }
              </select>
            </div>
            <div class="col-6 col-lg-3">
              <label class="form-label" [for]="idDe('fechaInicio')">Desde *</label>
              <input type="date" class="form-control" [id]="idDe('fechaInicio')" formControlName="fechaInicio" [class.is-invalid]="err('fechaInicio')" />
              @if (err('fechaInicio')) { <div class="invalid-feedback">{{ err('fechaInicio') }}</div> }
            </div>
            <div class="col-6 col-lg-3">
              <label class="form-label" [for]="idDe('fechaFin')">Hasta *</label>
              <input type="date" class="form-control" [id]="idDe('fechaFin')" formControlName="fechaFin" [attr.max]="ed.finMax || null" [class.is-invalid]="err('fechaFin')" [attr.aria-describedby]="idDe('fechaFin') + '-a'" />
              @if (err('fechaFin')) { <div class="invalid-feedback">{{ err('fechaFin') }}</div> }
              @if (ed.finMax) { <div class="form-text" [id]="idDe('fechaFin') + '-a'">No puede pasar del {{ fecha(ed.finMax) }}.</div> }
            </div>
            <div class="col-12">
              <label class="form-label" [for]="idDe('detalle.nota')">Nota general (opcional)</label>
              <textarea class="form-control" rows="2" maxlength="120" [id]="idDe('detalle.nota')" formControlName="nota" [class.is-invalid]="err('detalle.nota')"></textarea>
              @if (err('detalle.nota')) { <div class="invalid-feedback">{{ err('detalle.nota') }}</div> }
            </div>
          </fieldset>

          @for (dia of dias(); track $index; let i = $index; let ultimoDia = $last) {
            <details class="border rounded mb-2" [open]="abiertos().has(i)" (toggle)="alternar(i, $any($event.target).open)">
              <summary class="p-2 fw-semibold">{{ dia.nombre || 'Día ' + (i + 1) }} · {{ dia.ejercicios.length }} {{ dia.ejercicios.length === 1 ? 'ejercicio' : 'ejercicios' }}</summary>
              <div class="px-3 pb-3">
                <label class="form-label small" [for]="idDe(rd(i) + '.nombre')">Nombre del día *</label>
                <input class="form-control form-control-sm" [id]="idDe(rd(i) + '.nombre')" maxlength="30" autocomplete="off" [value]="dia.nombre" (input)="nombreDia(i, $any($event.target).value)" [class.is-invalid]="err(rd(i) + '.nombre')" />
                @if (err(rd(i) + '.nombre')) { <div class="invalid-feedback">{{ err(rd(i) + '.nombre') }}</div> }
                <div class="d-flex flex-wrap gap-1 my-2">
                  <button type="button" class="btn btn-outline-secondary btn-sm" [disabled]="i === 0" (click)="moverDia(i, -1)">Subir día</button>
                  <button type="button" class="btn btn-outline-secondary btn-sm" [disabled]="ultimoDia" (click)="moverDia(i, 1)">Bajar día</button>
                  <button type="button" class="btn btn-outline-danger btn-sm" [disabled]="dias().length <= 1" (click)="quitarDia(i)">Quitar día</button>
                </div>
                @for (e of dia.ejercicios; track $index; let j = $index; let ultimo = $last) {
                  <fieldset class="border-top pt-2 mb-2">
                    <legend class="small fw-semibold mb-1">Ejercicio {{ j + 1 }}</legend>
                    <div class="row g-2">
                      <div class="col-12 col-md-8">
                        <label class="form-label small" [for]="idDe(re(i, j) + '.nombre')">Ejercicio *</label>
                        <input class="form-control form-control-sm" [id]="idDe(re(i, j) + '.nombre')" list="lista-ejercicios-rutina" maxlength="60" autocomplete="off" placeholder="Escribe o elige de la lista" [value]="e.nombre" (input)="campoEj(i, j, 'nombre', $any($event.target).value)" [class.is-invalid]="err(re(i, j) + '.nombre')" />
                        @if (err(re(i, j) + '.nombre')) { <div class="invalid-feedback">{{ err(re(i, j) + '.nombre') }}</div> }
                      </div>
                      <div class="col-12 col-md-4">
                        <label class="form-label small" [for]="idDe(re(i, j) + '.grupo')">Grupo muscular</label>
                        <input class="form-control form-control-sm" [id]="idDe(re(i, j) + '.grupo')" maxlength="40" autocomplete="off" [value]="e.grupo" (input)="campoEj(i, j, 'grupo', $any($event.target).value)" />
                      </div>
                      <div class="col-6 col-md-2">
                        <label class="form-label small" [for]="idDe(re(i, j) + '.series')">Series *</label>
                        <input type="number" inputmode="numeric" min="1" max="10" step="1" class="form-control form-control-sm" [id]="idDe(re(i, j) + '.series')" [value]="e.series" (input)="campoEj(i, j, 'series', $any($event.target).value)" [class.is-invalid]="err(re(i, j) + '.series')" />
                        @if (err(re(i, j) + '.series')) { <div class="invalid-feedback">{{ err(re(i, j) + '.series') }}</div> }
                      </div>
                      <div class="col-6 col-md-4">
                        <label class="form-label small" [for]="idDe(re(i, j) + '.repeticiones')">Reps o tiempo *</label>
                        <div class="input-group input-group-sm">
                          <input type="number" inputmode="numeric" min="1" step="1" [attr.max]="e.modo === 'seg' ? limites.tiempo : limites.repeticiones" class="form-control" [id]="idDe(re(i, j) + '.repeticiones')" [value]="e.cantidad" (input)="campoEj(i, j, 'cantidad', $any($event.target).value)" [class.is-invalid]="err(re(i, j) + '.repeticiones')" />
                          <select class="form-select" [attr.aria-label]="'Unidad del ejercicio ' + (j + 1)" [value]="e.modo" (change)="campoEj(i, j, 'modo', $any($event.target).value)">
                            <option value="reps">Repeticiones</option><option value="seg">Segundos</option>
                          </select>
                        </div>
                        @if (err(re(i, j) + '.repeticiones')) { <div class="invalid-feedback d-block">{{ err(re(i, j) + '.repeticiones') }}</div> }
                      </div>
                      <div class="col-6 col-md-2">
                        <label class="form-label small" [for]="idDe(re(i, j) + '.descanso')">Descanso *</label>
                        <input class="form-control form-control-sm" maxlength="15" placeholder="90s" autocomplete="off" [id]="idDe(re(i, j) + '.descanso')" [value]="e.descanso" (input)="campoEj(i, j, 'descanso', $any($event.target).value)" [class.is-invalid]="err(re(i, j) + '.descanso')" />
                        @if (err(re(i, j) + '.descanso')) { <div class="invalid-feedback">{{ err(re(i, j) + '.descanso') }}</div> }
                      </div>
                      <div class="col-6 col-md-4">
                        <label class="form-label small" [for]="idDe(re(i, j) + '.nota')">Nota</label>
                        <input class="form-control form-control-sm" maxlength="120" autocomplete="off" [id]="idDe(re(i, j) + '.nota')" [value]="e.nota" (input)="campoEj(i, j, 'nota', $any($event.target).value)" [class.is-invalid]="err(re(i, j) + '.nota')" />
                        @if (err(re(i, j) + '.nota')) { <div class="invalid-feedback">{{ err(re(i, j) + '.nota') }}</div> }
                      </div>
                      <div class="col-12 d-flex flex-wrap gap-1">
                        <button type="button" class="btn btn-outline-secondary btn-sm" [disabled]="j === 0" (click)="moverEj(i, j, -1)">Subir</button>
                        <button type="button" class="btn btn-outline-secondary btn-sm" [disabled]="ultimo" (click)="moverEj(i, j, 1)">Bajar</button>
                        <button type="button" class="btn btn-outline-danger btn-sm" [disabled]="dia.ejercicios.length <= 1" (click)="quitarEj(i, j)">Quitar</button>
                      </div>
                    </div>
                  </fieldset>
                }
                <button type="button" class="btn btn-outline-primary btn-sm" [disabled]="dia.ejercicios.length >= limites.ejercicios" (click)="agregarEj(i)">Agregar ejercicio</button>
              </div>
            </details>
          }
          <button type="button" class="btn btn-outline-primary btn-sm" [disabled]="dias().length >= limites.dias" (click)="agregarDia()">Agregar día</button>
          <datalist id="lista-ejercicios-rutina">@for (x of catalogo(); track x.nombre) { <option [value]="x.nombre" [label]="x.grupo"></option> }</datalist>
          <p class="small mt-2 mb-3" role="status" aria-live="polite">{{ estadoEditor() }}</p>
          <div class="d-flex flex-wrap justify-content-end gap-2">
            <button type="button" class="btn btn-outline-secondary" (click)="cerrarEditor()">Cancelar</button>
            <button type="submit" class="btn btn-primary" [disabled]="guardando()">
              @if (guardando()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Guardando… } @else { {{ ed.editar ? 'Guardar cambios' : 'Asignar rutina' }} }
            </button>
          </div>
        </form>
      </section>
    }

    @if (vista(); as v) {
      <section class="card card-body mb-4 zona-impresion" aria-labelledby="titulo-vista">
        <h2 id="titulo-vista" class="h5">{{ v.titulo }}</h2>
        <article>
          <h3 class="h6">{{ v.objetivo }}</h3>
          <p>{{ v.nivel }} · {{ v.periodo }}</p>
          @if (v.nota) { <p>{{ v.nota }}</p> }
          @for (d of v.dias; track $index) {
            <section class="mb-2"><h4 class="h6">{{ d.nombre }}</h4>
              <ul>@for (e of d.ejercicios; track $index) { <li><strong>{{ e.nombre }}</strong> @for (p of partes(e); track $index) { · {{ p }} }</li> }</ul>
            </section>
          }
          @if (!v.dias.length) { <p>{{ v.texto }}</p> }
        </article>
        <div class="d-flex flex-wrap gap-2 mt-3 no-imprimir-rutina">
          <button type="button" class="btn btn-outline-primary" (click)="imprimir()"><i class="bi bi-printer" aria-hidden="true"></i> Imprimir / Guardar PDF</button>
          <button type="button" class="btn btn-outline-secondary" [disabled]="!v.correo" (click)="enviar(v)"><i class="bi bi-envelope" aria-hidden="true"></i> Enviar por correo</button>
          <button type="button" class="btn btn-outline-secondary" (click)="vista.set(null)">Cerrar</button>
        </div>
        @if (!v.correo) { <p class="small text-body-secondary mt-2 mb-0 no-imprimir-rutina">El cliente no tiene correo registrado.</p> }
        <p class="small mt-2 mb-0 no-imprimir-rutina" role="status" aria-live="polite">{{ estadoCorreo() }}</p>
      </section>
    }
  `,
})
export class Rutinas implements OnInit {
  private readonly api = inject(RutinasApi);
  private readonly permisos = inject(PermisosService);
  private readonly sesion = inject(SesionService);
  private readonly dialogo = inject(DialogoService);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly cedulaInput = viewChild<ElementRef<HTMLInputElement>>('cedulaInput');

  protected readonly niveles = NIVELES;
  protected readonly limites = LIMITES;
  protected readonly nivelTexto = textoNivel;
  protected readonly planTexto = textoPlanFicha;
  protected readonly rutinaTexto = textoRutinaFicha;
  protected readonly fecha = fechaTexto;
  protected readonly partes = partesEjercicio;
  protected readonly rd = rutaDia;
  protected readonly re = rutaEjercicio;

  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly cedula = signal('');
  protected readonly consultando = signal(false);
  protected readonly ficha = signal<Ficha | null>(null);
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly editor = signal<{ editar: boolean; id: unknown; cliente: string; clienteId: string; finMax: string; aviso: string; objetivos: string[] } | null>(null);
  protected readonly dias = signal<DiaEditor[]>([]);
  protected readonly abiertos = signal<Set<number>>(new Set([0]));
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly estadoEditor = signal('');
  protected readonly guardando = signal(false);
  protected readonly catalogo = signal<{ nombre: string; grupo: string }[]>([]);
  protected readonly vista = signal<Vista | null>(null);
  protected readonly estadoCorreo = signal('');
  private modificado = false;
  private nivelAnterior = 'PRI';

  protected readonly cabecera = new FormGroup({
    nivelId: new FormControl('PRI', { nonNullable: true, validators: Validators.required }),
    objetivo: new FormControl('Salud general', { nonNullable: true, validators: Validators.required }),
    fechaInicio: new FormControl('', { nonNullable: true, validators: Validators.required }),
    fechaFin: new FormControl('', { nonNullable: true, validators: Validators.required }),
    nota: new FormControl('', { nonNullable: true, validators: Validators.maxLength(120) }),
  });

  private readonly esAdm = computed(() => this.permisos.esAdm(this.sesion.usuario()));
  private readonly esEnt = computed(() => this.sesion.codigosRol().includes('ENT'));
  private readonly gestiona = computed(() => this.esAdm() || this.esEnt());
  private readonly empleadoPropio = computed(() => {
    const u = this.sesion.usuario();
    return u?.['empleadoId'] ?? (u?.['empleado'] as Fila | undefined)?.['id'];
  });
  protected readonly puedeEditarFicha = computed(() => this.puedeEditar(this.ficha()?.rutina ?? null));
  protected readonly motivo = computed(() => { const f = this.ficha(); return f ? motivoFicha(f, this.gestiona(), this.puedeEditarFicha()) : ''; });
  protected readonly puedeAsignar = computed(() => { const f = this.ficha(); return !!f && f.tienePlan && f.incluyeRutina && !f.rutina && this.gestiona(); });
  protected readonly resumenErrores = computed(() => Object.entries(this.errores()).map(([campo, mensaje]) => ({ campo, mensaje })));

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'cliente', titulo: 'Cliente', valor: (r) => String((r['cliente'] as Fila | undefined)?.['nombre'] || r['cliente'] || r['clienteId'] || '') },
    { clave: 'nivel', titulo: 'Nivel', valor: (r) => textoNivel(nivelValor(r)) || String(r['nivel'] ?? '') },
    { clave: 'fechaInicio', titulo: 'Desde', valor: (r) => fechaTexto(r['fechaInicio']) },
    { clave: 'fechaFin', titulo: 'Hasta', valor: (r) => fechaTexto(r['fechaFin']) },
    { clave: 'estado', titulo: 'Estado', valor: (r) => estadoRutina(r) },
    { clave: 'entrenador', titulo: 'Entrenador', valor: (r) => nombreEntrenador(r) || String(r['empleado'] || r['empleadoId'] || '') },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    void this.listar();
    setTimeout(() => this.cedulaInput()?.nativeElement.focus());
  }

  private puedeEditar(r: Fila | Ficha['rutina'] | null): boolean {
    return puedeEditarRutina(r as Fila | null, this.esAdm(), this.esEnt(), this.empleadoPropio());
  }
  protected fichaRutina(): Fila | null {
    return (this.ficha()?.rutina as unknown as Fila) ?? null;
  }

  protected async listar(): Promise<void> {
    this.cargando.set(true);
    try {
      this.filas.set(lista<Fila>((await firstValueFrom(this.api.listar({ mias: 'S', limit: 100 }))) as never));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar las rutinas.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected acciones(r: Fila): AccionFila[] {
    const quien = String(r['clienteId'] || (r['cliente'] as Fila | undefined)?.['nombre'] || r['cliente'] || '');
    return [
      { texto: 'Ver', permiso: 'rutinas', etiqueta: `Ver la rutina de ${quien}`, ejecutar: () => void this.ver(r) },
      ...(this.puedeEditar(r) ? [{ texto: 'Editar', permiso: 'rutinas', etiqueta: `Editar la rutina de ${quien}`, ejecutar: () => void this.abrirEditor(r) }] : []),
    ];
  }

  protected async consultar(): Promise<void> {
    const cedula = this.cedula().trim();
    this.error.set('');
    this.exito.set('');
    if (!/^\d{10}$/.test(cedula)) {
      this.error.set('La cédula tiene 10 dígitos.');
      this.cedulaInput()?.nativeElement.focus();
      return;
    }
    this.consultando.set(true);
    try {
      const r = (await firstValueFrom(this.api.cliente(cedula))) as Fila | null;
      this.ficha.set(normalizarFicha({ ...((r?.['data'] as Fila) ?? r), clienteId: cedula }));
      this.exito.set('Ficha cargada.');
    } catch (e) {
      this.ficha.set(null);
      this.error.set(mensajeDe(e, 'No se pudo consultar la ficha del cliente.'));
    } finally {
      this.consultando.set(false);
    }
  }

  private async plantillaDe(nivel: string): Promise<DiaEditor[]> {
    let plantillas: Fila[];
    try {
      plantillas = lista<Fila>((await firstValueFrom(this.api.plantillas({ nivelId: nivel }))) as never);
    } catch {
      // Sin plantilla el editor queda con un día vacío y se avisa en el estado del editor.
      plantillas = [];
    }
    const p = plantillas.find((x) => String(x['nivelId'] || x['nivel']) === String(nivel)) || plantillas[0];
    return p ? normalizarDias(p['detalle'] || p).slice(0, LIMITES.dias) : [];
  }

  private async cargarCatalogo(): Promise<void> {
    if (this.catalogo().length) return;
    try {
      const xs = lista<Fila>((await firstValueFrom(this.api.ejercicios({ limit: 500 }))) as never);
      this.catalogo.set(xs.map((e) => ({ nombre: String(e['nombre'] || e['descripcion'] || e['ejercicio'] || ''), grupo: String(e['grupoMuscular'] || e['grupo'] || '') })).filter((e) => e.nombre));
    } catch (e) {
      // La lista de sugerencias es opcional: se puede escribir el ejercicio a mano.
      this.estadoEditor.set(mensajeDe(e, 'No se cargó la lista de ejercicios sugeridos; escríbelos a mano.'));
    }
  }

  protected async abrirEditor(rutina: Fila | null): Promise<void> {
    this.error.set('');
    this.exito.set('');
    let base: Fila = rutina ?? {};
    let aviso = '';
    if (rutina?.['id']) {
      try {
        const d = (await firstValueFrom(this.api.detalle(String(rutina['id'])))) as Fila | null;
        const x = (d?.['data'] as Fila) ?? d;
        base = { ...rutina, ...(x && typeof x === 'object' ? x : {}) };
      } catch (e) {
        aviso = mensajeDe(e, 'No se pudo cargar el detalle de la rutina.');
      }
    }
    const f = this.ficha();
    const deFicha = !rutina || (!!f?.rutina && String(f.rutina.id) === String(rutina['id']));
    const finMax = deFicha ? f?.fechaFin || '' : '';
    const inicio = hoyISO();
    const fin = menorFecha(sumarDias(inicio, 28), finMax) || sumarDias(inicio, 28);
    const nivel = nivelValor(base) || f?.nivelId || 'PRI';
    let dias: DiaEditor[];
    let mensaje: string;
    if (rutina) {
      dias = normalizarDias(base['detalle']).slice(0, LIMITES.dias);
      mensaje = 'Rutina guardada cargada. Cambia lo que necesites y guarda.';
    } else {
      dias = await this.plantillaDe(nivel);
      mensaje = dias.length ? `Plantilla de ${textoNivel(nivel)} cargada. Puedes asignarla tal cual o editarla.` : 'No hay plantilla para este nivel: escribe los ejercicios.';
    }
    const objetivo = String(base['objetivo'] || 'Salud general');
    this.cabecera.reset({
      nivelId: nivel,
      objetivo,
      fechaInicio: String(base['fechaInicio'] || '').slice(0, 10) || inicio,
      fechaFin: String(base['fechaFin'] || '').slice(0, 10) || fin,
      nota: (notaGeneral(base['detalle']) || String(base['observaciones'] || '')).slice(0, 120),
    });
    this.nivelAnterior = nivel;
    this.dias.set(dias.length ? dias : [diaVacio(0)]);
    this.abiertos.set(new Set([0]));
    this.errores.set({});
    this.modificado = false;
    this.estadoEditor.set(mensaje);
    const cliente = f && deFicha ? f.nombre || f.cedula : String((base['cliente'] as Fila | undefined)?.['nombre'] || base['cliente'] || base['clienteId'] || '');
    this.editor.set({ editar: !!rutina, id: rutina?.['id'], cliente, clienteId: f?.cedula ?? '', finMax, aviso, objetivos: OBJETIVOS.includes(objetivo) ? OBJETIVOS : [...OBJETIVOS, objetivo] });
    void this.cargarCatalogo();
  }

  protected async cambiarNivel(): Promise<void> {
    const nivel = this.cabecera.controls.nivelId.value;
    if (this.modificado && !(await this.dialogo.confirmar({ titulo: 'Reemplazar ejercicios', mensaje: `Ya cambiaste los ejercicios. ¿Reemplazarlos con la plantilla de ${textoNivel(nivel)}?`, textoConfirmar: 'Reemplazar', peligro: true }))) {
      this.cabecera.controls.nivelId.setValue(this.nivelAnterior);
      return;
    }
    this.nivelAnterior = nivel;
    const dias = await this.plantillaDe(nivel);
    this.dias.set(dias.length ? dias : [diaVacio(0)]);
    this.abiertos.set(new Set([0]));
    this.modificado = false;
    this.estadoEditor.set(dias.length ? `Plantilla de ${textoNivel(nivel)} cargada.` : 'No hay plantilla para este nivel: escribe los ejercicios.');
  }

  private cambiar(fn: (d: DiaEditor[]) => DiaEditor[], mensaje = '', abrir: number | null = null): void {
    this.dias.update(fn);
    this.modificado = true;
    if (abrir !== null) this.abiertos.update((s) => new Set([...s, abrir]));
    if (mensaje) this.estadoEditor.set(mensaje);
  }
  protected alternar(i: number, abierto: boolean): void {
    this.abiertos.update((s) => { const n = new Set(s); if (abierto) n.add(i); else n.delete(i); return n; });
  }
  protected nombreDia(i: number, v: string): void {
    this.cambiar((d) => d.map((x, k) => (k === i ? { ...x, nombre: v } : x)));
  }
  protected campoEj(i: number, j: number, campo: CampoEj, v: string): void {
    this.cambiar((d) => d.map((x, k) => (k !== i ? x : { ...x, ejercicios: x.ejercicios.map((e, m) => (m !== j ? e : this.conGrupo({ ...e, [campo]: v }, campo, e))) })));
  }
  /** Al elegir un ejercicio de la lista se completa su grupo muscular si estaba vacío. */
  private conGrupo(e: EjercicioEditor, campo: CampoEj, antes: EjercicioEditor): EjercicioEditor {
    if (campo !== 'nombre' || antes.grupo) return e;
    const x = this.catalogo().find((c) => c.nombre === e.nombre);
    return x ? { ...e, grupo: x.grupo } : e;
  }
  protected agregarDia(): void {
    if (this.dias().length >= LIMITES.dias) return;
    const n = this.dias().length;
    this.cambiar((d) => [...d, diaVacio(n)], 'Día agregado.', n);
  }
  protected quitarDia(i: number): void {
    if (this.dias().length <= 1) return;
    this.cambiar((d) => d.filter((_, k) => k !== i), 'Día quitado.');
  }
  protected moverDia(i: number, delta: number): void {
    this.cambiar((d) => mover(d, i, delta), delta < 0 ? 'Día movido arriba.' : 'Día movido abajo.', i + delta);
  }
  protected agregarEj(i: number): void {
    if (this.dias()[i].ejercicios.length >= LIMITES.ejercicios) return;
    this.cambiar((d) => d.map((x, k) => (k === i ? { ...x, ejercicios: [...x.ejercicios, ejercicioVacio()] } : x)), 'Ejercicio agregado.');
  }
  protected quitarEj(i: number, j: number): void {
    if (this.dias()[i].ejercicios.length <= 1) return;
    this.cambiar((d) => d.map((x, k) => (k === i ? { ...x, ejercicios: x.ejercicios.filter((_, m) => m !== j) } : x)), 'Ejercicio quitado.');
  }
  protected moverEj(i: number, j: number, delta: number): void {
    this.cambiar((d) => d.map((x, k) => (k === i ? { ...x, ejercicios: mover(x.ejercicios, j, delta) } : x)), delta < 0 ? 'Ejercicio movido arriba.' : 'Ejercicio movido abajo.');
  }

  protected idDe(campo: string): string {
    return `rt-${campo.replace(/[^A-Za-z0-9]+/g, '-')}`;
  }
  protected err(campo: string): string {
    return this.errores()[campo] ?? '';
  }
  protected enfocar(campo: string): void {
    const m = /dias\[(\d+)\]/.exec(campo);
    if (m) this.alternar(Number(m[1]), true);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`#${this.idDe(campo)}`)?.focus());
  }
  private mostrarErrores(lista: { campo: string; mensaje: string }[]): void {
    const mapa: Record<string, string> = {};
    lista.forEach((e) => (mapa[e.campo] ??= e.mensaje));
    this.errores.set(mapa);
    if (lista.length) this.enfocar(lista[0].campo);
  }

  protected async guardar(): Promise<void> {
    const ed = this.editor();
    if (!ed || this.guardando()) return;
    const v = this.cabecera.getRawValue();
    const faltan = (['fechaInicio', 'fechaFin'] as const).filter((c) => !v[c]).map((c) => ({ campo: c, mensaje: 'Completa la fecha.' }));
    const errores = [...faltan, ...erroresFechas(v.fechaInicio, v.fechaFin, ed.finMax), ...validarRutina(this.dias())];
    if (errores.length) {
      this.mostrarErrores(errores);
      return;
    }
    this.errores.set({});
    this.guardando.set(true);
    const cuerpo = { nivelId: v.nivelId, objetivo: v.objetivo, detalle: diasParaDetalle(this.dias(), v.nota), fechaInicio: v.fechaInicio, fechaFin: v.fechaFin };
    try {
      await firstValueFrom(ed.editar ? this.api.editar(String(ed.id), cuerpo) : this.api.crear({ clienteId: ed.clienteId, ...cuerpo }));
      this.editor.set(null);
      this.exito.set(ed.editar ? 'Rutina actualizada.' : 'Rutina asignada.');
      const mensaje = this.exito();
      await Promise.all([this.listar(), this.ficha() ? this.consultar() : null]);
      this.exito.set(mensaje);
    } catch (e) {
      const detalles = esApiError(e) && Array.isArray(e.detalles) ? (e.detalles as (DetalleError | string)[]) : [];
      const delServidor = detalles.map((d) => (typeof d === 'string' ? { campo: 'nivelId', mensaje: d } : { campo: ubicarCampo(String(d.campo ?? d.field ?? d.path ?? '')), mensaje: String(d.mensaje ?? d.message ?? 'Revisa este campo.') }));
      if (delServidor.length) this.mostrarErrores(delServidor);
      this.estadoEditor.set(mensajeDe(e, 'No se pudo guardar la rutina.'));
      this.error.set(mensajeDe(e, 'No se pudo guardar la rutina.'));
    } finally {
      this.guardando.set(false);
    }
  }

  protected cerrarEditor(): void {
    this.editor.set(null);
    this.errores.set({});
  }

  protected async ver(rutina: Fila | null): Promise<void> {
    if (!rutina) return;
    this.estadoCorreo.set('');
    let detalle: Fila = rutina;
    try {
      const d = (await firstValueFrom(this.api.detalle(String(rutina['id'])))) as Fila | null;
      detalle = { ...rutina, ...(((d?.['data'] as Fila) ?? d) || {}) };
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo cargar el detalle; se muestran los datos de la lista.'));
    }
    const f = this.ficha();
    const cli = detalle['cliente'] as Fila | undefined;
    const nivel = textoNivel(nivelValor(detalle)) || String(detalle['nivel'] || '-');
    const ent = nombreEntrenador(detalle);
    this.vista.set({
      titulo: `Rutina de ${f?.nombre || cli?.['nombre'] || rutina['clienteId'] || rutina['cliente'] || ''}`,
      objetivo: String(detalle['objetivo'] || 'Rutina'),
      nivel: `Nivel: ${nivel}`,
      periodo: `Del ${fechaTexto(detalle['fechaInicio'])} al ${fechaTexto(detalle['fechaFin'])}${ent ? ` · Entrenador: ${ent}` : ''}`,
      nota: notaGeneral(detalle['detalle']) || String(detalle['observaciones'] || ''),
      dias: normalizarDias(detalle['detalle']),
      texto: typeof detalle['detalle'] === 'string' ? detalle['detalle'] : 'Sin detalle.',
      correo: String(f?.correo || cli?.['correo'] || detalle['correo'] || ''),
      resumen: resumenRutina(detalle),
    });
  }

  /** Imprime solo la rutina: oculta el resto del panel mientras dura la impresión. */
  protected imprimir(): void {
    document.body.classList.add('imprimiendo-rutina');
    window.addEventListener('afterprint', () => document.body.classList.remove('imprimiendo-rutina'), { once: true });
    window.print();
  }

  protected enviar(v: Vista): void {
    const asunto = encodeURIComponent('Tu rutina en Planeta Fitness');
    const cuerpo = encodeURIComponent(`Hola ${this.ficha()?.nombre || ''}:\n\n${v.resumen}\n\nUsa "Imprimir / Guardar PDF" para generar el PDF y adjúntalo a este correo.\n\nPlaneta Fitness`);
    window.location.href = `mailto:${encodeURIComponent(v.correo)}?subject=${asunto}&body=${cuerpo}`;
    this.estadoCorreo.set('Se abrió tu aplicación de correo con la rutina resumida.');
  }
}
