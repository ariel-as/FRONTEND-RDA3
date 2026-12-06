import { Injectable, signal } from '@angular/core';

export type TipoMensaje = 'exito' | 'error' | 'info' | 'advertencia';

export interface MensajeGlobal {
  id: number;
  tipo: TipoMensaje;
  texto: string;
}

/** Cola de mensajes breves (éxito, error, aviso). Los muestra `app-mensaje` en modo global. */
@Injectable({ providedIn: 'root' })
export class MensajesService {
  private contador = 0;
  readonly mensajes = signal<MensajeGlobal[]>([]);

  mostrar(tipo: TipoMensaje, texto: string, duracionMs = 6000): number {
    const id = ++this.contador;
    this.mensajes.update((lista) => [...lista, { id, tipo, texto }]);
    // Los errores se quedan hasta que el usuario los cierre; el resto desaparece solo.
    if (tipo !== 'error' && duracionMs > 0) setTimeout(() => this.cerrar(id), duracionMs);
    return id;
  }
  exito(texto: string): number { return this.mostrar('exito', texto); }
  error(texto: string): number { return this.mostrar('error', texto); }
  info(texto: string): number { return this.mostrar('info', texto); }
  advertencia(texto: string): number { return this.mostrar('advertencia', texto); }

  cerrar(id: number): void {
    this.mensajes.update((lista) => lista.filter((m) => m.id !== id));
  }
}
