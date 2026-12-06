import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Cuerpo, Params } from '../models/api.models';
import { ApiClient, consulta, e } from './api-client';

const S = { requiereSesion: true };

/** admin.model.js (adminModel). */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly api = inject(ApiClient);

  resumen = (): Observable<unknown> => this.api.get('/admin/resumen', S);
  productos = (params?: Params): Observable<unknown> => this.api.get(`/admin/productos${consulta(params)}`, S);
  producto = (id: string | number): Observable<unknown> => this.api.get(`/admin/productos/${e(String(id))}`, S);
  crearProducto = (body: Cuerpo): Observable<unknown> => this.api.post('/productos', body, S);
  editarProducto = (id: string | number, body: Cuerpo): Observable<unknown> => this.api.put(`/productos/${e(String(id))}`, body, S);
  desactivarProducto = (id: string | number): Observable<unknown> => this.api.delete(`/productos/${e(String(id))}`, S);
  categorias = (): Observable<unknown> => this.api.get('/categorias');
  pedidos = (params?: Params): Observable<unknown> => this.api.get(`/pedidos${consulta(params)}`, S);
  cambiarEstadoPedido = (id: string | number, body: Cuerpo): Observable<unknown> => this.api.patch(`/pedidos/${e(String(id))}/estado`, body, S);
  crearUsuario = (body: Cuerpo): Observable<unknown> => this.api.post('/admin/usuarios', body, S);
  estadoUsuario = (id: string | number, body: Cuerpo): Observable<unknown> => this.api.patch(`/admin/usuarios/${e(String(id))}/estado`, body, S);
  tablas = (): Observable<unknown> => this.api.get('/admin/tablas', S);
  tablaMeta = (tabla: string): Observable<unknown> => this.api.get(`/admin/tablas/${e(tabla)}/meta`, S);
  tablaOpciones = (tabla: string): Observable<unknown> => this.api.get(`/admin/tablas/${e(tabla)}/opciones`, S);
  tablaFilas = (tabla: string, params?: Params): Observable<unknown> => this.api.get(`/admin/tablas/${e(tabla)}${consulta(params)}`, S);
  tablaFila = (tabla: string, id: string | number): Observable<unknown> => this.api.get(`/admin/tablas/${e(tabla)}/${e(String(id))}`, S);
  tablaCrear = (tabla: string, body: Cuerpo): Observable<unknown> => this.api.post(`/admin/tablas/${e(tabla)}`, body, S);
  tablaEditar = (tabla: string, id: string | number, body: Cuerpo): Observable<unknown> => this.api.put(`/admin/tablas/${e(tabla)}/${e(String(id))}`, body, S);
  tablaEliminar = (tabla: string, id: string | number): Observable<unknown> => this.api.delete(`/admin/tablas/${e(tabla)}/${e(String(id))}`, S);
  pedido = (id: string | number): Observable<unknown> => this.api.get(`/pedidos/${e(String(id))}`, S);
}
