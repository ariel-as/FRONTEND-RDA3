import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { TimeoutError, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { registrarLog } from '../error-handler';
import { ApiError } from '../models/api.models';
import { SesionService } from '../services/sesion.service';
import { StorageService } from '../services/storage.service';

interface CuerpoError {
  mensaje?: string;
  detalles?: unknown;
  correlationId?: string;
}

function leerCuerpo(error: HttpErrorResponse): CuerpoError | null {
  const cuerpo = error.error as unknown;
  if (cuerpo && typeof cuerpo === 'object' && !(cuerpo instanceof Blob) && !(cuerpo instanceof ProgressEvent)) return cuerpo as CuerpoError;
  if (typeof cuerpo === 'string') {
    try {
      return JSON.parse(cuerpo) as CuerpoError;
    } catch {
      return null;
    }
  }
  return null;
}

/** Mensaje por estado, igual que api.model.js. */
export function mensajeParaEstado(status: number, data: CuerpoError | null): string {
  let mensaje = data?.mensaje || 'Ocurrió un error.';
  if (status >= 500) mensaje = 'Ocurrió un error en el servidor. Inténtalo más tarde.';
  else if (status === 401 && !data?.mensaje) mensaje = 'Tu sesión no es válida o ha expirado.';
  else if (status === 403 && !data?.mensaje) mensaje = 'Tu cuenta no tiene permiso para realizar esta acción.';
  else if (status === 404 && !data?.mensaje) mensaje = 'No se encontró el recurso solicitado.';
  else if (status === 429 && !data?.mensaje) mensaje = 'Espera unos minutos y vuelve a probar.';
  return mensaje;
}

export const MENSAJE_TIMEOUT = 'El servidor tardó demasiado en responder. Inténtalo de nuevo.';
export const MENSAJE_RED = 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';

/** Convierte cualquier fallo en `ApiError`; con 401 y sesión iniciada la cierra y manda al login. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);
  const storage = inject(StorageService);
  const sesion = inject(SesionService);
  const router = inject(Router);
  const habiaToken = Boolean(storage.leerToken());

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof ApiError) return throwError(() => error);

      if (error instanceof TimeoutError) {
        registrarLog('error', 'Timeout de la API', router.url);
        return throwError(() => new ApiError({ status: 0, mensaje: MENSAJE_TIMEOUT }));
      }
      if (error instanceof HttpErrorResponse) {
        if (error.status === 0) {
          registrarLog('error', 'Error de red', router.url);
          return throwError(() => new ApiError({ status: 0, mensaje: MENSAJE_RED }));
        }
        const data = leerCuerpo(error);
        const apiError = new ApiError({
          status: error.status,
          mensaje: mensajeParaEstado(error.status, data),
          detalles: data?.detalles ?? null,
          correlationId: data?.correlationId ?? null,
        });
        if (error.status >= 500) registrarLog('error', `HTTP ${error.status}: ${data?.mensaje ?? 'error del servidor'}`, router.url, apiError.correlationId);
        if (error.status === 401 && habiaToken) sesion.expirar();
        return throwError(() => apiError);
      }
      return throwError(() => error);
    }),
  );
};
