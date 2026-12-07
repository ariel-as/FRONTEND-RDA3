import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CatalogoApi, debeUsarRespaldo } from '../api/catalogo.api';
import { mensajeDe } from '../models/api.models';
import { Registro } from '../models/dominio.models';
import {
  descripcionServicio, imagenClase, imagenPlan, imagenProducto, imagenServicio, presentacionEntrenador,
  productoDestacado, rutaImagen,
} from '../models/presentacion';
import { Almacen, IndexedDbService } from './indexeddb.service';
import { StorageService } from './storage.service';

export interface ResultadoCatalogo<T> {
  datos: T[];
  origen: 'api' | 'indexeddb' | 'error';
  mensaje: string;
}

/** catalogo.model.js: carga el catálogo, lo presenta y lo copia en IndexedDB para usarlo sin conexión. */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly api = inject(CatalogoApi);
  private readonly db = inject(IndexedDbService);
  private readonly storage = inject(StorageService);

  private async cargar(nombre: Almacen, origen: () => Promise<Registro[]>, transformar: (r: Registro) => Registro): Promise<ResultadoCatalogo<Registro>> {
    try {
      const datos = (await origen()).map(transformar);
      try {
        await this.db.guardar(nombre, datos);
      } catch (error) {
        console.warn(`No se pudo guardar la copia de ${nombre}:`, error);
      }
      this.storage.registrarActualizacion();
      return { datos, origen: 'api', mensaje: `Datos de ${nombre} cargados desde la API.` };
    } catch (error) {
      if (debeUsarRespaldo(error)) {
        try {
          const guardados = await this.db.leer<Registro>(nombre);
          if (guardados.length) return { datos: guardados, origen: 'indexeddb', mensaje: `Sin conexión: se muestra la copia guardada de ${nombre}.` };
        } catch (e) {
          console.warn(`No se pudo leer la copia de ${nombre}:`, e);
        }
      }
      return { datos: [], origen: 'error', mensaje: mensajeDe(error, `No se pudieron cargar ${nombre}.`) };
    }
  }

  productos(): Promise<ResultadoCatalogo<Registro>> {
    return this.cargar('productos', () => firstValueFrom(this.api.productos()), (p) => ({
      ...p,
      id: String(p.id),
      precioSinIva: Number(p['precio']),
      precio: Number(p['precioConIva'] ?? p['precio']),
      porcentajeIva: Number(p['porcentajeIva'] ?? 0),
      imagen: rutaImagen(imagenProducto(p.id)),
      imagenUrl: (p['imagenUrl'] as string) || null,
      destacado: productoDestacado.has(String(p.id)),
      // stockVendible excluye las unidades caducadas pendientes de baja.
      disponible: p['disponible'] !== false && Number(p['stockVendible'] ?? p['stock'] ?? 0) > 0,
      stock: Number(p['stockVendible'] ?? p['stock'] ?? 0),
    }));
  }

  planes(): Promise<ResultadoCatalogo<Registro>> {
    return this.cargar('planes', () => firstValueFrom(this.api.planes()), (m) => ({
      ...m,
      id: String(m.id),
      membresiaId: String(m.id),
      precioSinIva: Number(m['precio']),
      precio: Number(m['precioConIva'] ?? m['precio']),
      porcentajeIva: Number(m['porcentajeIva'] ?? 0),
      personas: m['personas'] ?? m['numPersonas'] ?? 1,
      incluyeRutina: m['incluyeRutina'] === true || m['incluyeRutina'] === 'S',
      beneficios: (m['beneficios'] as string[]) || [],
      imagen: rutaImagen(imagenPlan(m.id)),
      tipo: 'plan',
    }));
  }

  clases(): Promise<ResultadoCatalogo<Registro>> {
    return this.cargar('clases', () => firstValueFrom(this.api.clases()), (c) => ({
      ...c,
      id: String(c.id),
      entrenadorId: (c['entrenador'] as Registro | undefined)?.id ?? c['empleadoId'] ?? c['entrenadorId'] ?? '',
      imagen: rutaImagen(imagenClase(c.id)),
    }));
  }

  entrenadores(): Promise<ResultadoCatalogo<Registro>> {
    return this.cargar('entrenadores', () => firstValueFrom(this.api.entrenadores()), (e) => {
      const pres = presentacionEntrenador(e.id, String(e['especialidad'] ?? ''));
      return {
        ...e,
        id: String(e.id),
        nombre: (e['nombre'] as string) || `${e['nombres'] ?? ''} ${e['apellidos'] ?? ''}`.trim(),
        imagen: pres.imagen ? rutaImagen(pres.imagen) : null,
        descripcion: pres.descripcion || (e['descripcion'] as string) || '',
        claseIds: e['claseIds'] || [],
      };
    });
  }

  /** Datos del gimnasio con sus servicios ya presentados; si falla devuelve `error: true`. */
  gimnasio(): Promise<Registro> {
    // Una sola llamada a /gimnasio por carga de la página (la reutilizan el pie y el inicio); si falla, se reintenta.
    this.gimnasioPendiente ??= this.pedirGimnasio().then((g) => {
      if (g['error']) this.gimnasioPendiente = null;
      return g;
    });
    return this.gimnasioPendiente;
  }

  private gimnasioPendiente: Promise<Registro> | null = null;

  /** olvidarDatosGimnasio: tras guardar en el panel, la próxima lectura vuelve a pedir /gimnasio. */
  olvidarGimnasio(): void {
    this.gimnasioPendiente = null;
  }

  private async pedirGimnasio(): Promise<Registro> {
    try {
      const data = await firstValueFrom(this.api.gimnasio());
      const servicios = ((data['servicios'] as Registro[]) || []).map((s) => ({
        ...s,
        descripcion: descripcionServicio(s),
        imagen: rutaImagen(imagenServicio(s.id ?? s['codigo'])),
      }));
      return { ...data, servicios };
    } catch (error) {
      return { error: true, mensaje: mensajeDe(error), servicios: [], horarios: [] };
    }
  }

  niveles = (): Promise<Registro[]> => firstValueFrom(this.api.niveles());
  aliados = (): Promise<Registro[]> => firstValueFrom(this.api.aliados());
}
