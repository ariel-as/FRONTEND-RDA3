import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ClientesApi, InscripcionesApi } from '../../../core/api/fase2.api';
import { lista, mensajeDe } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { CampoFormulario } from '../../../shared/components/campo-formulario/campo-formulario';
import { ComboboxBusqueda, OpcionCombo } from '../../../shared/components/combobox-busqueda/combobox-busqueda';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { PanelResumen } from '../../../shared/components/panel-resumen/panel-resumen';
import { TarjetaSeccion } from '../../../shared/components/tarjeta-seccion/tarjeta-seccion';
import { ResumenErroresFormulario } from '../../../shared/components/resumen-errores-formulario/resumen-errores-formulario';
import { aplicarErroresServidor } from '../../../shared/errores-servidor';
import { opcionesDeClientes } from '../../../shared/opciones-clientes';
import { Pagos } from '../../../shared/pagos/pagos';
import { hoyGimnasio } from '../caja/caja.logic';
import { cuerpoNuevaInscripcion, limiteAcompanantes, opcionesPlanes, precioPlan, promocionesVigentes } from './inscripciones.logic';

type Fila = Record<string, unknown>;

const NOMBRES_TABLA: Record<string, string> = { membresia_promocion: 'las promociones del plan', promocion: 'las promociones', empleado: 'quién autoriza' };

