import { Injectable, computed, inject, signal } from '@angular/core';
import { CLAVES, StorageService } from './storage.service';

interface LineaCarrito {
  cantidad?: number;
}

/**
 * Carrito mínimo del bloque A: solo lleva el contador del encabezado.
 * La lógica completa (agregar, límites, totales) se pasa en el bloque B desde carrito.model.js.
 */
@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly storage = inject(StorageService);
  private readonly lineas = signal<LineaCarrito[]>(this.leer());

  readonly cantidad = computed(() => this.lineas().reduce((total, l) => total + Number(l.cantidad || 0), 0));

  private leer(): LineaCarrito[] {
    const guardado = this.storage.leerLocal<LineaCarrito[]>(CLAVES.carrito, []);
    return Array.isArray(guardado) ? guardado : [];
  }

  recargar(): void {
    this.lineas.set(this.leer());
  }
}
