import { ErrorHandler, Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { esApiError } from './models/api.models';
import { MensajesService } from './services/mensajes.service';

export interface RegistroLog {
  nivel: 'info' | 'warn' | 'error';
  mensaje: string;
  ruta: string;
  correlationId: string | null;
  fecha: string;
}

/** Escribe en consola una línea JSON `{ nivel, mensaje, ruta, correlationId, fecha }`. */
export function registrarLog(nivel: RegistroLog['nivel'], mensaje: string, ruta: string, correlationId: string | null = null): RegistroLog {
  const registro: RegistroLog = { nivel, mensaje, ruta, correlationId, fecha: new Date().toISOString() };
  const linea = JSON.stringify(registro);
  if (nivel === 'error') console.error(linea);
  else if (nivel === 'warn') console.warn(linea);
  else console.info(linea);
  return registro;
}

/** ErrorHandler global: registra el detalle técnico y al usuario solo le muestra un mensaje amigable. */
@Injectable()
export class ErrorHandlerGlobal implements ErrorHandler {
  private readonly router = inject(Router);
  private readonly mensajes = inject(MensajesService);

  handleError(error: unknown): void {
    const detalle = error instanceof Error ? error.message : String(error);
    const correlationId = esApiError(error) ? error.correlationId : null;
    registrarLog('error', detalle, this.router.url, correlationId);
    // Nunca se muestran trazas: solo un aviso amigable.
    this.mensajes.error('Ocurrió un problema inesperado. Inténtalo de nuevo; si continúa, avisa al administrador.');
  }
}
