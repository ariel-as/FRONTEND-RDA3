import { Injectable } from '@angular/core';

// Mismas claves de storage.model.js.
export const CLAVES = {
  carrito: 'carrito',
  preferencias: 'preferencias',
  cookieAviso: 'pf_aviso_cookies',
  ultimaActualizacion: 'ultimaActualizacion',
  sesionUsuario: 'usuario',
  sesionToken: 'pf_token',
  sesionPendiente: 'sesionPendiente',
  borradorFormulario: 'pf_borrador_formulario',
  tema: 'pf_tema',
  servidorListo: 'pf_servidor_listo',
  perfilRevisado: 'pf_perfil_revisado',
  avisoSesion: 'pf_aviso_sesion',
} as const;

function leerJson<T>(almacen: Storage, clave: string, porDefecto: T): T {
  try {
    const crudo = almacen.getItem(clave);
    return crudo === null ? porDefecto : (JSON.parse(crudo) as T);
  } catch (error) {
    console.warn(`No se pudo leer "${clave}" del almacenamiento:`, error);
    return porDefecto;
  }
}

function escribirJson(almacen: Storage, clave: string, valor: unknown): boolean {
  try {
    almacen.setItem(clave, JSON.stringify(valor));
    return true;
  } catch (error) {
    console.warn(`No se pudo escribir "${clave}" en el almacenamiento:`, error);
    return false;
  }
}

function decodificarPayloadJwt(token: string): { exp?: number } | null {
  try {
    const [, payload] = String(token || '').split('.');
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );
    return JSON.parse(json) as { exp?: number };
  } catch {
    return null;
  }
}

/** Equivale a storage.model.js: localStorage (carrito, tema) y sessionStorage (sesión). */
@Injectable({ providedIn: 'root' })
export class StorageService {
  leerLocal<T>(clave: string, porDefecto: T): T {
    return leerJson(localStorage, clave, porDefecto);
  }
  escribirLocal(clave: string, valor: unknown): boolean {
    return escribirJson(localStorage, clave, valor);
  }
  leerSesion<T>(clave: string, porDefecto: T): T {
    return leerJson(sessionStorage, clave, porDefecto);
  }
  escribirSesion(clave: string, valor: unknown): boolean {
    return escribirJson(sessionStorage, clave, valor);
  }
  borrarSesionClave(clave: string): void {
    try {
      sessionStorage.removeItem(clave);
    } catch (error) {
      console.warn(`No se pudo borrar "${clave}" de sessionStorage:`, error);
    }
  }

  /** Cookie simple (aviso de cookies): `SameSite=Lax`, ruta raíz. */
  escribirCookie(nombre: string, valor: string, dias: number): void {
    const vence = new Date(Date.now() + dias * 86400000).toUTCString();
    document.cookie = `${encodeURIComponent(nombre)}=${encodeURIComponent(valor)}; expires=${vence}; path=/; SameSite=Lax`;
  }
  leerCookie(nombre: string): string | null {
    const prefijo = `${encodeURIComponent(nombre)}=`;
    const par = document.cookie.split('; ').find((c) => c.startsWith(prefijo));
    return par ? decodeURIComponent(par.slice(prefijo.length)) : null;
  }

  guardarTokenYUsuario(token: string | undefined, usuario: unknown): void {
    if (token) this.escribirSesion(CLAVES.sesionToken, token);
    if (usuario) this.escribirSesion(CLAVES.sesionUsuario, usuario);
  }

  /** Devuelve el token si existe y no está vencido; si venció, borra la sesión. */
  leerToken(): string | null {
    const token = this.leerSesion<string | null>(CLAVES.sesionToken, null);
    if (!token) return null;
    const payload = decodificarPayloadJwt(token);
    if (payload?.exp && Date.now() >= payload.exp * 1000) {
      this.borrarSesion();
      return null;
    }
    return token;
  }

  leerUsuarioGuardado<T>(): T | null {
    return this.leerSesion<T | null>(CLAVES.sesionUsuario, null);
  }

  borrarSesion(): void {
    this.borrarSesionClave(CLAVES.sesionToken);
    this.borrarSesionClave(CLAVES.sesionUsuario);
    this.borrarSesionClave(CLAVES.sesionPendiente);
  }

  registrarActualizacion(): string {
    const marca = new Date().toISOString();
    this.escribirLocal(CLAVES.ultimaActualizacion, marca);
    return marca;
  }
}