/** Nueva inscripción en el local (`data-nueva-inscripcion` de admin-inscripciones.controller.js), con cobro incluido. */
@Component({
  selector: 'app-inscripcion-nueva',
  imports: [ReactiveFormsModule, BotonAccion, CampoFormulario, ComboboxBusqueda, ResumenErroresFormulario, Pagos, EstadoVacio, PanelResumen, TarjetaSeccion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mb-4" aria-labelledby="titulo-nueva-inscripcion">
      <h2 id="titulo-nueva-inscripcion" class="h5 mb-3">Nueva inscripción en el local</h2>
      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate [attr.aria-busy]="guardando() ? 'true' : null">
        <app-resumen-errores-formulario [form]="form" [intentos]="intentos()" [etiquetas]="{ clienteId: 'Titular', membresiaId: 'Plan' }" [ids]="{ clienteId: 'ni-clienteId-entrada', membresiaId: 'ni-membresiaId' }" />
        <div class="pf-form-pasos">
          <div>
            <app-tarjeta-seccion [paso]="1" titulo="Cliente" ayuda="¿Quién se inscribe?">
              <app-combobox-busqueda etiqueta="Titular *" icono="person" [opciones]="opcionesClientes()" formControlName="clienteId" ayuda="Si no está registrado, créalo antes en Clientes." [obligatorio]="true" (busqueda)="buscarCliente($event)" />
            </app-tarjeta-seccion>

            <app-tarjeta-seccion [paso]="2" titulo="Plan" ayuda="Elige plan y fecha de inicio">
              <div class="row g-2">
                <div class="col-12 col-md-6">
                  <app-campo-formulario etiqueta="Plan" idCampo="ni-membresiaId" [obligatorio]="true" [control]="form.controls.membresiaId">
                    <select id="ni-membresiaId" class="form-select" formControlName="membresiaId" (change)="alCambiarPlan()">
                      <option value="">Selecciona el plan</option>
                      @for (o of planesOpciones(); track o.valor) {
                        <option [value]="o.valor">{{ o.texto }}</option>
                      }
                    </select>
                  </app-campo-formulario>
                </div>
                <div class="col-12 col-md-6">
                  <app-campo-formulario etiqueta="Fecha de inicio" idCampo="ni-fechaInicio" ayuda="Déjala vacía y empieza hoy." [control]="form.controls.fechaInicio">
                    <input id="ni-fechaInicio" type="date" class="form-control" formControlName="fechaInicio" />
                  </app-campo-formulario>
                </div>
              </div>
              @if (!planId()) {
                <div class="mb-3"><app-estado-vacio [punteado]="true" icono="card-checklist" titulo="Elige un plan para ver el total" mensaje="El resumen se completa al seleccionar el plan." /></div>
              }
              @if (promociones().length) {
                <div class="mb-3">
                  <label class="form-label" for="ni-promocionId">Promoción vigente para el plan</label>
                  <select id="ni-promocionId" class="form-select" formControlName="promocionId" (change)="alCambiarPromocion()">
                    <option value="">Sin promoción</option>
                    @for (p of promociones(); track p['id']) {
                      <option [value]="p['id']">{{ p['descripcion'] || p['nombre'] || p['id'] }} ({{ p['porcentaje'] ?? '' }} %)</option>
                    }
                  </select>
                </div>
              }
              @if (pideAutorizacion()) {
                <div class="mb-3">
                  <label class="form-label" for="ni-empAutorizaId">ADM que autoriza la promoción *</label>
                  <select id="ni-empAutorizaId" class="form-select" formControlName="empAutorizaId">
                    <option value="">Selecciona quién autoriza</option>
                    @for (a of autorizan(); track a.valor) {
                      <option [value]="a.valor">{{ a.texto }}</option>
                    }
                  </select>
                </div>
              }
            </app-tarjeta-seccion>

            @if (limite() > 0) {
              <app-tarjeta-seccion icono="people" [titulo]="'Acompañantes (hasta ' + limite() + ')'">
                <div class="row g-2 align-items-start">
                  <div class="col-12 col-md">
                    <app-combobox-busqueda etiqueta="Acompañante" icono="search" [opciones]="opcionesClientes()" [formControl]="acompanante" (busqueda)="buscarCliente($event)" />
                  </div>
                  <div class="col-12 col-md-auto pf-accion-campo">
                    <button type="button" class="btn btn-outline-secondary" (click)="agregarAcompanante()"><i class="bi bi-person-plus" aria-hidden="true"></i> Agregar</button>
                  </div>
                </div>
                <ul class="list-unstyled mt-2 mb-0">
                  @for (a of acompanantes(); track a.valor) {
                    <li class="d-flex justify-content-between align-items-center gap-2 py-1">
                      <span>{{ a.texto }} ({{ a.valor }})</span>
                      <button type="button" class="btn btn-sm btn-outline-danger" (click)="quitarAcompanante(a.valor)">Quitar<span class="visually-hidden"> a {{ a.texto }}</span></button>
                    </li>
                  }
                </ul>
                <p class="small mb-2" role="status" aria-live="polite">{{ estadoAcompanantes() }}</p>
              </app-tarjeta-seccion>
            }

            <app-tarjeta-seccion [paso]="3" titulo="Forma de pago" ayuda="Se registra al cobrar">
              @if (listoParaCobrar()) {
                <p class="small mb-2">Total estimado según el plan: {{ total() }}. Si hay promoción o cambio de IVA, el servidor indicará el total exacto.</p>
                <app-pagos [total]="totalNumero()" [clienteId]="form.controls.clienteId.value" />
              } @else {
                <div class="mb-3"><app-estado-vacio [punteado]="true" icono="wallet2" titulo="Elige el titular y el plan para registrar el pago" /></div>
              }
            </app-tarjeta-seccion>
          </div>

          <app-panel-resumen [total]="planId() ? totalNumero() : null">
            @if (aviso(); as a) {
              <div class="alert alert-warning small" role="status" aviso><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> {{ a }}</div>
            }
            @if (errorGeneral(); as e) {
              <div class="alert alert-danger small" role="alert" aviso><i class="bi bi-exclamation-octagon-fill" aria-hidden="true"></i> {{ e }}</div>
            }
            <app-boton-accion type="submit" icono="cash-coin" [cargando]="guardando()" textoCargando="Registrando…" [deshabilitado]="!listoParaCobrar()" motivo="Elige el titular y el plan.">Confirmar y cobrar</app-boton-accion>
            <button type="button" class="btn btn-outline-secondary mt-2" [disabled]="guardando()" (click)="cancelada.emit()">Cancelar</button>
          </app-panel-resumen>
        </div>
      </form>
    </section>
  `,
})
export class InscripcionNueva implements OnInit {
  private readonly api = inject(InscripcionesApi);
  private readonly clientes = inject(ClientesApi);
  private readonly admin = inject(AdminApi);
  private readonly pagos = viewChild(Pagos);

  readonly planes = input.required<Fila[]>();
  readonly creada = output<Registro>();
  readonly cancelada = output<void>();

  protected readonly form = new FormGroup({
    clienteId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    membresiaId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    fechaInicio: new FormControl('', { nonNullable: true }),
    promocionId: new FormControl('', { nonNullable: true }),
    empAutorizaId: new FormControl('', { nonNullable: true }),
  });
  protected readonly acompanante = new FormControl('', { nonNullable: true });
  protected readonly opcionesClientes = signal<OpcionCombo[]>([]);
  protected readonly acompanantes = signal<OpcionCombo[]>([]);
  protected readonly estadoAcompanantes = signal('');
  protected readonly promociones = signal<Fila[]>([]);
  protected readonly autorizan = signal<OpcionCombo[]>([]);
  protected readonly planId = signal('');
  protected readonly promocionId = signal('');
  protected readonly clienteId = signal('');
  protected readonly guardando = signal(false);
  protected readonly intentos = signal(0);
  protected readonly errorGeneral = signal('');
  protected readonly aviso = signal('');

  protected readonly planesOpciones = computed(() => opcionesPlanes(this.planes()));
  protected readonly limite = computed(() => limiteAcompanantes(this.planes(), this.planId()));
  protected readonly totalNumero = computed(() => precioPlan(this.planes(), this.planId()));
  protected readonly total = computed(() => `$${this.totalNumero().toFixed(2)}`);
  protected readonly listoParaCobrar = computed(() => Boolean(this.planId()) && /^\d{10}$/.test(this.clienteId()));
  protected readonly pideAutorizacion = computed(() => this.promociones().find((p) => String(p['id']) === this.promocionId())?.['requiereAutoriz'] === 'S');

  private espera: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.form.controls.clienteId.valueChanges.subscribe((v) => this.clienteId.set(v));
    this.form.controls.membresiaId.valueChanges.subscribe((v) => this.planId.set(v));
  }

  ngOnInit(): void {
    void this.cargarClientes('');
  }

  private async cargarClientes(buscar: string): Promise<void> {
    try {
      this.opcionesClientes.set(opcionesDeClientes(await firstValueFrom(this.clientes.listar({ limit: 20, ...(buscar ? { buscar } : {}) }))));
    } catch (e) {
      this.errorGeneral.set(`No se pudo buscar clientes: ${mensajeDe(e, 'intenta de nuevo')}.`);
    }
  }
  protected buscarCliente(texto: string): void {
    if (this.espera) clearTimeout(this.espera);
    this.espera = setTimeout(() => void this.cargarClientes(texto.trim()), 300);
  }

  private async filas(tabla: string, params: Record<string, string>): Promise<Fila[]> {
    try {
      return lista<Fila>((await firstValueFrom(this.admin.tablaFilas(tabla, { limit: 100, ...params }))) as never);
    } catch (e) {
      this.aviso.set(`No se pudo leer ${NOMBRES_TABLA[tabla] ?? tabla}: ${mensajeDe(e, 'intenta de nuevo')}.`);
      return [];
    }
  }

  /** Al elegir el plan: promociones vigentes y recorte de acompañantes al límite del plan. */
  protected async alCambiarPlan(): Promise<void> {
    const max = this.limite();
    if (this.acompanantes().length > max) this.acompanantes.update((l) => l.slice(0, max));
    this.form.patchValue({ promocionId: '', empAutorizaId: '' });
    this.promocionId.set('');
    const plan = this.planId();
    this.aviso.set('');
    const relaciones = plan ? await this.filas('membresia_promocion', { membresiaId: plan }) : [];
    const promos = relaciones.length ? await this.filas('promocion', {}) : [];
    this.promociones.set(promocionesVigentes(relaciones, promos, hoyGimnasio()));
  }

  protected async alCambiarPromocion(): Promise<void> {
    this.promocionId.set(this.form.controls.promocionId.value);
    if (this.pideAutorizacion() && !this.autorizan().length) {
      const adm = await this.filas('empleado', { cargoId: 'ADM', estado: 'A' });
      this.autorizan.set(adm.map((e) => ({ valor: String(e['id']), texto: `${e['nombre'] ?? ''} ${e['apellido'] ?? ''}`.trim() || String(e['id']) })));
    }
  }

  protected agregarAcompanante(): void {
    const cedula = this.acompanante.value;
    const op = this.opcionesClientes().find((o) => o.valor === cedula);
    if (!cedula || !op) {
      this.estadoAcompanantes.set('Elige un cliente de la lista. Si no está, regístralo antes en Clientes.');
      return;
    }
    if (this.acompanantes().length >= this.limite()) {
      this.estadoAcompanantes.set(`El plan permite hasta ${this.limite()} acompañantes.`);
      return;
    }
    if (cedula === this.form.controls.clienteId.value || this.acompanantes().some((a) => a.valor === cedula)) {
      this.estadoAcompanantes.set('Esa persona ya está en la inscripción.');
      return;
    }
    this.acompanantes.update((l) => [...l, op]);
    this.estadoAcompanantes.set(`${op.texto} agregado.`);
    this.acompanante.setValue('');
  }
  protected quitarAcompanante(cedula: string): void {
    this.acompanantes.update((l) => l.filter((a) => a.valor !== cedula));
    this.estadoAcompanantes.set('Acompañante quitado.');
  }

  protected async guardar(): Promise<void> {
    if (this.guardando()) return;
    this.errorGeneral.set('');
    this.intentos.update((n) => n + 1);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    if (this.pideAutorizacion() && !this.form.controls.empAutorizaId.value) {
      this.errorGeneral.set('Elige quién autoriza la promoción.');
      return;
    }
    const comp = this.pagos();
    const errorPagos = comp?.validar();
    if (errorPagos) {
      this.errorGeneral.set(`Revisa la forma de pago: ${errorPagos}`);
      return;
    }
    this.guardando.set(true);
    try {
      const cuerpo = cuerpoNuevaInscripcion(this.form.getRawValue(), this.acompanantes().map((a) => a.valor), comp?.obtener() ?? []);
      const r = (await firstValueFrom(this.api.crear(cuerpo))) as { data?: Registro } | Registro;
      this.creada.emit(((r as { data?: Registro }).data ?? r) as Registro);
    } catch (e) {
      aplicarErroresServidor(this.form, e);
      const mensaje = mensajeDe(e, 'No se pudo registrar la inscripción.');
      this.errorGeneral.set(comp?.ajustarDesdeError(mensaje) ?? mensaje);
    } finally {
      this.guardando.set(false);
    }
  }
}
