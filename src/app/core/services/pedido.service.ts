import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PedidoApi } from '../api/pedido.api';
import { ApiError, esApiError } from '../models/api.models';
import { Registro } from '../models/dominio.models';
import { CarritoService, LineaCarrito, esPlan } from './carrito.service';

export interface AjusteConflicto {
  productoId: string;
  nombre: string;
  disponible: number;
}

export interface ErrorCompra {
  tipo: 'pedido' | 'inscripcion';
  mensaje: string;
  plan?: string;
  ajustes?: AjusteConflicto[];
}

export interface ResultadoCompra {
  pedido: Registro | null;
  inscripciones: Registro[];
  errores: ErrorCompra[];
  confirmadas: string[];
}

export interface PagoCompra {
  metodoPago?: string;
  refTransferencia?: string;
}

interface Pagina {
  data?: Registro[];
  pedidos?: Registro[];
  pagination?: { total?: number; totalPages?: number };
}

/** pedido.model.js: confirmar la compra del carrito, número de pedido del cliente y consultas. */
@Injectable({ providedIn: 'root' })
export class PedidoService {
  private readonly api = inject(PedidoApi);
  private readonly carrito = inject(CarritoService);

  /** Ajusta el carrito cuando el servidor responde 409 con el stock real de cada producto. */
  ajustarPorConflicto(detalles: unknown): AjusteConflicto[] {
    const d = detalles as { detalles?: unknown } | null;
    const lista = Array.isArray(detalles) ? detalles : Array.isArray(d?.detalles) ? (d?.detalles as unknown[]) : [];
    const ajustes: AjusteConflicto[] = [];
    (lista as Registro[]).forEach((detalle) => {
      const id = detalle?.['productoId'] ?? detalle?.id;
      if (id === undefined || id === null) return;
      const productoId = String(id);
      const item = this.carrito.obtener().find((l) => l.id === productoId);
      if (!item) return;
      const crudo = detalle['disponible'] ?? detalle['cantidadDisponible'] ?? detalle['stock'] ?? 0;
      const disponible =
        typeof crudo === 'boolean'
          ? crudo ? Math.max(0, Number(detalle['cantidadDisponible'] ?? item.cantidad ?? 0)) : 0
          : Math.max(0, Number(crudo) || 0);
      if (disponible <= 0) this.carrito.eliminar(productoId);
      else this.carrito.cambiar(productoId, Math.min(item.cantidad, disponible));
      ajustes.push({ productoId, nombre: String(detalle['nombre'] || item.nombre), disponible });
    });
    ajustes.forEach((a) => this.carrito.fijarStock(a.productoId, a.disponible));
    return ajustes;
  }

  async confirmarCompra(items: LineaCarrito[], pago: PagoCompra = {}): Promise<ResultadoCompra> {
    const productos = items.filter((i) => !esPlan(i));
    const planes = items.filter((i) => esPlan(i));
    const resultado: ResultadoCompra = { pedido: null, inscripciones: [], errores: [], confirmadas: [] };

    if (productos.length) {
      try {
        resultado.pedido = (await firstValueFrom(
          this.api.crearPedido({
            metodoPago: pago.metodoPago || 'EF',
            refTransferencia: pago.metodoPago === 'TR' ? pago.refTransferencia || undefined : undefined,
            items: productos.map((p) => ({ productoId: String(p.id), cantidad: Number(p.cantidad) })),
          }),
        )) as Registro;
        resultado.confirmadas.push(...productos.map((p) => p.id));
      } catch (error) {
        if (esApiError(error) && error.status === 401) throw error;
        const ajustes = esApiError(error) && error.status === 409 ? this.ajustarPorConflicto(error.detalles) : [];
        resultado.errores.push({ tipo: 'pedido', mensaje: mensajeDe(error), ajustes });
      }
    }

    for (const plan of planes) {
      try {
        resultado.inscripciones.push((await firstValueFrom(this.api.inscribirse(String(plan.membresiaId || plan.id)))) as Registro);
        resultado.confirmadas.push(plan.id);
      } catch (error) {
        if (esApiError(error) && error.status === 401) throw error;
        resultado.errores.push({ tipo: 'inscripcion', plan: plan.nombre, mensaje: mensajeDe(error) });
      }
    }
    return resultado;
  }

  misPedidos = (page = 1, limit = 10): Promise<unknown> => firstValueFrom(this.api.misPedidos(page, limit));
  misInscripciones = (): Promise<unknown> => firstValueFrom(this.api.misInscripciones());
  cancelarPedido = (id: string | number): Promise<unknown> => firstValueFrom(this.api.cancelarPedido(id));

  /** Número del pedido para el cliente: su posición entre sus pedidos (el primero es el 1). */
  async numeroPedidoCliente(id: unknown): Promise<number | null> {
    if (!id) return null;
    const limite = 100;
    let pagina = 1;
    let totalPaginas = 1;
    let vistos = 0;
    while (pagina <= totalPaginas && pagina <= 50) {
      const res = (await this.misPedidos(pagina, limite)) as Pagina | Registro[];
      const lista = Array.isArray(res) ? res : (res?.data ?? res?.pedidos ?? []);
      if (!Array.isArray(lista)) return null;
      const paginacion = Array.isArray(res) ? undefined : res?.pagination;
      const total = Number(paginacion?.total) || lista.length;
      const indice = lista.findIndex((p) => String(p.id) === String(id));
      if (indice !== -1) return total - vistos - indice;
      totalPaginas = Number(paginacion?.totalPages) || 1;
      vistos += lista.length;
      pagina += 1;
    }
    return null;
  }
}

function mensajeDe(error: unknown): string {
  return esApiError(error) ? (error as ApiError).mensaje : 'No se pudo registrar el pedido.';
}
