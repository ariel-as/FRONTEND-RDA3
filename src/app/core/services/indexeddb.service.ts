import { Injectable } from '@angular/core';

// indexeddb.model.js: misma base y mismos almacenes para que la copia sin conexión sea compatible.
export const NOMBRE_DB = 'PlanetaFitnessDB';
export const VERSION_DB = 3;
export const ALMACENES = ['productos', 'planes', 'clases', 'entrenadores'] as const;
export type Almacen = (typeof ALMACENES)[number];

@Injectable({ providedIn: 'root' })
export class IndexedDbService {
  private conexion: Promise<IDBDatabase> | null = null;

  private abrir(): Promise<IDBDatabase> {
    if (this.conexion) return this.conexion;
    this.conexion = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB no está disponible.'));
        return;
      }
      const solicitud = indexedDB.open(NOMBRE_DB, VERSION_DB);
      solicitud.onupgradeneeded = () => {
        const db = solicitud.result;
        for (const nombre of ALMACENES) if (!db.objectStoreNames.contains(nombre)) db.createObjectStore(nombre, { keyPath: 'id' });
        for (const viejo of ['pedidos', 'citas']) if (db.objectStoreNames.contains(viejo)) db.deleteObjectStore(viejo);
      };
      solicitud.onsuccess = () => {
        const db = solicitud.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      solicitud.onerror = () => reject(solicitud.error);
      solicitud.onblocked = () => reject(new Error('IndexedDB está bloqueada por otra pestaña.'));
    }).catch((error) => {
      this.conexion = null;
      throw error;
    });
    return this.conexion;
  }

  private async ejecutar<T>(almacen: Almacen, modo: IDBTransactionMode, operacion: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    const db = await this.abrir();
    return new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(almacen, modo);
      let peticion: IDBRequest<T> | void;
      try {
        peticion = operacion(tx.objectStore(almacen));
      } catch (error) {
        reject(error);
        return;
      }
      tx.oncomplete = () => resolve(peticion ? peticion.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  /** Reemplaza el contenido del almacén (limpia y guarda). */
  async guardar(almacen: Almacen, registros: { id?: unknown }[]): Promise<void> {
    await this.ejecutar(almacen, 'readwrite', (s) => s.clear());
    await this.ejecutar(almacen, 'readwrite', (s) => {
      registros.forEach((r) => s.put(r));
    });
  }

  async leer<T>(almacen: Almacen): Promise<T[]> {
    return ((await this.ejecutar<T[]>(almacen, 'readonly', (s) => s.getAll())) ?? []) as T[];
  }
}
