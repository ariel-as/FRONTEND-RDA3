import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { CatalogoApi } from '../../../core/api/catalogo.api';
import { esApiError, mensajeDe } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { CatalogoService } from '../../../core/services/catalogo.service';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { CampoFormulario } from '../../../shared/components/campo-formulario/campo-formulario';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ResumenErroresFormulario } from '../../../shared/components/resumen-errores-formulario/resumen-errores-formulario';
import { aplicarErroresServidor } from '../../../shared/errores-servidor';
import { validarCorreo, validarNombre, validarTelefono } from '../../../shared/validators';

const MOTIVOS = ['Evaluación', 'Análisis personalizado', 'Asesoría nutricional'];

/** `/cliente/nutricion`: información de la nutricionista aliada y solicitud de información (iniciarNutricion). */
@Component({
  selector: 'app-nutricion',
  imports: [ReactiveFormsModule, PageHeader, CampoFormulario, BotonAccion, Mensaje, ResumenErroresFormulario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Sección de nutrición" [migas]="[{ texto: 'Inicio', ruta: '/' }, { texto: 'Nutrición' }]" />
    <section class="mb-5" aria-labelledby="titulo-nutri-aliado">
      <h2 id="titulo-nutri-aliado" class="h4">Nuestro nutricionista</h2>
      <p class="text-body-secondary">Profesional aliado del gimnasio. La atención y citas se coordinan directamente con el profesional.</p>
      <div class="row g-3" [attr.aria-busy]="cargandoAliados()">
        @if (errorAliados()) {
          <p class="alert alert-danger" role="alert">No se pudo cargar la información.</p>
        } @else if (!cargandoAliados() && !aliados().length) {
          <p class="alert alert-secondary" role="status">Pronto publicaremos la información de nuestro nutricionista.</p>
        }
        @for (a of aliados(); track $index) {
          <div class="col-12 col-md-6">
            <article class="card card-body">
              <h3 class="h5">{{ a['nombre'] || a['nombreCompleto'] || 'Nutricionista' }}</h3>
              @if (a['consultorio']) {
                <p class="small mb-1">{{ a['consultorio'] }}</p>
              }
              @if (a['telefono']) {
                <p class="small mb-1"><a [attr.href]="'tel:' + a['telefono']">{{ a['telefono'] }}</a></p>
              }
              @if (a['correo']) {
                <p class="small mb-0"><a [attr.href]="'mailto:' + a['correo']">{{ a['correo'] }}</a></p>
              }
            </article>
          </div>
        }
      </div>
      <ul class="row g-3 list-unstyled mt-2">
        <li class="col-12 col-md-4"><div class="card card-body h-100"><h3 class="h6">Evaluación</h3><p class="small mb-0">Revisión de tus hábitos de alimentación y actividad física.</p></div></li>
        <li class="col-12 col-md-4"><div class="card card-body h-100"><h3 class="h6">Análisis personalizado</h3><p class="small mb-0">Indicaciones según tu objetivo dentro del gimnasio.</p></div></li>
        <li class="col-12 col-md-4"><div class="card card-body h-100"><h3 class="h6">Asesoría nutricional</h3><p class="small mb-0">Solicita información y te orientamos para coordinar tu atención.</p></div></li>
      </ul>
    </section>

    <section class="mb-5" aria-labelledby="titulo-formulario-nutricion">
      <form class="card card-body" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
        <h2 id="titulo-formulario-nutricion" class="h4">Solicitar información</h2>
        <p class="small text-body-secondary">Los campos marcados con * son obligatorios.</p>
        <app-resumen-errores-formulario [form]="form" [intentos]="intentos()" [etiquetas]="etiquetas" [ids]="ids" />
        <app-campo-formulario etiqueta="Nombre completo" idCampo="nutri-nombre" [obligatorio]="true" [control]="form.controls.nombre">
          <input id="nutri-nombre" class="form-control" type="text" formControlName="nombre" maxlength="60" autocomplete="name" />
        </app-campo-formulario>
        <app-campo-formulario etiqueta="Correo electrónico" idCampo="nutri-correo" [obligatorio]="true" [control]="form.controls.correo">
          <input id="nutri-correo" class="form-control" type="email" formControlName="correo" autocomplete="email" inputmode="email" />
        </app-campo-formulario>
        <app-campo-formulario etiqueta="Teléfono (opcional)" idCampo="nutri-telefono" [control]="form.controls.telefono" ayuda="10 dígitos, empieza por 09. Ejemplo: 0991234567">
          <input id="nutri-telefono" class="form-control" type="tel" formControlName="telefono" inputmode="numeric" maxlength="10" autocomplete="tel" />
        </app-campo-formulario>
        <app-campo-formulario etiqueta="Motivo" idCampo="nutri-motivo" [obligatorio]="true" [control]="form.controls.motivo">
          <select id="nutri-motivo" class="form-select" formControlName="motivo">
            <option value="">Selecciona una opción</option>
            @for (m of motivos; track m) {
              <option [value]="m">{{ m }}</option>
            }
          </select>
        </app-campo-formulario>
        <app-campo-formulario etiqueta="Comentarios (opcional)" idCampo="nutri-comentarios" [control]="form.controls.comentarios" ayuda="Máximo 400 caracteres. El mensaje se envía al sistema del gimnasio.">
          <textarea id="nutri-comentarios" class="form-control" rows="4" formControlName="comentarios" maxlength="400"></textarea>
        </app-campo-formulario>
        <app-mensaje [tipo]="resultado().tipo" [texto]="resultado().texto" />
        <app-boton-accion type="submit" [cargando]="enviando()" textoCargando="Enviando…" icono="send">Enviar solicitud</app-boton-accion>
      </form>
    </section>
  `,
})
export class Nutricion implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly catalogo = inject(CatalogoService);
  private readonly api = inject(CatalogoApi);

  protected readonly motivos = MOTIVOS;
  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60), validarNombre()]],
    correo: ['', [Validators.required, validarCorreo()]],
    telefono: ['', [validarTelefono()]],
    motivo: ['', [Validators.required]],
    comentarios: ['', [Validators.maxLength(400)]],
  });
  protected readonly etiquetas = { nombre: 'Nombre completo', correo: 'Correo electrónico', telefono: 'Teléfono', motivo: 'Motivo', comentarios: 'Comentarios' };
  protected readonly ids = { nombre: 'nutri-nombre', correo: 'nutri-correo', telefono: 'nutri-telefono', motivo: 'nutri-motivo', comentarios: 'nutri-comentarios' };
  protected readonly aliados = signal<Registro[]>([]);
  protected readonly cargandoAliados = signal(true);
  protected readonly errorAliados = signal(false);
  protected readonly intentos = signal(0);
  protected readonly enviando = signal(false);
  protected readonly resultado = signal<{ tipo: 'exito' | 'error'; texto: string }>({ tipo: 'exito', texto: '' });

  async ngOnInit(): Promise<void> {
    try {
      const crudo = (await this.catalogo.aliados()) as Registro[] | { data?: Registro[] };
      const lista = Array.isArray(crudo) ? crudo : (crudo?.data ?? []);
      const servicio = (a: Registro): string => {
        const s = a['servicio'] as Registro | string | undefined;
        return String((typeof s === 'object' ? s?.['nombre'] : s) ?? a['servicioNombre'] ?? 'Nutrición');
      };
      this.aliados.set(lista.filter((a) => /nutri/i.test(servicio(a))));
    } catch (e) {
      console.warn('No se pudo cargar al nutricionista:', e);
      this.errorAliados.set(true);
    } finally {
      this.cargandoAliados.set(false);
    }
  }

  protected async enviar(): Promise<void> {
    this.intentos.update((n) => n + 1);
    this.resultado.set({ tipo: 'exito', texto: '' });
    if (this.form.invalid) return this.form.markAllAsTouched();
    if (this.enviando()) return;
    this.enviando.set(true);
    const v = this.form.getRawValue();
    const mensaje = `[Nutrición] Motivo: ${v.motivo}\n${v.comentarios}`.slice(0, 400);
    try {
      await firstValueFrom(this.api.enviarContacto({ nombre: v.nombre, correo: v.correo, telefono: v.telefono || undefined, mensaje }));
      this.form.reset();
      this.intentos.set(0);
      this.resultado.set({ tipo: 'exito', texto: 'Solicitud enviada. Te contactaremos pronto.' });
    } catch (e) {
      if (esApiError(e) && e.status === 400) aplicarErroresServidor(this.form, e);
      this.resultado.set({ tipo: 'error', texto: mensajeDe(e, 'No se pudo enviar la solicitud.') });
    } finally {
      this.enviando.set(false);
    }
  }
}
