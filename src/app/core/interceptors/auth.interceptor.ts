import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { REQUIERE_SESION } from '../api/api-client';
import { ApiError } from '../models/api.models';
import { ApiBloqueoService } from '../services/api-bloqueo.service';
import { StorageService } from '../services/storage.service';

/** Agrega `Authorization: Bearer <token>` cuando hay token y la petición va a la API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);

  // Cuando una pantalla se bloquea por permisos no debe salir ninguna petición.
  if (inject(ApiBloqueoService).estaBloqueada()) {
    return throwError(() => new ApiError({ status: 403, mensaje: 'No tienes acceso a esta pantalla.' }));
  }

  const token = inject(StorageService).leerToken();
  if (req.context.get(REQUIERE_SESION) && !token) {
    return throwError(() => new ApiError({ status: 401, mensaje: 'Debes iniciar sesión para continuar.' }));
  }
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};
