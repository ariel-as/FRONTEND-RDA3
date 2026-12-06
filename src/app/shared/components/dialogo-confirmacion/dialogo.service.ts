import { Injectable, signal } from '@angular/core';

export interface OpcionesConfirmacion {
  titulo: string;
  mensaje?: string;
  /** Resumen de lo que se va a hacer (H5: confirmar con resumen antes de lo irreversible). */
  resumen?: string[];
  textoConfirmar?: string;
  textoCancelar?: string;
  /** Acción peligrosa: el botón de confirmar va en rojo con contorno. */
  peligro?: boolean;
}

export interface SolicitudConfirmacion extends OpcionesConfirmacion {
  resolver: (confirmado: boolean) => void;
}

/** `dialogo.controller.js`: pide confirmación y devuelve una promesa con la respuesta. */
@Injectable({ providedIn: 'root' })
export class DialogoService {
  readonly solicitud = signal<SolicitudConfirmacion | null>(null);

  confirmar(opciones: OpcionesConfirmacion): Promise<boolean> {
    // Si ya hay un diálogo abierto se cancela antes de abrir el nuevo.
    this.solicitud()?.resolver(false);
    return new Promise<boolean>((resolve) => {
      this.solicitud.set({ ...opciones, resolver: resolve });
    });
  }

  responder(confirmado: boolean): void {
    const actual = this.solicitud();
    if (!actual) return;
    this.solicitud.set(null);
    actual.resolver(confirmado);
  }
}
