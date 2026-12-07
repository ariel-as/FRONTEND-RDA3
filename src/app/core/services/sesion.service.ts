import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SesionApi } from '../api/sesion.api';
import { ApiError, esApiError } from '../models/api.models';
import { DatosRegistro, Pendencia, ResultadoSesion, RolEsperado, Usuario } from '../models/sesion.models';
import { CacheCatalogos } from './cache-catalogos.service';
import { CLAVES, StorageService } from './storage.service';

// `staff` es el personal del panel sin ADM (REC, ENT o CON).
export const ROLES = { cliente: 'user', admin: 'admin', personal: 'staff' } as const;
const ROLES_PANEL = ['admin', 'staff'];
const CODIGOS_PANEL = ['ADM', 'REC', 'ENT', 'CON'];

export function codigosRol(usuario: Usuario | null | undefined): string[] {
  if (!Array.isArray(usuario?.roles)) return [];
  return usuario.roles
    .map((rol) => (typeof rol === 'string' ? rol : (rol?.codigo ?? rol?.id ?? rol?.nombre)))
    .filter((c): c is string => Boolean(c))
    .map((codigo) => String(codigo).toUpperCase());
}

/** sesion.model.js: sesión del usuario con signals. */
@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly api = inject(SesionApi);
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);
  private readonly cache = inject(CacheCatalogos);

  private readonly _usuario = signal<Usuario | null>(this.storage.leerUsuarioGuardado<Usuario>());
  /** Usuario de la sesión (o null). */
  readonly usuario = this._usuario.asReadonly();
  readonly nombreCorto = computed(() => String(this._usuario()?.nombre || this._usuario()?.login || '').trim().split(/\s+/)[0]);
  readonly esPersonal = computed(() => this.tieneRol('admin'));

  usuarioActual(): Usuario | null {
    return this._usuario();
  }

  /** Hay usuario guardado y un token vigente. Si el token venció, limpia la sesión. */
  haySesion(): boolean {
    const hay = Boolean(this._usuario() && this.storage.leerToken());
    if (!hay && this._usuario() && !this.storage.leerUsuarioGuardado()) this._usuario.set(null);
    return hay;
  }

  codigosRol(usuario: Usuario | null | undefined = this._usuario()): string[] {
    return codigosRol(usuario);
  }

  tieneRol(rol: string): boolean {
    const u = this._usuario();
    if (!u) return false;
    const codigos = codigosRol(u);
    if (rol === ROLES.cliente || rol === 'cliente') return u.rol === 'user' || codigos.includes('CLI');
    if (rol === ROLES.admin || rol === 'admin') {
      return ROLES_PANEL.includes(String(u.rol)) || codigos.some((c) => CODIGOS_PANEL.includes(c));
    }
    return u.rol === rol || codigos.includes(String(rol).toUpperCase());
  }

  esAdministrador(): boolean {
    return this.tieneRol(ROLES.admin);
  }

  async iniciarSesion(correo: string, contrasena: string, rolEsperado: RolEsperado = 'cliente'): Promise<ResultadoSesion> {
    try {
      const data = await firstValueFrom(this.api.login(correo, contrasena));
      const usuario = (data?.usuario || data) as Usuario;
      const token = data?.token;
      const esperado = rolEsperado === 'cliente' ? 'user' : rolEsperado;
      const codigos = codigosRol(usuario);
      const esTipoEsperado =
        esperado === 'admin'
          ? ROLES_PANEL.includes(String(usuario?.rol)) || codigos.some((c) => CODIGOS_PANEL.includes(c))
          : usuario?.rol === 'user' || codigos.includes('CLI');
      if (!esTipoEsperado) {
        const mensaje =
          esperado === 'admin'
            ? 'Esta cuenta es de cliente. Ingresa desde el inicio de sesión de clientes.'
            : 'Esta cuenta es de administrador. Ingresa desde el acceso administrativo.';
        return { ok: false, mensaje };
      }
      this.guardar(token, usuario);
      return { ok: true, usuario, mensaje: `Sesión iniciada. Bienvenido, ${usuario.nombre || usuario.login || ''}.` };
    } catch (error) {
      return { ok: false, mensaje: mensajeError(error, 'No se pudo iniciar sesión.'), error };
    }
  }

  async registrarCliente(datos: DatosRegistro): Promise<ResultadoSesion> {
    try {
      const data = await firstValueFrom(this.api.register(datos));
      const usuario = (data?.usuario || data) as Usuario;
      if (data?.token) this.guardar(data.token, usuario);
      return { ok: true, usuario, mensaje: 'Cuenta creada correctamente.' };
    } catch (error) {
      return { ok: false, mensaje: mensajeError(error, 'No se pudo crear la cuenta.'), error };
    }
  }

  async refrescarPerfil(): Promise<Usuario> {
    const data = await firstValueFrom(this.api.me());
    const usuario: Usuario = { ...((data?.usuario || data) as Usuario) };
    // La fase 2 agrega `permisos` (lista `grupo:accion`); se guarda junto con la sesión.
    const permisos = data?.permisos ?? usuario.permisos;
    if (Array.isArray(permisos)) usuario.permisos = permisos;
    else delete usuario.permisos;
    const token = this.storage.leerToken();
    if (token) this.guardar(token, usuario);
    return usuario;
  }

  cerrarSesion(): boolean {
    this.storage.borrarSesion();
    // Lo guardado en memoria depende de los permisos del usuario: no pasa a la siguiente sesión.
    this.cache.limpiar();
    this._usuario.set(null);
    return true;
  }

  /** Sesión vencida (401 con sesión): limpia, deja el aviso y manda al login de su área con `?volver=`. */
  expirar(): void {
    const url = this.router.url;
    this.cerrarSesion();
    this.storage.escribirSesion(CLAVES.avisoSesion, 'Tu sesión expiró. Inicia sesión de nuevo.');
    const destino = url.startsWith('/admin') ? '/admin/login' : '/cliente/login';
    void this.router.navigate([destino], { queryParams: { volver: url } });
  }

  /** Aviso guardado por `expirar()`; se lee una sola vez (lo muestra la pantalla de login). */
  consumirAviso(): string | null {
    const aviso = this.storage.leerSesion<string | null>(CLAVES.avisoSesion, null);
    if (aviso) this.storage.borrarSesionClave(CLAVES.avisoSesion);
    return aviso;
  }

  guardarPendencia(clave: string, datos: unknown): void {
    this.storage.escribirSesion(CLAVES.sesionPendiente, { clave, datos, momento: Date.now() } satisfies Pendencia);
  }
  tienePendencia(clave?: string): boolean {
    const p = this.storage.leerSesion<Pendencia | null>(CLAVES.sesionPendiente, null);
    return Boolean(p) && (!clave || p?.clave === clave);
  }
  consumirPendencia(clave?: string): Pendencia | null {
    const p = this.storage.leerSesion<Pendencia | null>(CLAVES.sesionPendiente, null);
    if (!p) return null;
    if (clave && p.clave !== clave) return null;
    this.storage.borrarSesionClave(CLAVES.sesionPendiente);
    return p;
  }

  private guardar(token: string | undefined, usuario: Usuario): void {
    this.storage.guardarTokenYUsuario(token, usuario);
    this._usuario.set(usuario);
  }
}

function mensajeError(error: unknown, porDefecto: string): string {
  return esApiError(error as ApiError) ? (error as ApiError).mensaje || porDefecto : porDefecto;
}
