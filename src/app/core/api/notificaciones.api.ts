import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiClient, consulta, e } from './api-client';
import { Params } from '../models/api.models';
import { ListaNotificaciones, Notificacion } from '../models/dominio.models';

interface NotificacionCruda {
  id?: string | number;
  tipoNombre?: string;
  tipo?: string;
  mensaje?: string;
  fechaEnvio?: string | null;
  leida?: boolean | string;
  estado?: string;
}

// Normaliza una notificación sin suponer un único nombre de campo para "leída".
function normalizar(n: NotificacionCruda = {}): Notificacion {
  return {
    id: n.id,
    // El backend no envía título: se usa tipoNombre (V vencimiento, P promoción, L pedido listo, K lote por caducar, S stock mínimo).
    titulo: n.tipoNombre || '',
    tipo: n.tipo || '',
    mensaje: n.mensaje || '',
    fecha: n.fechaEnvio || null,
    leida: n.leida === true || n.leida === 'S' || n.estado === 'L',
  };
}

/** notificaciones.model.js */
@Injectable({ providedIn: 'root' })
export class NotificacionesApi {
  private readonly api = inject(ApiClient);

  listar(params: Params = { limit: 20 }): Observable<ListaNotificaciones> {
    return this.api
      .get<NotificacionCruda[] | { data?: NotificacionCruda[]; noLeidas?: number; pagination?: unknown }>(`/notificaciones${consulta(params)}`, { requiereSesion: true })
      .pipe(
        map((res) => {
          const crudas = Array.isArray(res) ? res : (res?.data ?? []);
          const items = crudas.map(normalizar);
          const noLeidas = Array.isArray(res) ? NaN : Number(res?.noLeidas);
          return {
            items,
            noLeidas: Number.isFinite(noLeidas) ? noLeidas : items.filter((x) => !x.leida).length,
            pagination: Array.isArray(res) ? undefined : res?.pagination,
          };
        }),
      );
  }

  marcarLeida(id: string | number): Observable<unknown> {
    return this.api.patch(`/notificaciones/${e(String(id))}/leida`, {}, { requiereSesion: true });
  }
}
