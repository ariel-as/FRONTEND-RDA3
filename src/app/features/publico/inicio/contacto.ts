import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { CatalogoApi } from '../../../core/api/catalogo.api';
import { esApiError, mensajeDe } from '../../../core/models/api.models';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { CampoFormulario } from '../../../shared/components/campo-formulario/campo-formulario';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { ResumenErroresFormulario } from '../../../shared/components/resumen-errores-formulario/resumen-errores-formulario';
import { aplicarErroresServidor } from '../../../shared/errores-servidor';
import { validarCorreo, validarNombre, validarTelefono } from '../../../shared/validators';

/** Formulario de contacto (`#contacto`): valida nombre, correo, teléfono y mensaje y llama a `enviarContacto`. */
@Component({
  selector: 'app-contacto',
  imports: [ReactiveFormsModule, CampoFormulario, BotonAccion, Mensaje, ResumenErroresFormulario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate aria-labelledby="titulo-formulario-contacto">
      <h3 id="titulo-formulario-contacto" class="h5">Escríbenos</h3>
      <p class="small text-body-secondary">Los campos marcados con * son obligatorios.</p>
      <app-resumen-errores-formulario [form]="form" [intentos]="intentos()" [etiquetas]="etiquetas" [ids]="ids" />
      <app-campo-formulario etiqueta="Nombre completo" idCampo="contacto-nombre" [obligatorio]="true" [control]="form.controls.nombre" ayuda="Entre 2 y 60 letras.">
        <input id="contacto-nombre" class="form-control" type="text" formControlName="nombre" maxlength="60" autocomplete="name" placeholder="Ej.: María Pérez" />
      </app-campo-formulario>
      <app-campo-formulario etiqueta="Correo electrónico" idCampo="contacto-correo" [obligatorio]="true" [control]="form.controls.correo">
        <input id="contacto-correo" class="form-control" type="email" formControlName="correo" autocomplete="email" inputmode="email" placeholder="nombre@correo.com" />
      </app-campo-formulario>
      <app-campo-formulario etiqueta="Teléfono (opcional)" idCampo="contacto-telefono" [control]="form.controls.telefono" ayuda="10 dígitos, empieza por 09." [errorServidor]="servidor()['telefono'] ?? ''">
        <input id="contacto-telefono" class="form-control" type="tel" formControlName="telefono" inputmode="numeric" autocomplete="tel" maxlength="10" placeholder="0991234567" />
      </app-campo-formulario>
      <app-campo-formulario etiqueta="Mensaje" idCampo="contacto-mensaje" [obligatorio]="true" [control]="form.controls.mensaje" ayuda="Entre 10 y 400 caracteres.">
        <textarea id="contacto-mensaje" class="form-control" rows="4" formControlName="mensaje" maxlength="400"></textarea>
      </app-campo-formulario>
      <app-mensaje [tipo]="resultado().tipo" [texto]="resultado().texto" />
      <app-boton-accion class="d-block pf-boton-movil" type="submit" [cargando]="enviando()" textoCargando="Enviando…" icono="send">Enviar mensaje</app-boton-accion>
    </form>
  `,
})
export class Contacto {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly api = inject(CatalogoApi);

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60), validarNombre()]],
    correo: ['', [Validators.required, validarCorreo()]],
    telefono: ['', [validarTelefono()]],
    mensaje: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(400)]],
  });
  protected readonly etiquetas = { nombre: 'Nombre completo', correo: 'Correo electrónico', telefono: 'Teléfono', mensaje: 'Mensaje' };
  protected readonly ids = { nombre: 'contacto-nombre', correo: 'contacto-correo', telefono: 'contacto-telefono', mensaje: 'contacto-mensaje' };
  protected readonly intentos = signal(0);
  protected readonly enviando = signal(false);
  protected readonly servidor = signal<Record<string, string>>({});
  protected readonly resultado = signal<{ tipo: 'exito' | 'error'; texto: string }>({ tipo: 'exito', texto: '' });

  protected async enviar(): Promise<void> {
    this.intentos.update((n) => n + 1);
    this.resultado.set({ tipo: 'exito', texto: '' });
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.enviando()) return;
    this.enviando.set(true);
    const v = this.form.getRawValue();
    try {
      await firstValueFrom(this.api.enviarContacto({ nombre: v.nombre, correo: v.correo, telefono: v.telefono || undefined, mensaje: v.mensaje }));
      this.form.reset();
      this.intentos.set(0);
      this.resultado.set({ tipo: 'exito', texto: 'Mensaje enviado correctamente. Te responderemos pronto.' });
    } catch (error) {
      if (esApiError(error) && error.status === 400) aplicarErroresServidor(this.form, error);
      this.resultado.set({ tipo: 'error', texto: mensajeDe(error, 'No se pudo enviar el mensaje.') });
    } finally {
      this.enviando.set(false);
    }
  }
}
