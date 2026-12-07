import { Injectable } from '@angular/core';
import { Observable, catchError, shareReplay, throwError } from 'rxjs';

/** Catálogos que casi no cambian: se piden una vez por sesión del navegador y se invalidan al escribir en ellos. */
export const TABLAS_CATALOGO = new Set(['categoria', 'unidad_medida', 'nivel', 'membresia', 'metodo_pago', 'tipo_movimiento', 'rol']);

/** Otras listas (opciones de referencias): solo se evitan las peticiones repetidas al entrar a una pantalla. */
export const TTL_CORTO = 30_000;

interface Entrada {
  flujo: Observable<unknown>;
  vence: number;
}

/**
 * Caché en memoria con `shareReplay`: dos componentes que piden lo mismo a la vez comparten una sola petición
 * y las siguientes salen de memoria. Un error no se guarda (se reintenta la próxima vez).
 * Las claves empiezan con el nombre de la tabla (`categoria:opciones`) para invalidarlas juntas.
 */
@Injectable({ providedIn: 'root' })
export class CacheCatalogos {
  private readonly mapa = new Map<string, Entrada>();

  obtener<T>(clave: string, fuente: () => Observable<T>, ttl = Infinity): Observable<T> {
    const actual = this.mapa.get(clave);
    if (actual && actual.vence > Date.now()) return actual.flujo as Observable<T>;
    const flujo = fuente().pipe(
      catchError((error: unknown) => {
        this.mapa.delete(clave);
        return throwError(() => error);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.mapa.set(clave, { flujo, vence: Date.now() + ttl });
    return flujo;
  }

  /** Borra todo lo guardado de una tabla (al crear, editar o eliminar en Tablas o en su pantalla). */
  invalidar(tabla: string): void {
    // Una tabla de relación (`membresia_servicio`) cambia también lo que se muestra de su catálogo base.
    const base = tabla.split('_')[0];
    if (base !== tabla && TABLAS_CATALOGO.has(base)) this.invalidar(base);
    for (const clave of [...this.mapa.keys()]) if (clave === tabla || clave.startsWith(`${tabla}:`)) this.mapa.delete(clave);
  }

  limpiar(): void {
    this.mapa.clear();
  }
}
