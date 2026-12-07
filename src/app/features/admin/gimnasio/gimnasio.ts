import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { GimnasioAdminApi } from '../../../core/api/fase2.api';
import { lista, mensajeDe } from '../../../core/models/api.models';
import { IdentidadService } from '../../../core/services/identidad.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { CampoFormulario } from '../../../shared/components/campo-formulario/campo-formulario';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { aplicarErroresServidor } from '../../../shared/errores-servidor';
import { DiaHorario, cuerpoGimnasio, cuerpoHorario, diaIncompleto, diasDe } from './gimnasio.logic';

type Fila = Record<string, unknown>;
const tres = Validators.pattern(/^\d{3}$/);

/** `/admin/gimnasio` (admin-gimnasio.controller.js): datos del gimnasio y horario de atención; al guardar se refresca el pie. */
@Component({
  selector: 'app-gimnasio',
  imports: [PageHeader, Mensaje, ReactiveFormsModule, CampoFormulario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Datos del gimnasio" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Datos del gimnasio' }]">
      <p descripcion class="mb-0">Datos que se muestran en la web, en el pie de página y en las facturas.</p>
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    @if (!editable()) { <p class="text-body-secondary"><i class="bi bi-lock" aria-hidden="true"></i> Tu rol solo puede ver estos datos.</p> }
    <section class="card card-body mb-4" aria-labelledby="titulo-datos-gimnasio" [attr.aria-busy]="cargandoDatos()">
      <h2 id="titulo-datos-gimnasio" class="h5">Datos generales</h2>
      @if (ruc()) { <p class="mb-2">RUC: <strong>{{ ruc() }}</strong></p> }
      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate class="row g-3">
        <fieldset class="col-12 row g-3 m-0 p-0" [disabled]="!editable()">
          <legend class="visually-hidden">Datos generales</legend>
          <app-campo-formulario class="col-12 col-md-6" etiqueta="Nombre comercial" idCampo="g-nombre" [obligatorio]="true" [control]="form.controls.nombre"><input id="g-nombre" class="form-control" formControlName="nombre" maxlength="100" /></app-campo-formulario>
          <app-campo-formulario class="col-12 col-md-6" etiqueta="Razón social o propietaria" idCampo="g-propietaria" [control]="form.controls.propietaria"><input id="g-propietaria" class="form-control" formControlName="propietaria" maxlength="100" /></app-campo-formulario>
          <app-campo-formulario class="col-12" etiqueta="Dirección" idCampo="g-direccion" [control]="form.controls.direccion"><input id="g-direccion" class="form-control" formControlName="direccion" maxlength="200" /></app-campo-formulario>
          <app-campo-formulario class="col-12 col-md-6" etiqueta="Teléfono" idCampo="g-telefono" ayuda="Empieza con 0 y tiene 9 o 10 dígitos." [control]="form.controls.telefono"><input id="g-telefono" class="form-control" formControlName="telefono" inputmode="tel" maxlength="10" /></app-campo-formulario>
          <app-campo-formulario class="col-12 col-md-6" etiqueta="Correo de contacto" idCampo="g-correo" [control]="form.controls.correo"><input id="g-correo" class="form-control" type="email" inputmode="email" formControlName="correo" maxlength="120" /></app-campo-formulario>
          <app-campo-formulario class="col-6 col-md-3" etiqueta="Aforo máximo" idCampo="g-aforo" [obligatorio]="true" [control]="form.controls.aforoMax"><div class="input-group"><input id="g-aforo" class="form-control" type="number" inputmode="numeric" min="1" max="10000" step="1" formControlName="aforoMax" /><span class="input-group-text" aria-hidden="true">pers.</span></div></app-campo-formulario>
          <app-campo-formulario class="col-6 col-md-3" etiqueta="IVA (%)" idCampo="g-iva" [obligatorio]="true" ayuda="Cambiar el IVA no afecta las ventas, inscripciones ni facturas ya registradas." [control]="form.controls.porcentajeIva"><div class="input-group"><input id="g-iva" class="form-control" type="number" inputmode="decimal" min="0" max="100" step="0.01" formControlName="porcentajeIva" /><span class="input-group-text" aria-hidden="true">%</span></div></app-campo-formulario>
          <app-campo-formulario class="col-6 col-md-3" etiqueta="Establecimiento" idCampo="g-est" ayuda="Tres dígitos, por ejemplo 001." [control]="form.controls.establecimiento"><input id="g-est" class="form-control" inputmode="numeric" maxlength="3" formControlName="establecimiento" /></app-campo-formulario>
          <app-campo-formulario class="col-6 col-md-3" etiqueta="Punto de emisión" idCampo="g-pto" ayuda="Tres dígitos, por ejemplo 001." [control]="form.controls.puntoEmision"><input id="g-pto" class="form-control" inputmode="numeric" maxlength="3" formControlName="puntoEmision" /></app-campo-formulario>
        </fieldset>
        @if (editable()) {
          <div class="col-12 d-flex justify-content-end">
            <button type="submit" class="btn btn-primary" [disabled]="guardando()">
              @if (guardando()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Guardando… } @else { <i class="bi bi-check-lg" aria-hidden="true"></i> Guardar datos }
            </button>
          </div>
        }
      </form>
    </section>
    <section class="card card-body mb-4" aria-labelledby="titulo-horario" [attr.aria-busy]="cargandoHorario()">
      <h2 id="titulo-horario" class="h5">Horario de atención</h2>
      @if (dias().length) {
        <form (submit)="$event.preventDefault(); guardarHorario()">
          <div class="table-responsive">
            <table class="table table-sm align-middle">
              <caption class="visually-hidden">Horario de atención</caption>
              <thead><tr><th scope="col">Días</th><th scope="col">Abierto</th><th scope="col">Apertura</th><th scope="col">Cierre</th></tr></thead>
              <tbody>
                @for (d of dias(); track $index; let i = $index) {
                  <tr>
                    <th scope="row">{{ d.dia }}</th>
                    <td><div class="form-check form-switch pf-interruptor mb-0"><input class="form-check-input" type="checkbox" role="switch" [id]="'abierto-' + i" [checked]="d.abierto" [disabled]="!editable()" (change)="cambiar(i, 'abierto', $any($event.target).checked)" /><label class="visually-hidden" [for]="'abierto-' + i">{{ d.dia }} abierto</label></div></td>
                    <td><label class="visually-hidden" [for]="'apertura-' + i">Apertura: {{ d.dia }}</label><input class="form-control form-control-sm" type="time" [id]="'apertura-' + i" [value]="d.apertura" [disabled]="!editable() || !d.abierto" (change)="cambiar(i, 'apertura', $any($event.target).value)" /></td>
                    <td><label class="visually-hidden" [for]="'cierre-' + i">Cierre: {{ d.dia }}</label><input class="form-control form-control-sm" type="time" [id]="'cierre-' + i" [value]="d.cierre" [disabled]="!editable() || !d.abierto" (change)="cambiar(i, 'cierre', $any($event.target).value)" /></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (editable()) {
            <div class="d-flex justify-content-end">
              <button type="submit" class="btn btn-outline-primary" [disabled]="guardandoHorario()">
                @if (guardandoHorario()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Guardando… } @else { Guardar horario }
              </button>
            </div>
          }
        </form>
      } @else if (!cargandoHorario()) {
        <p class="mb-0">{{ errorHorario() || 'No hay horario registrado.' }}</p>
      }
    </section>
  `,
})
export class Gimnasio implements OnInit {
  private readonly api = inject(GimnasioAdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly identidad = inject(IdentidadService);

  protected readonly editable = computed(() => this.permisos.puede('gimnasio:editar'));
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly ruc = signal('');
  protected readonly cargandoDatos = signal(true);
  protected readonly cargandoHorario = signal(true);
  protected readonly guardando = signal(false);
  protected readonly guardandoHorario = signal(false);
  protected readonly dias = signal<DiaHorario[]>([]);
  protected readonly errorHorario = signal('');

  protected readonly form = new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    propietaria: new FormControl('', { nonNullable: true, validators: Validators.maxLength(100) }),
    direccion: new FormControl('', { nonNullable: true, validators: Validators.maxLength(200) }),
    telefono: new FormControl('', { nonNullable: true, validators: Validators.pattern(/^0\d{8,9}$/) }),
    correo: new FormControl('', { nonNullable: true, validators: [Validators.email, Validators.maxLength(120)] }),
    aforoMax: new FormControl<number | null>(null, { validators: [Validators.required, Validators.min(1), Validators.max(10000)] }),
    porcentajeIva: new FormControl<number | null>(null, { validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    establecimiento: new FormControl('', { nonNullable: true, validators: tres }),
    puntoEmision: new FormControl('', { nonNullable: true, validators: tres }),
  });

  ngOnInit(): void {
    void this.cargarDatos();
    void this.cargarHorario();
  }

  private async cargarDatos(): Promise<void> {
    try {
      const r = (await firstValueFrom(this.api.leer())) as Fila | null;
      const g = ((r?.['data'] as Fila) ?? r ?? {}) as Fila;
      this.ruc.set(String(g['ruc'] || g['id'] || ''));
      const valores: Record<string, unknown> = {};
      Object.keys(this.form.controls).forEach((k) => {
        if (g[k] !== undefined && g[k] !== null) valores[k] = g[k];
      });
      this.form.patchValue(valores);
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los datos del gimnasio.'));
    } finally {
      this.cargandoDatos.set(false);
    }
  }

  private async cargarHorario(): Promise<void> {
    try {
      // Se muestran y editan exactamente las filas de la base (por ejemplo «Lunes a viernes», «Sábado», «Domingo»).
      this.dias.set(diasDe(lista<Fila>((await firstValueFrom(this.api.horario())) as never)));
    } catch (e) {
      this.errorHorario.set(mensajeDe(e, 'No se pudo cargar el horario.'));
    } finally {
      this.cargandoHorario.set(false);
    }
  }

  protected async guardar(): Promise<void> {
    this.error.set('');
    this.exito.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Revisa los campos marcados.');
      return;
    }
    this.guardando.set(true);
    try {
      await firstValueFrom(this.api.guardar(cuerpoGimnasio(this.form.getRawValue())));
      await this.identidad.refrescar();
      this.exito.set('Datos del gimnasio guardados.');
    } catch (e) {
      aplicarErroresServidor(this.form, e);
      this.error.set(mensajeDe(e, 'No se pudieron guardar los datos.'));
    } finally {
      this.guardando.set(false);
    }
  }

  protected cambiar(i: number, campo: 'abierto' | 'apertura' | 'cierre', valor: boolean | string): void {
    this.dias.update((ds) => ds.map((d, k) => (k === i ? { ...d, [campo]: valor } : d)));
  }

  protected async guardarHorario(): Promise<void> {
    this.error.set('');
    this.exito.set('');
    const i = diaIncompleto(this.dias());
    if (i >= 0) {
      this.error.set(`Revisa el horario de ${this.dias()[i].dia}: la apertura debe ser antes del cierre.`);
      document.getElementById(`apertura-${i}`)?.focus();
      return;
    }
    this.guardandoHorario.set(true);
    try {
      await firstValueFrom(this.api.guardarHorario(cuerpoHorario(this.dias())));
      await this.identidad.refrescar();
      this.exito.set('Horario de atención guardado.');
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudo guardar el horario.'));
    } finally {
      this.guardandoHorario.set(false);
    }
  }
}
