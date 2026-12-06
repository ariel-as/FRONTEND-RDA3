import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SesionService } from '../../../core/services/sesion.service';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { CampoFormulario } from '../../../shared/components/campo-formulario/campo-formulario';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { ResumenErroresFormulario } from '../../../shared/components/resumen-errores-formulario/resumen-errores-formulario';
import { VerContrasena } from '../../../shared/components/ver-contrasena/ver-contrasena';
import { validarCorreo } from '../../../shared/validators';

/** Destino después de entrar al panel: solo rutas internas del panel; si no, el dashboard. */
export function destinoPanel(volver: string | null | undefined): string {
  return volver && volver.startsWith('/admin') && !volver.startsWith('//') && !volver.startsWith('/admin/login') ? volver : '/admin';
}

/** `/admin/login` (admin.controller.js `iniciarLoginAdmin`): acceso del personal con rol esperado `admin`. */
@Component({
  selector: 'app-login-admin',
  imports: [ReactiveFormsModule, RouterLink, CampoFormulario, BotonAccion, Mensaje, ResumenErroresFormulario, VerContrasena],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main id="contenido" class="container py-5" style="max-width: 32rem" tabindex="-1">
      <a class="saltar-contenido" href="#contenido">Saltar al contenido</a>
      <h1 class="h3 mb-1">Acceso administrativo</h1>
      <p class="text-body-secondary">Solo para el personal de Planeta Fitness.</p>
      <app-mensaje tipo="advertencia" [texto]="aviso()" />
      <form class="card card-body" [formGroup]="form" (ngSubmit)="entrar()" novalidate>
        <app-resumen-errores-formulario [form]="form" [intentos]="intentos()" [etiquetas]="{ correo: 'Correo electrónico', contrasena: 'Contraseña' }" [ids]="{ correo: 'correo', contrasena: 'contrasena' }" />
        <app-campo-formulario etiqueta="Correo electrónico" idCampo="correo" [obligatorio]="true" [control]="form.controls.correo">
          <input id="correo" class="form-control" type="email" formControlName="correo" autocomplete="username" inputmode="email" />
        </app-campo-formulario>
        <app-campo-formulario etiqueta="Contraseña" idCampo="contrasena" [obligatorio]="true" [control]="form.controls.contrasena">
          <div class="input-group">
            <input id="contrasena" class="form-control" [type]="ver() ? 'text' : 'password'" formControlName="contrasena" autocomplete="current-password" maxlength="72" />
            <app-ver-contrasena [(visible)]="ver" />
          </div>
        </app-campo-formulario>
        <app-mensaje [tipo]="resultado().tipo" [texto]="resultado().texto" />
        <app-boton-accion type="submit" [cargando]="entrando()" textoCargando="Ingresando…">Iniciar sesión</app-boton-accion>
        <p class="small mt-3 mb-0"><a routerLink="/">Volver al sitio</a></p>
      </form>
    </main>
  `,
})
export class LoginAdmin implements OnInit {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    correo: ['', [Validators.required, validarCorreo()]],
    contrasena: ['', [Validators.required]],
  });
  protected readonly intentos = signal(0);
  protected readonly entrando = signal(false);
  protected readonly ver = signal(false);
  protected readonly aviso = signal('');
  protected readonly resultado = signal<{ tipo: 'exito' | 'error' | 'info'; texto: string }>({ tipo: 'info', texto: '' });

  ngOnInit(): void {
    // Quien ya tiene sesión del panel va directo al dashboard.
    if (this.sesion.haySesion() && this.sesion.esAdministrador()) {
      void this.router.navigateByUrl(this.destino());
      return;
    }
    this.aviso.set(this.sesion.consumirAviso() ?? '');
  }

  protected destino(): string {
    return destinoPanel(this.ruta.snapshot.queryParamMap.get('volver'));
  }

  protected async entrar(): Promise<void> {
    this.intentos.update((n) => n + 1);
    this.resultado.set({ tipo: 'info', texto: '' });
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.entrando.set(true);
    const { correo, contrasena } = this.form.getRawValue();
    const r = await this.sesion.iniciarSesion(correo.trim(), contrasena, 'admin');
    if (!r.ok) {
      this.entrando.set(false);
      return this.resultado.set({ tipo: 'error', texto: r.mensaje || 'No se pudo iniciar sesión.' });
    }
    // Trae /auth/me para guardar los permisos con la sesión; sin ellos solo ADM tiene acceso.
    try {
      await this.sesion.refrescarPerfil();
    } catch {
      this.resultado.set({ tipo: 'info', texto: 'No se pudieron cargar los permisos del servidor; verás solo lo que tu rol permite.' });
    }
    this.entrando.set(false);
    this.resultado.set({ tipo: 'exito', texto: 'Sesión iniciada.' });
    await this.router.navigateByUrl(this.destino());
  }
}
