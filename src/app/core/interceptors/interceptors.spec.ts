import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NEVER, Observable, Subject, TimeoutError, firstValueFrom, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiClient } from '../api/api-client';
import { ApiError } from '../models/api.models';
import { AvisoServidorService } from '../services/aviso-servidor.service';
import { CLAVES, StorageService } from '../services/storage.service';
import { proveedoresHttp } from '../testing/ayudas';
import { MENSAJE_RED, MENSAJE_TIMEOUT, errorInterceptor } from './error.interceptor';
import { timeoutInterceptor } from './timeout.interceptor';
import { timeoutInterceptor } from './timeout.interceptor';

const URL = environment.apiUrl;

describe('interceptores HTTP', () => {
  let api: ApiClient;
  let http: HttpTestingController;
  let storage: StorageService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    api = TestBed.inject(ApiClient);
    http = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(StorageService);
  });

  afterEach(() => {
    http.verify();
    jest.useRealTimers();
  });

  async function errorDe(promesa: Promise<unknown>): Promise<ApiError> {
    try {
      await promesa;
    } catch (e) {
      return e as ApiError;
    }
    throw new Error('Se esperaba un error');
  }

  describe('auth', () => {
    it('agrega el Bearer solo cuando hay token', () => {
      storage.escribirSesion(CLAVES.sesionToken, 'token-abc');
      api.get('/x').subscribe();
      const conToken = http.expectOne(`${URL}/x`);
      expect(conToken.request.headers.get('Authorization')).toBe('Bearer token-abc');
      conToken.flush({});

      storage.borrarSesion();
      api.get('/y').subscribe();
      const sinToken = http.expectOne(`${URL}/y`);
      expect(sinToken.request.headers.has('Authorization')).toBe(false);
      sinToken.flush({});
    });

    it('si la ruta exige sesión y no hay token, falla con 401 sin llamar al servidor', async () => {
      const error = await errorDe(firstValueFrom(api.get('/admin/resumen', { requiereSesion: true })));
      expect(error.status).toBe(401);
      expect(error.mensaje).toBe('Debes iniciar sesión para continuar.');
      http.expectNone(`${URL}/admin/resumen`);
    });
  });

  describe('error', () => {
    const casos: [number, string][] = [
      [401, 'Tu sesión no es válida o ha expirado.'],
      [403, 'Tu cuenta no tiene permiso para realizar esta acción.'],
      [404, 'No se encontró el recurso solicitado.'],
      [429, 'Espera unos minutos y vuelve a probar.'],
      [500, 'Ocurrió un error en el servidor. Inténtalo más tarde.'],
      [503, 'Ocurrió un error en el servidor. Inténtalo más tarde.'],
    ];

    it.each(casos)('el estado %i usa el mismo mensaje que la referencia', async (status, mensaje) => {
      const promesa = errorDe(firstValueFrom(api.get('/x')));
      http.expectOne(`${URL}/x`).flush({}, { status, statusText: 'x' });
      const error = await promesa;
      expect(error).toBeInstanceOf(ApiError);
      expect(error.mensaje).toBe(mensaje);
      expect(error.status).toBe(status);
    });

    it('conserva el mensaje, los detalles y el correlationId del servidor', async () => {
      const promesa = errorDe(firstValueFrom(api.post('/x', {})));
      http.expectOne(`${URL}/x`).flush({ mensaje: 'Cédula repetida', detalles: [{ campo: 'cedula' }], correlationId: 'abc-1' }, { status: 409, statusText: 'x' });
      const error = await promesa;
      expect(error.mensaje).toBe('Cédula repetida');
      expect(error.detalles).toEqual([{ campo: 'cedula' }]);
      expect(error.correlationId).toBe('abc-1');
    });

    it('un error de red usa el mensaje de red', async () => {
      const promesa = errorDe(firstValueFrom(api.get('/x')));
      http.expectOne(`${URL}/x`).error(new ProgressEvent('error'));
      expect((await promesa).mensaje).toBe(MENSAJE_RED);
    });

    it('un 401 con sesión iniciada borra la sesión y redirige al login de su área con ?volver=', async () => {
      storage.escribirSesion(CLAVES.sesionToken, 'token-abc');
      storage.escribirSesion(CLAVES.sesionUsuario, { nombre: 'Ana' });
      const router = TestBed.inject(Router);
      jest.spyOn(router, 'url', 'get').mockReturnValue('/admin/caja');
      const navegar = jest.spyOn(router, 'navigate').mockResolvedValue(true);

      const promesa = errorDe(firstValueFrom(api.get('/x', { requiereSesion: true })));
      http.expectOne(`${URL}/x`).flush({}, { status: 401, statusText: 'x' });
      await promesa;

      expect(storage.leerSesion(CLAVES.sesionToken, null)).toBeNull();
      expect(storage.leerSesion(CLAVES.sesionUsuario, null)).toBeNull();
      expect(storage.leerSesion(CLAVES.avisoSesion, '')).toContain('Tu sesión expiró');
      expect(navegar).toHaveBeenCalledWith(['/admin/login'], { queryParams: { volver: '/admin/caja' } });
    });

    it('un 401 de un cliente va a /cliente/login', async () => {
      storage.escribirSesion(CLAVES.sesionToken, 'token-abc');
      const router = TestBed.inject(Router);
      jest.spyOn(router, 'url', 'get').mockReturnValue('/cliente/mis-pedidos');
      const navegar = jest.spyOn(router, 'navigate').mockResolvedValue(true);
      const promesa = errorDe(firstValueFrom(api.get('/x')));
      http.expectOne(`${URL}/x`).flush({}, { status: 401, statusText: 'x' });
      await promesa;
      expect(navegar).toHaveBeenCalledWith(['/cliente/login'], { queryParams: { volver: '/cliente/mis-pedidos' } });
    });
  });

  describe('timeout', () => {
    const peticion = new HttpRequest('GET', `${URL}/a`);
    const ejecutar = (): Observable<HttpEvent<unknown>> => TestBed.runInInjectionContext(() => timeoutInterceptor(peticion, () => NEVER));

    it('la primera petición de la sesión espera 60 s y las siguientes 10 s', () => {
      jest.useFakeTimers();
      let primero: unknown = null;
      ejecutar().subscribe({ error: (e: unknown) => (primero = e) });
      jest.advanceTimersByTime(59999);
      expect(primero).toBeNull();
      jest.advanceTimersByTime(2);
      expect(primero).toBeInstanceOf(TimeoutError);

      // Con el servidor ya despierto el límite baja a 10 s.
      storage.escribirSesion(CLAVES.servidorListo, true);
      let segundo: unknown = null;
      ejecutar().subscribe({ error: (e: unknown) => (segundo = e) });
      jest.advanceTimersByTime(9999);
      expect(segundo).toBeNull();
      jest.advanceTimersByTime(2);
      expect(segundo).toBeInstanceOf(TimeoutError);
    });

    it('un timeout llega al usuario con el mensaje de la referencia', async () => {
      const error = await errorDe(
        firstValueFrom(TestBed.runInInjectionContext(() => errorInterceptor(peticion, () => throwError(() => new TimeoutError())))),
      );
      expect(error.mensaje).toBe(MENSAJE_TIMEOUT);
      expect(error.status).toBe(0);
    });

    it('avisa a los 2,5 s que el servidor despierta y marca pf_servidor_listo al responder', () => {
      jest.useFakeTimers();
      const aviso = TestBed.inject(AvisoServidorService);
      const respuesta = new Subject<HttpEvent<unknown>>();
      TestBed.runInInjectionContext(() => timeoutInterceptor(peticion, () => respuesta)).subscribe();
      jest.advanceTimersByTime(2600);
      expect(aviso.visible()).toBe(true);
      respuesta.next(new HttpResponse({ status: 200 }));
      expect(aviso.visible()).toBe(false);
      expect(storage.leerSesion(CLAVES.servidorListo, false)).toBe(true);
    });
  });
});
