import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize, tap, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_AVISO_DESPERTAR_MS, API_TIMEOUT_DESPERTAR_MS, API_TIMEOUT_MS } from '../config';
import { AvisoServidorService } from '../services/aviso-servidor.service';
import { CLAVES, StorageService } from '../services/storage.service';

/**
 * La primera petición de la sesión espera hasta 60 s (Render dormido) y las demás 10 s.
 * Si pasan 2,5 s avisa que el servidor está despertando; al responder marca `pf_servidor_listo`.
 */
export const timeoutInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);
  const storage = inject(StorageService);
  const aviso = inject(AvisoServidorService);

  const despertando = !storage.leerSesion<boolean>(CLAVES.servidorListo, false);
  const limite = despertando ? API_TIMEOUT_DESPERTAR_MS : API_TIMEOUT_MS;
  const avisoId = despertando ? setTimeout(() => aviso.despertando(), API_AVISO_DESPERTAR_MS) : null;

  const terminar = (listo: boolean): void => {
    if (!despertando) return;
    if (avisoId) clearTimeout(avisoId);
    if (listo) storage.escribirSesion(CLAVES.servidorListo, true);
    aviso.listo();
  };

  return next(req).pipe(
    timeout({ first: limite }),
    tap({
      next: (evento) => { if (evento instanceof HttpResponse) terminar(true); },
      // Una respuesta con estado (aunque sea de error) significa que el servidor ya despertó.
      error: (error: unknown) => terminar(error instanceof HttpErrorResponse && error.status > 0),
    }),
    finalize(() => { if (avisoId) clearTimeout(avisoId); }),
  );
};
