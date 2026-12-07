import { Injectable, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, isObservable } from 'rxjs';
import { mensajeDe } from '../../core/models/api.models';
import { MensajesService } from '../../core/services/mensajes.service';
import { EstadoVista, esClaveEstado, estadoDeTexto } from '../estados';
import { etiquetaCampo, fechaLocal, valorConEtiqueta } from '../etiquetas';

export interface LineaDetalle {
  etiqueta: string;
  valor: string;
  /** Las líneas de estado se muestran como insignia. */
  insignia?: EstadoVista;
}

export interface SolicitudDetalle {
  titulo: string;
  lineas: LineaDetalle[];
}

/** Aplana un objeto del servidor en líneas «etiqueta: valor» (los objetos anidados llevan prefijo). */
export function lineasDeDetalle(datos: unknown, prefijo = ''): LineaDetalle[] {
  if (datos === null || datos === undefined || typeof datos !== 'object') return [];
  return Object.entries(datos as Record<string, unknown>).flatMap(([clave, valor]) => {
    const etiqueta = prefijo ? `${prefijo} · ${etiquetaCampo(clave)}` : etiquetaCampo(clave);
    if (Array.isArray(valor)) return [{ etiqueta, valor: valor.length ? valor.map((v) => (typeof v === 'object' ? JSON.stringify(v) : String(v))).join(', ') : '—' }];
    if (valor && typeof valor === 'object') return lineasDeDetalle(valor, etiqueta);
    const texto = /^(fecha|createdAt|updatedAt|ultimoAcceso)/.test(clave) && valor ? fechaLocal(valor) : valorConEtiqueta(clave, valor);
    const insignia = esClaveEstado(clave) ? estadoDeTexto(texto, clave) : null;
    return [insignia ? { etiqueta, valor: texto, insignia } : { etiqueta, valor: texto }];
  });
}

/** `verDetalle` de lista-api.controller.js: muestra el detalle completo que devuelve el servidor. */
@Injectable({ providedIn: 'root' })
export class DetalleDialogoService {
  private readonly mensajes = inject(MensajesService);
  readonly solicitud = signal<SolicitudDetalle | null>(null);

  async ver(titulo: string, cargar: () => Promise<unknown> | Observable<unknown>): Promise<void> {
    try {
      const resultado = cargar();
      const datos = isObservable(resultado) ? await firstValueFrom(resultado) : await resultado;
      const cuerpo = (datos as { data?: unknown } | null)?.data ?? datos;
      this.solicitud.set({ titulo, lineas: lineasDeDetalle(cuerpo) });
    } catch (error) {
      this.mensajes.error(mensajeDe(error, 'No se pudo cargar el detalle.'));
    }
  }

  cerrar(): void {
    this.solicitud.set(null);
  }
}
