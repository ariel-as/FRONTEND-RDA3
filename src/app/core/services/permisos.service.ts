import { Injectable, inject } from '@angular/core';
import { Usuario } from '../models/sesion.models';
import { SesionService, codigosRol } from './sesion.service';

/**
 * permisos.model.js. El backend devuelve en /auth/me una lista `permisos` con textos `grupo:accion`.
 * El frontend solo los usa para armar una interfaz clara: quien protege de verdad es el servidor.
 *
 * - ADM puede todo.
 * - Un permiso de grupo (`pedidos`) se cumple con cualquier `pedidos:<accion>`.
 * - Un permiso concreto (`pedidos:convertir`) se cumple con el mismo texto, con `pedidos:*` o con `*`.
 * - Si el servidor todavía no envía `permisos`, solo ADM tiene acceso.
 */
export type Permiso = string | string[] | null | undefined;

function cumple(lista: string[], permiso: string): boolean {
  const texto = String(permiso || '').trim();
  if (!texto) return true;
  if (lista.includes('*')) return true;
  const [grupo, accion] = texto.split(':');
  if (!accion) return lista.some((p) => p === grupo || p.startsWith(`${grupo}:`));
  return lista.includes(texto) || lista.includes(`${grupo}:*`);
}

@Injectable({ providedIn: 'root' })
export class PermisosService {
  private readonly sesion = inject(SesionService);

  esAdm(usuario: Usuario | null = this.sesion.usuario()): boolean {
    if (!usuario) return false;
    const codigos = codigosRol(usuario);
    return codigos.includes('ADM') || (!codigos.length && usuario.rol === 'admin');
  }

  permisosUsuario(usuario: Usuario | null = this.sesion.usuario()): string[] | null {
    return Array.isArray(usuario?.permisos) ? usuario.permisos.map((p) => String(p).trim()).filter(Boolean) : null;
  }

  servidorEnviaPermisos(usuario: Usuario | null = this.sesion.usuario()): boolean {
    return this.permisosUsuario(usuario) !== null;
  }

  /** `permiso` puede ser un texto o una lista (basta con cumplir uno). */
  puede(permiso: Permiso, usuario: Usuario | null = this.sesion.usuario()): boolean {
    if (!usuario) return false;
    if (this.esAdm(usuario)) return true;
    if (permiso === null || permiso === undefined || permiso === '') return true;
    const lista = this.permisosUsuario(usuario);
    if (!lista) return false;
    const opciones = Array.isArray(permiso) ? permiso : [permiso];
    return opciones.some((p) => cumple(lista, p));
  }
}
