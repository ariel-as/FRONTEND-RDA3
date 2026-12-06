import { HttpClient, HttpContext, HttpContextToken, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Params } from '../models/api.models';

/** Marca las peticiones que exigen sesión (requiereSesion de la referencia). */
export const REQUIERE_SESION = new HttpContextToken<boolean>(() => false);

export interface OpcionesApi {
  requiereSesion?: boolean;
  headers?: Record<string, string>;
}

/** Arma `?a=1&b=2` omitiendo vacíos, igual que `q()` y `consulta()` de la referencia. */
export function consulta(params: Params = {}): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/** Cliente HTTP único: todo servicio de `core/api/` pasa por aquí (nunca `fetch`). */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  readonly baseUrl = environment.apiUrl;

  private opciones(o: OpcionesApi = {}) {
    return {
      context: new HttpContext().set(REQUIERE_SESION, o.requiereSesion === true),
      headers: new HttpHeaders({ Accept: 'application/json', ...(o.headers ?? {}) }),
    };
  }

  get<T = unknown>(path: string, o?: OpcionesApi): Observable<T> {
    return this.http.get<T>(`${this.baseUrl}${path}`, this.opciones(o));
  }
  /** GET que devuelve texto (CSV). */
  getTexto(path: string, o?: OpcionesApi): Observable<string> {
    return this.http.get(`${this.baseUrl}${path}`, { ...this.opciones(o), responseType: 'text' });
  }
  post<T = unknown>(path: string, body?: unknown, o?: OpcionesApi): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}${path}`, body, this.opciones(o));
  }
  put<T = unknown>(path: string, body?: unknown, o?: OpcionesApi): Observable<T> {
    return this.http.put<T>(`${this.baseUrl}${path}`, body, this.opciones(o));
  }
  patch<T = unknown>(path: string, body?: unknown, o?: OpcionesApi): Observable<T> {
    return this.http.patch<T>(`${this.baseUrl}${path}`, body, this.opciones(o));
  }
  delete<T = unknown>(path: string, o?: OpcionesApi): Observable<T> {
    return this.http.delete<T>(`${this.baseUrl}${path}`, this.opciones(o));
  }
}

export const e = encodeURIComponent;
