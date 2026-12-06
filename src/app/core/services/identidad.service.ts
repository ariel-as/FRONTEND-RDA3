import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CatalogoApi } from '../api/catalogo.api';
import { CLAVES, StorageService } from './storage.service';

export interface DatosGimnasio {
  nombre: string;
  direccion: string;
  correo: string;
  telefono: string;
}

const BASE: DatosGimnasio = {
  nombre: 'Planeta Fitness',
  direccion: 'Avenida San Rio de Janeiro y Panamá, Quito, Ecuador',
  correo: 'planetafitness@gmail.com',
  telefono: '',
};
const CLAVE_CACHE = 'pf_identidad';

/** Datos del gimnasio (nombre, dirección, correo, teléfono) que la referencia cargaba de /gimnasio. */
@Injectable({ providedIn: 'root' })
export class IdentidadService {
  private readonly api = inject(CatalogoApi);
  private readonly storage = inject(StorageService);

  readonly datos = signal<DatosGimnasio>({ ...BASE, ...this.storage.leerSesion<Partial<DatosGimnasio>>(CLAVE_CACHE, {}) });
  readonly ultimaActualizacion = signal<string | null>(this.storage.leerLocal<string | null>(CLAVES.ultimaActualizacion, null));

  async cargar(): Promise<void> {
    try {
      const g = (await firstValueFrom(this.api.gimnasio())) as Partial<DatosGimnasio>;
      const nuevos: DatosGimnasio = {
        nombre: g.nombre || BASE.nombre,
        direccion: g.direccion || BASE.direccion,
        correo: g.correo || BASE.correo,
        telefono: g.telefono || BASE.telefono,
      };
      this.datos.set(nuevos);
      this.storage.escribirSesion(CLAVE_CACHE, nuevos);
    } catch (error) {
      // Sin datos del servidor se conservan los de respaldo; el pie de página sigue siendo útil.
      console.warn('No se pudieron cargar los datos del gimnasio:', error);
    }
  }
}
