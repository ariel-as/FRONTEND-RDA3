import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient, e } from './api-client';
import { CuerpoPedido } from '../models/dominio.models';

const S = { requiereSesion: true };

/** pedido.model.js: llamadas a la API del cliente web (la orquestación del carrito va en el bloque B). */
@Injectable({ providedIn: 'root' })
export class PedidoApi {
  private readonly api = inject(ApiClient);

  crearPedido = (body: CuerpoPedido): Observable<unknown> => this.api.post('/pedidos', body, S);
  inscribirse = (membresiaId: string): Observable<unknown> => this.api.post('/inscripciones', { membresiaId }, S);
  misPedidos = (page = 1, limit = 10): Observable<unknown> => this.api.get(`/pedidos/mis-pedidos?page=${page}&limit=${limit}`, S);
  misInscripciones = (): Observable<unknown> => this.api.get('/inscripciones/mis-inscripciones', S);
  cancelarPedido = (id: string | number): Observable<unknown> => this.api.patch(`/pedidos/${e(String(id))}/cancelar`, {}, S);
}
