import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { esApiError } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { CatalogoService } from '../../../core/services/catalogo.service';
import { SesionService } from '../../../core/services/sesion.service';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { CampoFormulario } from '../../../shared/components/campo-formulario/campo-formulario';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { ResumenErroresFormulario } from '../../../shared/components/resumen-errores-formulario/resumen-errores-formulario';
import { VerContrasena } from '../../../shared/components/ver-contrasena/ver-contrasena';
import { aplicarErroresServidor } from '../../../shared/errores-servidor';
import { validarCedula, validarCoincidencia, validarContrasena, validarCorreo, validarNombre, validarTelefono } from '../../../shared/validators';

interface Resultado {
  tipo: 'exito' | 'error' | 'info';
  texto: string;
}

/** Destino seguro después de entrar: solo rutas internas (nunca `//` ni otro sitio). */
export function destinoSeguro(volver: string | null | undefined, hayPendencia: boolean): string {
  if (hayPendencia) return '/checkout';
  return volver && volver.startsWith('/') && !volver.startsWith('//') ? volver : '/';
}

/** `/cliente/login`: iniciar sesión y crear cuenta (auth.controller.js). */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, CampoFormulario, BotonAccion, Mensaje, ResumenErroresFormulario, VerContrasena],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .pf-acceso-logo { height: 72px; width: auto; }
    .pf-acceso-form { height: 100%; }
    .pf-pestanas .nav-link { flex: 1 1 0; justify-content: center; }
  `,
  template: `
    <nav aria-label="Migas de pan" class="small">
      <ol class="breadcrumb mb-2"><li class="breadcrumb-item"><a routerLink="/">Inicio</a></li><li class="breadcrumb-item active" aria-current="page">Inscríbete</li></ol>
    </nav>
    <header class="text-center mb-4">
      <img src="img/logo/logo-planeta.png" class="pf-acceso-logo mb-3" alt="" width="80" height="72" />
      <h1 class="h2 fw-bold mb-1">Inscríbete o inicia sesión</h1>
      <p class="text-body-secondary mb-0">Necesitas sesión para contratar un plan o finalizar una compra.</p>
    </header>
    <app-mensaje tipo="info" [texto]="avisoSesion()" />

    <ul class="nav nav-tabs pf-pestanas d-flex d-lg-none mb-3" role="tablist" aria-label="Elige qué quieres hacer">
      <li class="nav-item d-flex flex-fill" role="presentation">
        <button type="button" class="nav-link w-100 d-flex" role="tab" id="pestana-login" aria-controls="panel-login" [attr.aria-selected]="pestana() === 'login'" [class.active]="pestana() === 'login'" (click)="pestana.set('login')">Ingresar</button>
      </li>
      <li class="nav-item d-flex flex-fill" role="presentation">
        <button type="button" class="nav-link w-100 d-flex" role="tab" id="pestana-registro" aria-controls="registro" [attr.aria-selected]="pestana() === 'registro'" [class.active]="pestana() === 'registro'" (click)="pestana.set('registro')">Crear cuenta</button>
      </li>
    </ul>

    <div class="row g-4 align-items-stretch">
      <section id="panel-login" class="col-12 col-lg-5 d-lg-block" [class.d-none]="pestana() !== 'login'" aria-labelledby="titulo-formulario-login">
        <form class="card card-body pf-acceso-form" [formGroup]="login" (ngSubmit)="entrar()" novalidate>
          <h2 id="titulo-formulario-login" class="h4">Iniciar sesión</h2>
          <app-resumen-errores-formulario [form]="login" [intentos]="intentosLogin()" [etiquetas]="{ correo: 'Correo electrónico', contrasena: 'Contraseña' }" [ids]="{ correo: 'correo', contrasena: 'contrasena' }" />
          <app-campo-formulario etiqueta="Correo electrónico" idCampo="correo" [obligatorio]="true" [control]="login.controls.correo" ayuda="Usa el correo con el que te registraste.">
            <input id="correo" class="form-control" type="email" formControlName="correo" autocomplete="email" inputmode="email" />
          </app-campo-formulario>
          <app-campo-formulario etiqueta="Contraseña" idCampo="contrasena" [obligatorio]="true" [control]="login.controls.contrasena" ayuda="Entre 8 y 72 caracteres.">
            <div class="input-group">
              <input id="contrasena" class="form-control" [type]="verLogin() ? 'text' : 'password'" formControlName="contrasena" autocomplete="current-password" maxlength="72" />
              <app-ver-contrasena [(visible)]="verLogin" />
            </div>
          </app-campo-formulario>
          <app-mensaje [tipo]="resultadoLogin().tipo" [texto]="resultadoLogin().texto" />
          <app-boton-accion class="d-block pf-boton-ancho" type="submit" [cargando]="entrando()" textoCargando="Ingresando…">Iniciar sesión</app-boton-accion>
          <p class="small mt-3 mb-0">¿Formas parte del equipo? <a routerLink="/admin/login">Accede al panel administrativo</a>.</p>
        </form>
      </section>

      <section id="registro" class="col-12 col-lg-7 d-lg-block" [class.d-none]="pestana() !== 'registro'" aria-labelledby="titulo-formulario-registro">
        <form class="card card-body pf-acceso-form" [formGroup]="registro" (ngSubmit)="registrar()" novalidate>
          <h2 id="titulo-formulario-registro" class="h4">Crear cuenta</h2>
          <p class="small text-body-secondary">Tu cuenta se guarda en el sistema del gimnasio. La contraseña se protege en el servidor.</p>
          <app-resumen-errores-formulario [form]="registro" [intentos]="intentosRegistro()" [etiquetas]="etiquetasRegistro" [ids]="idsRegistro" />
          <fieldset>
            <legend class="fs-6"><i class="bi bi-person-lines-fill" aria-hidden="true"></i> Tus datos</legend>
            <div class="row">
              <div class="col-12 col-md-6">
                <app-campo-formulario etiqueta="Nombres" idCampo="nombre-registro" [obligatorio]="true" [control]="registro.controls.nombre">
                  <input id="nombre-registro" class="form-control" type="text" formControlName="nombre" maxlength="60" autocomplete="given-name" />
                </app-campo-formulario>
              </div>
              <div class="col-12 col-md-6">
                <app-campo-formulario etiqueta="Apellidos" idCampo="apellido-registro" [obligatorio]="true" [control]="registro.controls.apellido">
                  <input id="apellido-registro" class="form-control" type="text" formControlName="apellido" maxlength="60" autocomplete="family-name" />
                </app-campo-formulario>
              </div>
              <div class="col-12 col-md-6">
                <app-campo-formulario etiqueta="Cédula" idCampo="cedula-registro" [obligatorio]="true" [control]="registro.controls.cedula" ayuda="10 dígitos, sin guiones.">
                  <input id="cedula-registro" class="form-control" type="text" formControlName="cedula" inputmode="numeric" maxlength="10" autocomplete="off" />
                </app-campo-formulario>
              </div>
              <div class="col-12 col-md-6">
                <app-campo-formulario etiqueta="Teléfono" idCampo="telefono-registro" [obligatorio]="true" [control]="registro.controls.telefono" ayuda="10 dígitos, empieza por 09.">
                  <input id="telefono-registro" class="form-control" type="tel" formControlName="telefono" inputmode="numeric" maxlength="10" autocomplete="tel" />
                </app-campo-formulario>
              </div>
            </div>
            <app-campo-formulario etiqueta="Correo electrónico" idCampo="correo-registro" [obligatorio]="true" [control]="registro.controls.correo">
              <input id="correo-registro" class="form-control" type="email" formControlName="correo" autocomplete="email" inputmode="email" />
            </app-campo-formulario>
            <app-campo-formulario etiqueta="Nivel de entrenamiento" idCampo="nivel" [obligatorio]="true" [control]="registro.controls.nivelId" ayuda="Elige tu nivel para orientar tu entrenamiento.">
              <select id="nivel" class="form-select" formControlName="nivelId">
                <option value="">Selecciona un nivel</option>
                @for (n of niveles(); track n.id) {
                  <option [value]="n['id'] || n['codigo']">{{ n['descripcion'] || n['nombre'] || n.id }}</option>
                }
              </select>
            </app-campo-formulario>
            @if (errorNiveles()) {
              <p class="text-danger small" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ errorNiveles() }}</p>
            }
          </fieldset>
          <fieldset>
            <legend class="fs-6"><i class="bi bi-shield-lock" aria-hidden="true"></i> Tu contraseña</legend>
            <app-campo-formulario etiqueta="Contraseña" idCampo="contrasena-registro" [obligatorio]="true" [control]="registro.controls.contrasena" ayuda="Al menos 8 caracteres, con letras y números.">
              <div class="input-group">
                <input id="contrasena-registro" class="form-control" [type]="verRegistro() ? 'text' : 'password'" formControlName="contrasena" autocomplete="new-password" maxlength="72" />
                <app-ver-contrasena [(visible)]="verRegistro" />
              </div>
            </app-campo-formulario>
            <app-campo-formulario etiqueta="Repite la contraseña" idCampo="confirmar" [obligatorio]="true" [control]="registro.controls.confirmar">
              <div class="input-group">
                <input id="confirmar" class="form-control" [type]="verRegistro() ? 'text' : 'password'" formControlName="confirmar" autocomplete="new-password" maxlength="72" />
              </div>
            </app-campo-formulario>
          </fieldset>
          <app-mensaje [tipo]="resultadoRegistro().tipo" [texto]="resultadoRegistro().texto" />
          <app-boton-accion class="d-block pf-boton-ancho" type="submit" [cargando]="registrando()" textoCargando="Creando cuenta…">Crear cuenta</app-boton-accion>
        </form>
      </section>
    </div>
  `,
})
export class Login implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly catalogo = inject(CatalogoService);

  protected readonly login = this.fb.group({
    correo: ['', [Validators.required, validarCorreo()]],
    contrasena: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
  });
  protected readonly registro = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60), validarNombre()]],
    apellido: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60), validarNombre()]],
    cedula: ['', [Validators.required, validarCedula()]],
    telefono: ['', [Validators.required, validarTelefono()]],
    correo: ['', [Validators.required, validarCorreo()]],
    nivelId: ['', [Validators.required]],
    contrasena: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72), validarContrasena()]],
    confirmar: ['', [Validators.required, validarCoincidencia('contrasena')]],
  });
  protected readonly etiquetasRegistro = { nombre: 'Nombres', apellido: 'Apellidos', cedula: 'Cédula', telefono: 'Teléfono', correo: 'Correo electrónico', nivelId: 'Nivel de entrenamiento', contrasena: 'Contraseña', confirmar: 'Repite la contraseña' };
  protected readonly idsRegistro = { nombre: 'nombre-registro', apellido: 'apellido-registro', cedula: 'cedula-registro', telefono: 'telefono-registro', correo: 'correo-registro', nivelId: 'nivel', contrasena: 'contrasena-registro', confirmar: 'confirmar' };

  protected readonly avisoSesion = signal('');
  protected readonly niveles = signal<Registro[]>([]);
  protected readonly errorNiveles = signal('');
  protected readonly verLogin = signal(false);
  /** Pestaña visible en móvil (en escritorio se ven las dos lado a lado). */
  protected readonly pestana = signal<'login' | 'registro'>('login');
  protected readonly verRegistro = signal(false);
  protected readonly intentosLogin = signal(0);
  protected readonly intentosRegistro = signal(0);
  protected readonly entrando = signal(false);
  protected readonly registrando = signal(false);
  protected readonly resultadoLogin = signal<Resultado>({ tipo: 'info', texto: '' });
  protected readonly resultadoRegistro = signal<Resultado>({ tipo: 'info', texto: '' });

  constructor() {
    // Al cambiar la contraseña se revisa de nuevo la confirmación.
    this.registro.controls.contrasena.valueChanges.subscribe(() => this.registro.controls.confirmar.updateValueAndValidity());
  }

  async ngOnInit(): Promise<void> {
    this.avisoSesion.set(this.sesion.consumirAviso() ?? '');
    if (this.ruta.snapshot.fragment === 'registro') this.pestana.set('registro');
    try {
      const lista = await this.catalogo.niveles();
      this.niveles.set(lista);
      if (!lista.length) this.errorNiveles.set('No se pudieron cargar los niveles: intenta de nuevo más tarde.');
    } catch {
      this.errorNiveles.set('No se pudieron cargar los niveles: intenta de nuevo más tarde.');
    }
  }

  private destino(): string {
    return destinoSeguro(this.ruta.snapshot.queryParamMap.get('volver'), this.sesion.tienePendencia('checkout'));
  }

  protected async entrar(): Promise<void> {
    this.intentosLogin.update((n) => n + 1);
    this.resultadoLogin.set({ tipo: 'info', texto: '' });
    if (this.login.invalid) return this.login.markAllAsTouched();
    this.entrando.set(true);
    const { correo, contrasena } = this.login.getRawValue();
    const r = await this.sesion.iniciarSesion(correo, contrasena, 'cliente');
    this.entrando.set(false);
    if (!r.ok) return this.resultadoLogin.set({ tipo: 'error', texto: r.mensaje || 'No se pudo iniciar sesión.' });
    this.resultadoLogin.set({ tipo: 'exito', texto: r.mensaje });
    await this.router.navigateByUrl(this.destino());
  }

  protected async registrar(): Promise<void> {
    this.intentosRegistro.update((n) => n + 1);
    this.resultadoRegistro.set({ tipo: 'info', texto: '' });
    if (this.registro.invalid) return this.registro.markAllAsTouched();
    const v = this.registro.getRawValue();
    if (v.contrasena !== v.confirmar) return this.resultadoRegistro.set({ tipo: 'error', texto: 'Las contraseñas no coinciden.' });
    this.registrando.set(true);
    const r = await this.sesion.registrarCliente({ cedula: v.cedula, nombre: v.nombre, apellido: v.apellido, correo: v.correo, telefono: v.telefono, nivelId: v.nivelId, contrasena: v.contrasena });
    this.registrando.set(false);
    if (!r.ok) {
      if (esApiError(r.error) && r.error.status === 400) aplicarErroresServidor(this.registro, r.error, { nivel: 'nivelId' });
      return this.resultadoRegistro.set({ tipo: 'error', texto: r.mensaje || 'No se pudo crear la cuenta.' });
    }
    this.resultadoRegistro.set({ tipo: 'exito', texto: 'Cuenta creada. Redirigiendo…' });
    await this.router.navigateByUrl(this.destino());
  }
}
