import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SesionService } from './sesion.service';
import { CLAVES, StorageService } from './storage.service';

export const CANTIDAD_MAXIMA = 20;
export const CANTIDAD_MAXIMA_PLAN = 1;

export interface LineaCarrito {
  id: string;
  nombre: string;
  precio: number;
  porcentajeIva?: number | string;
  imagen?: string;
  imagenUrl?: string | null;
  tipo: 'producto' | 'plan';
  membresiaId?: string;
  stock?: number;
  cantidad: number;
}

export interface ProductoCarrito {
  id: string | number;
  nombre?: string;
  precio?: number | string;
  porcentajeIva?: number | string;
  imagen?: string;
  imagenUrl?: string | null;
  tipo?: string;
  membresiaId?: string;
  stock?: number;
  disponible?: boolean;
}

export const esPlan = (linea: { tipo?: string } | null | undefined): boolean => linea?.tipo === 'plan';

/** Máximo permitido de una línea: 20 por producto, 1 por plan, y nunca más que el stock vendible. */
export function maximoDe(linea: { tipo?: string; stock?: number } | null | undefined): number {
  const base = esPlan(linea) ? CANTIDAD_MAXIMA_PLAN : CANTIDAD_MAXIMA;
  const stock = Number.isFinite(Number(linea?.stock)) && linea?.stock != null ? Number(linea.stock) : base;
  return Math.max(0, Math.min(base, stock));
}

/** carrito.model.js: mismas reglas y la misma clave `carrito` en localStorage. */
@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly storage = inject(StorageService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  private readonly _lineas = signal<LineaCarrito[]>(this.leer());
  readonly lineas = this._lineas.asReadonly();
  /** Panel lateral abierto o cerrado. */
  readonly panelAbierto = signal(false);

  readonly cantidad = computed(() => this._lineas().reduce((total, l) => total + Number(l.cantidad || 0), 0));
  readonly subtotal = computed(() => this._lineas().reduce((total, l) => total + Number(l.precio) * Number(l.cantidad), 0));
  /** Los precios ya incluyen IVA: el total es igual al subtotal (como en la referencia). */
  readonly total = computed(() => this.subtotal());
  readonly iva = computed(() =>
    this._lineas().reduce((t, l) => {
      const pct = Number(l.porcentajeIva ?? 0);
      const bruto = Number(l.precio) * Number(l.cantidad);
      return t + (pct > 0 ? bruto - bruto / (1 + pct / 100) : 0);
    }, 0),
  );

  private leer(): LineaCarrito[] {
    const guardado = this.storage.leerLocal<LineaCarrito[]>(CLAVES.carrito, []);
    return Array.isArray(guardado) ? guardado : [];
  }

  private guardar(lineas: LineaCarrito[]): LineaCarrito[] {
    this.storage.escribirLocal(CLAVES.carrito, lineas);
    this._lineas.set(lineas);
    return lineas;
  }

  recargar(): void {
    this._lineas.set(this.leer());
  }

  obtener(): LineaCarrito[] {
    return this._lineas();
  }

  agregar(producto: ProductoCarrito, cantidad = 1): LineaCarrito[] {
    const carrito = this.leer();
    const id = String(producto.id);
    const existente = carrito.find((l) => l.id === id);
    const esDePlan = producto.tipo === 'plan';
    const base: LineaCarrito = {
      id,
      nombre: producto.nombre ?? '',
      precio: Number(producto.precio),
      porcentajeIva: producto.porcentajeIva,
      imagen: producto.imagen || '',
      imagenUrl: producto.imagenUrl || null,
      tipo: esDePlan ? 'plan' : 'producto',
      membresiaId: producto.membresiaId || (esDePlan ? id : undefined),
      stock: producto.stock,
      cantidad: 0,
    };
    if (producto.disponible === false || maximoDe(base) <= 0) return this.guardar(carrito);
    if (existente) {
      if (base.stock != null) existente.stock = base.stock;
      if (base.membresiaId) existente.membresiaId = base.membresiaId;
      const limite = maximoDe(existente);
      if (limite <= 0) return this.guardar(carrito.filter((l) => l.id !== id));
      existente.cantidad = Math.min(limite, existente.cantidad + cantidad);
    } else {
      carrito.push({ ...base, cantidad: Math.min(maximoDe(base), Math.max(1, cantidad)) });
    }
    return this.guardar(carrito);
  }

  eliminar(id: string | number): LineaCarrito[] {
    return this.guardar(this.leer().filter((l) => l.id !== String(id)));
  }

  cambiar(id: string | number, cantidad: number): LineaCarrito[] {
    const carrito = this.leer();
    const item = carrito.find((l) => l.id === String(id));
    if (!item) return carrito;
    const nueva = Math.min(maximoDe(item), Math.max(0, Number(cantidad) || 0));
    if (nueva === 0) return this.eliminar(id);
    item.cantidad = nueva;
    return this.guardar(carrito);
  }

  /** Fija el stock conocido de una línea (tras un conflicto 409). */
  fijarStock(id: string | number, stock: number): void {
    this.guardar(this.leer().map((l) => (l.id === String(id) ? { ...l, stock } : l)));
  }

  vaciar(): LineaCarrito[] {
    return this.guardar([]);
  }

  abrirPanel(): void {
    this.panelAbierto.set(true);
  }
  cerrarPanel(): void {
    this.panelAbierto.set(false);
  }

  /**
   * "Ir a pagar": con sesión va al checkout; sin sesión guarda la pendencia `checkout`,
   * va al login y allí vuelve (finalizarCompra de carrito.controller.js).
   */
  async irAPagar(): Promise<'vacio' | 'checkout' | 'login'> {
    if (this.cantidad() === 0) return 'vacio';
    this.cerrarPanel();
    if (this.sesion.haySesion()) {
      await this.router.navigate(['/checkout']);
      return 'checkout';
    }
    this.sesion.guardarPendencia('checkout', {});
    await this.router.navigate(['/cliente/login'], { queryParams: { volver: '/checkout' } });
    return 'login';
  }
}
