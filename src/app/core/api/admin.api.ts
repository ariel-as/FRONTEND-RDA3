import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Cuerpo, Params } from '../models/api.models';
import { CacheCatalogos, TABLAS_CATALOGO, TTL_CORTO } from '../services/cache-catalogos.service';
import { ApiClient, consulta, e } from './api-client';

const S = { requiereSesion: true };

/** admin.model.js (adminModel). */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly api = inject(ApiClient);
  private readonly cache = inject(CacheCatalogos);
  private readonly invalidar = (tabla: string) => tap({ next: () => this.cache.invalidar(tabla) });

  resumen = (): Observable<unknown> => this.api.get('/admin/resumen', S);
  productos = (params?: Params): Observable<unknown> => this.api.get(`/admin/productos${consulta(params)}`, S);
  producto = (id: string | number): Observable<unknown> => this.api.get(`/admin/productos/${e(String(id))}`, S);
  crearProducto = (body: Cuerpo): Observable<unknown> => this.api.post('/productos', body, S);
  editarProducto = (id: string | number, body: Cuerpo): Observable<unknown> => this.api.put(`/productos/${e(String(id))}`, body, S);
  desactivarProducto = (id: string | number): Observable<unknown> => this.api.delete(`/productos/${e(String(id))}`, S);
  categorias = (): Observable<unknown> => this.cache.obtener('categoria:publica', () => this.api.get('/categorias'));
  pedidos = (params?: Params): Observable<unknown> => this.api.get(`/pedidos${consulta(params)}`, S);
  cambiarEstadoPedido = (id: string | number, body: Cuerpo): Observable<unknown> => this.api.patch(`/pedidos/${e(String(id))}/estado`, body, S);
  crearUsuario = (body: Cuerpo): Observable<unknown> => this.api.post('/admin/usuarios', body, S);
  estadoUsuario = (id: string | number, body: Cuerpo): Observable<unknown> => this.api.patch(`/admin/usuarios/${e(String(id))}/estado`, body, S);
  tablas = (): Observable<unknown> => this.cache.obtener('__tablas', () => this.api.get('/admin/tablas', S));
  /** La meta es el esquema de la tabla: no cambia durante la sesión. */
  tablaMeta = (tabla: string): Observable<unknown> => this.cache.obtener(`__meta:${tabla}`, () => this.api.get(`/admin/tablas/${e(tabla)}/meta`, S));
  tablaOpciones = (tabla: string): Observable<unknown> =>
    this.cache.obtener(`${tabla}:opciones`, () => this.api.get(`/admin/tablas/${e(tabla)}/opciones`, S), TABLAS_CATALOGO.has(tabla) ? Infinity : TTL_CORTO);
  tablaFilas = (tabla: string, params?: Params): Observable<unknown> => this.api.get(`/admin/tablas/${e(tabla)}${consulta(params)}`, S);
  tablaFila = (tabla: string, id: string | number): Observable<unknown> => this.api.get(`/admin/tablas/${e(tabla)}/${e(String(id))}`, S);
  tablaCrear = (tabla: string, body: Cuerpo): Observable<unknown> => this.api.post(`/admin/tablas/${e(tabla)}`, body, S).pipe(this.invalidar(tabla));
  tablaEditar = (tabla: string, id: string | number, body: Cuerpo): Observable<unknown> => this.api.put(`/admin/tablas/${e(tabla)}/${e(String(id))}`, body, S).pipe(this.invalidar(tabla));
  tablaEliminar = (tabla: string, id: string | number): Observable<unknown> => this.api.delete(`/admin/tablas/${e(tabla)}/${e(String(id))}`, S).pipe(this.invalidar(tabla));
  pedido = (id: string | number): Observable<unknown> => this.api.get(`/pedidos/${e(String(id))}`, S);
}
