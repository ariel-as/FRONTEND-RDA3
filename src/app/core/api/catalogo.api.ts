import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { CacheCatalogos } from '../services/cache-catalogos.service';
import { ApiClient } from './api-client';
import { Cuerpo, esApiError } from '../models/api.models';
import { Registro } from '../models/dominio.models';

function aLista(data: unknown): Registro[] {
  if (Array.isArray(data)) return data as Registro[];
  const d = data as { data?: Registro[]; items?: Registro[] } | null;
  return d?.data ?? d?.items ?? [];
}

/**
 * catalogo.model.js: rutas públicas del catálogo. Devuelven la lista cruda;
 * la presentación (imágenes, precios con IVA, copia sin conexión) se arma en el bloque B.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoApi {
  private readonly api = inject(ApiClient);
  private readonly cache = inject(CacheCatalogos);

  productos(): Observable<Registro[]> {
    return this.api.get('/productos?limit=100').pipe(map(aLista));
  }
  planes(): Observable<Registro[]> {
    return this.cache.obtener('membresia:publica', () => this.api.get('/membresias')).pipe(map(aLista));
  }
  clases(): Observable<Registro[]> {
    return this.api.get('/clases').pipe(map(aLista));
  }
  entrenadores(): Observable<Registro[]> {
    return this.api.get('/entrenadores').pipe(map(aLista));
  }
  gimnasio(): Observable<Registro> {
    return this.api.get<Registro>('/gimnasio');
  }
  niveles(): Observable<Registro[]> {
    return this.cache.obtener('nivel:publica', () => this.api.get('/niveles')).pipe(map(aLista), catchError(() => of([] as Registro[])));
  }
  aliados(): Observable<Registro[]> {
    return this.api.get<Registro[]>('/aliados').pipe(catchError(() => of([] as Registro[])));
  }
  enviarContacto(payload: Cuerpo): Observable<unknown> {
    return this.api.post('/contacto', payload);
  }
}

/** Errores que activan la copia sin conexión (`debeUsarRespaldo`). */
export function debeUsarRespaldo(error: unknown): boolean {
  return esApiError(error) && (error.status === 0 || error.status >= 500);
}
