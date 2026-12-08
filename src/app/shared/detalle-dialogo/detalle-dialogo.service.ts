import { Injectable, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, isObservable } from 'rxjs';
import { mensajeDe } from '../../core/models/api.models';
import { MensajesService } from '../../core/services/mensajes.service';
import { SeccionDetalle, seccionesDeDetalle } from './detalle-formato';

export type { CampoDetalle, ColumnaDetalle, SeccionDetalle, ValorDetalle } from './detalle-formato';
export { seccionesDeDetalle } from './detalle-formato';

export interface SolicitudDetalle {
  titulo: string;
  secciones: SeccionDetalle[];
}

/** `verDetalle` de lista-api.controller.js: muestra el detalle completo que devuelve el servidor, por secciones. */
@Injectable({ providedIn: 'root' })
export class DetalleDialogoService {
  private readonly mensajes = inject(MensajesService);
  readonly solicitud = signal<SolicitudDetalle | null>(null);

  async ver(titulo: string, cargar: () => Promise<unknown> | Observable<unknown>): Promise<void> {
    try {
      const resultado = cargar();
      const datos = isObservable(resultado) ? await firstValueFrom(resultado) : await resultado;
      const cuerpo = (datos as { data?: unknown } | null)?.data ?? datos;
      this.solicitud.set({ titulo, secciones: seccionesDeDetalle(cuerpo) });
    } catch (error) {
      this.mensajes.error(mensajeDe(error, 'No se pudo cargar el detalle.'));
    }
  }

  cerrar(): void {
    this.solicitud.set(null);
  }
}
