import { Injectable, inject, signal } from '@angular/core';
import { CatalogoService } from './catalogo.service';
import { CLAVES, StorageService } from './storage.service';

export interface DatosGimnasio {
  nombre: string;
  direccion: string;
  correo: string;
  telefono: string;
  horarios: Horario[];
}

export interface Horario {
  dia?: string;
  abierto?: string;
  horaApertura?: string;
  horaCierre?: string;
}

const BASE: DatosGimnasio = {
  nombre: 'Planeta Fitness',
  direccion: 'Avenida San Rio de Janeiro y Panamá, Quito, Ecuador',
  correo: 'planetafitness@gmail.com',
  telefono: '',
  horarios: [],
};
const CLAVE_CACHE = 'pf_identidad';

/** Datos del gimnasio (nombre, dirección, correo, teléfono) que la referencia cargaba de /gimnasio. */
@Injectable({ providedIn: 'root' })
export class IdentidadService {
  private readonly catalogo = inject(CatalogoService);
  private readonly storage = inject(StorageService);

  readonly datos = signal<DatosGimnasio>({ ...BASE, ...this.storage.leerSesion<Partial<DatosGimnasio>>(CLAVE_CACHE, {}) });
  readonly ultimaActualizacion = signal<string | null>(this.storage.leerLocal<string | null>(CLAVES.ultimaActualizacion, null));

  /** Vuelve a leer la fecha del último catálogo cargado (la escribe CatalogoService). */
  refrescarActualizacion(): void {
    this.ultimaActualizacion.set(this.storage.leerLocal<string | null>(CLAVES.ultimaActualizacion, null));
  }

  /** Tras guardar los datos del gimnasio: olvida la copia y vuelve a leerlos (el pie se actualiza solo). */
  refrescar(): Promise<void> {
    this.catalogo.olvidarGimnasio();
    this.storage.borrarSesionClave(CLAVE_CACHE);
    return this.cargar();
  }

  async cargar(): Promise<void> {
    try {
      const g = (await this.catalogo.gimnasio()) as Partial<DatosGimnasio> & { error?: boolean };
      if (g.error) return;
      const nuevos: DatosGimnasio = {
        nombre: g.nombre || BASE.nombre,
        direccion: g.direccion || BASE.direccion,
        correo: g.correo || BASE.correo,
        telefono: g.telefono || BASE.telefono,
        horarios: Array.isArray(g.horarios) ? g.horarios : [],
      };
      this.datos.set(nuevos);
      this.storage.escribirSesion(CLAVE_CACHE, nuevos);
    } catch (error) {
      // Sin datos del servidor se conservan los de respaldo; el pie de página sigue siendo útil.
      console.warn('No se pudieron cargar los datos del gimnasio:', error);
    }
  }
}
