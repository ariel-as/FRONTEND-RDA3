import { Injectable, inject } from '@angular/core';
import { Observable, map, of, switchMap, tap } from 'rxjs';
import { Cuerpo, Params, lista } from '../models/api.models';
import { PagoCobro, Registro } from '../models/dominio.models';
import { CacheCatalogos } from '../services/cache-catalogos.service';
import { ApiClient, consulta, e } from './api-client';

type Id = string | number;
type Resp = Observable<unknown>;
const S = { requiereSesion: true };

/** Base de los servicios de fase2.model.js: todas las rutas piden sesión. */
class Fase2Base {
  protected readonly api = inject(ApiClient);
  protected get = (ruta: string, params?: Params): Resp => this.api.get(`${ruta}${consulta(params)}`, S);
  protected post = (ruta: string, body: unknown = {}): Resp => this.api.post(ruta, body, S);
  protected put = (ruta: string, body: unknown = {}): Resp => this.api.put(ruta, body, S);
  protected patch = (ruta: string, body: unknown = {}): Resp => this.api.patch(ruta, body, S);
  protected del = (ruta: string): Resp => this.api.delete(ruta, S);
}

@Injectable({ providedIn: 'root' })
export class UsuariosApi extends Fase2Base {
  listar = (p?: Params): Resp => this.get('/admin/usuarios', p);
  editar = (id: Id, body: Cuerpo): Resp => this.put(`/admin/usuarios/${e(String(id))}`, body);
  roles = (id: Id, roles: string[]): Resp => this.put(`/admin/usuarios/${e(String(id))}/roles`, { roles });
}

@Injectable({ providedIn: 'root' })
export class GimnasioAdminApi extends Fase2Base {
  leer = (): Resp => this.get('/admin/gimnasio');
  guardar = (body: Cuerpo): Resp => this.put('/admin/gimnasio', body);
  horario = (): Resp => this.get('/admin/gimnasio/horario');
  guardarHorario = (dias: unknown[]): Resp => this.put('/admin/gimnasio/horario', { dias });
}

@Injectable({ providedIn: 'root' })
export class CajaApi extends Fase2Base {
  abrir = (body: Cuerpo): Resp => this.post('/admin/caja/turnos', body);
  actual = (): Resp => this.get('/admin/caja/turnos/actual');
  movimiento = (body: Cuerpo): Resp => this.post('/admin/caja/movimientos', body);
  cuadrar = (id: Id, efectivoContado: number | string): Resp => this.patch(`/admin/caja/turnos/${e(String(id))}/cuadre`, { efectivoContado });
  turnos = (p?: Params): Resp => this.get('/admin/caja/turnos', p);
  cierre = (body: Cuerpo): Resp => this.post('/admin/caja/cierres', body);
  cierres = (p?: Params): Resp => this.get('/admin/caja/cierres', p);

  /**
   * Turno abierto hoy: primero se mira la lista del día y solo si hay uno abierto se pide el detalle
   * (sin 404 cuando no hay turno).
   */
  turnoAbierto(): Observable<unknown> {
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });
    return this.turnos({ desde: hoy, hasta: hoy, limit: 100 }).pipe(
      switchMap((r) => {
        const abiertos = lista<Registro>(r as never).filter(
          (c) => (c['efectivoContado'] === null || c['efectivoContado'] === undefined) && !c['cierreCajaId'],
        );
        if (!abiertos.length) return of(null);
        return this.actual().pipe(map((actual) => (actual as { data?: unknown } | null)?.data ?? actual));
      }),
    );
  }
}

@Injectable({ providedIn: 'root' })
export class ClientesApi extends Fase2Base {
  listar = (p?: Params): Resp => this.get('/admin/clientes', p);
  crear = (body: Cuerpo): Resp => this.post('/admin/clientes', body);
  editar = (cedula: string, body: Cuerpo): Resp => this.put(`/admin/clientes/${e(cedula)}`, body);
  historial = (cedula: string): Resp => this.get(`/admin/clientes/${e(cedula)}/historial`);
  acceso = (cedula: string): Resp => this.get(`/admin/clientes/${e(cedula)}/acceso`);
}

@Injectable({ providedIn: 'root' })
export class InscripcionesApi extends Fase2Base {
  listar = (p?: Params): Resp => this.get('/admin/inscripciones', p);
  crear = (body: Cuerpo): Resp => this.post('/admin/inscripciones', body);
  detalle = (id: Id): Resp => this.get(`/admin/inscripciones/${e(String(id))}`);
  cobrar = (id: Id, pagos: PagoCobro[]): Resp => this.post(`/admin/inscripciones/${e(String(id))}/cobrar`, { pagos });
  agregarIntegrante = (id: Id, clienteId: string): Resp => this.post(`/admin/inscripciones/${e(String(id))}/integrantes`, { clienteId });
  quitarIntegrante = (id: Id, cedula: string): Resp => this.del(`/admin/inscripciones/${e(String(id))}/integrantes/${e(cedula)}`);
  renovar = (id: Id, body: Cuerpo): Resp => this.post(`/admin/inscripciones/${e(String(id))}/renovar`, body);
  suspender = (id: Id, body: Cuerpo): Resp => this.post(`/admin/inscripciones/${e(String(id))}/suspensiones`, body);
  anularSuspension = (id: Id, motivo: string): Resp => this.patch(`/admin/suspensiones/${e(String(id))}/anular`, { motivo });
  anular = (id: Id, motivo: string): Resp => this.patch(`/admin/inscripciones/${e(String(id))}/anular`, { motivo });
}

@Injectable({ providedIn: 'root' })
export class EntradasApi extends Fase2Base {
  registrar = (body: Cuerpo): Resp => this.post('/admin/entradas', body);
  paseDiario = (body: Cuerpo): Resp => this.post('/admin/entradas/pase-diario', body);
  salida = (id: Id): Resp => this.patch(`/admin/entradas/${e(String(id))}/salida`);
  listar = (p?: Params): Resp => this.get('/admin/entradas', p);
  aforo = (): Resp => this.get('/admin/aforo');
}

@Injectable({ providedIn: 'root' })
export class VentasApi extends Fase2Base {
  crear = (body: Cuerpo): Resp => this.post('/admin/ventas', body);
  cotizar = (body: Cuerpo): Resp => this.post('/admin/ventas/cotizacion', body);
  listar = (p?: Params): Resp => this.get('/admin/ventas', p);
  detalle = (id: Id): Resp => this.get(`/admin/ventas/${e(String(id))}`);
  anular = (id: Id, motivo: string): Resp => this.patch(`/admin/ventas/${e(String(id))}/anular`, { motivo });
}

@Injectable({ providedIn: 'root' })
export class FacturasApi extends Fase2Base {
  generar = (body: Cuerpo): Resp => this.post('/admin/facturas', body);
  pendientes = (p?: Params): Resp => this.get('/admin/facturas/pendientes', p);
  listar = (p?: Params): Resp => this.get('/admin/facturas', p);
  detalle = (id: Id): Resp => this.get(`/admin/facturas/${e(String(id))}`);
  sri = (id: Id, body: Cuerpo): Resp => this.patch(`/admin/facturas/${e(String(id))}/sri`, body);
  porAnular = (p?: Params): Resp => this.get('/admin/facturas/por-anular', p);
  anular = (id: Id): Resp => this.patch(`/admin/facturas/${e(String(id))}/anular`);
}

@Injectable({ providedIn: 'root' })
export class NotasCreditoApi extends Fase2Base {
  listar = (p?: Params): Resp => this.get('/admin/notas-credito', p);
  detalle = (id: Id): Resp => this.get(`/admin/notas-credito/${e(String(id))}`);
  delCliente = (cedula: string, conSaldo?: boolean | string): Resp =>
    this.get(`/admin/clientes/${e(cedula)}/notas-credito`, conSaldo ? { conSaldo } : {});
  anular = (id: Id, motivo: string): Resp => this.patch(`/admin/notas-credito/${e(String(id))}/anular`, { motivo });
  devolverVenta = (id: Id, body: Cuerpo): Resp => this.post(`/admin/ventas/${e(String(id))}/devoluciones`, body);
  devolverCompra = (id: Id, body: Cuerpo): Resp => this.post(`/admin/compras/${e(String(id))}/devoluciones`, body);
}

@Injectable({ providedIn: 'root' })
export class InventarioApi extends Fase2Base {
  recibir = (body: Cuerpo): Resp => this.post('/admin/inventario/entradas', body);
  ajustar = (body: Cuerpo): Resp => this.post('/admin/inventario/ajustes', body);
  baja = (id: Id, observacion: string): Resp => this.post(`/admin/inventario/lotes/${e(String(id))}/baja`, { observacion });
  bloqueo = (id: Id, bloquear: boolean): Resp => this.patch(`/admin/inventario/lotes/${e(String(id))}/bloqueo`, { bloquear });
  lotes = (p?: Params): Resp => this.get('/admin/inventario/lotes', p);
  alertas = (): Resp => this.get('/admin/inventario/alertas');
  kardex = (productoId: Id, p?: Params): Resp => this.get(`/admin/inventario/kardex/${e(String(productoId))}`, p);
  proveedores = (id: Id): Resp => this.get(`/admin/productos/${e(String(id))}/proveedores`);
  guardarProveedores = (id: Id, proveedores: unknown[]): Resp => this.put(`/admin/productos/${e(String(id))}/proveedores`, { proveedores });
}

@Injectable({ providedIn: 'root' })
export class ComprasApi extends Fase2Base {
  private readonly cache = inject(CacheCatalogos);
  crear = (body: Cuerpo): Resp => this.post('/admin/compras', body);
  listar = (p?: Params): Resp => this.get('/admin/compras', p);
  detalle = (id: Id): Resp => this.get(`/admin/compras/${e(String(id))}`);
  autorizar = (id: Id): Resp => this.patch(`/admin/compras/${e(String(id))}/autorizar`);
  anular = (id: Id, motivo?: string): Resp => this.patch(`/admin/compras/${e(String(id))}/anular`, motivo ? { motivo } : {});
  recibir = (id: Id, body: Cuerpo): Resp => this.post(`/admin/compras/${e(String(id))}/recepciones`, body);
  catalogo = (proveedorId: Id): Resp => this.get(`/admin/proveedores/${e(String(proveedorId))}/productos`);
  guardarCatalogo = (proveedorId: Id, productoId: Id, body: Cuerpo): Resp =>
    this.put(`/admin/proveedores/${e(String(proveedorId))}/productos/${e(String(productoId))}`, body);
  quitarCatalogo = (proveedorId: Id, productoId: Id): Resp =>
    this.del(`/admin/proveedores/${e(String(proveedorId))}/productos/${e(String(productoId))}`);
  productoNuevo = (proveedorId: Id, body: Cuerpo): Resp => this.post(`/admin/proveedores/${e(String(proveedorId))}/productos/nuevo`, body);
  pagos = (id: Id): Resp => this.get(`/admin/compras/${e(String(id))}/pagos`);
  /** Body exacto `{ monto, metodoPago, referencia?, observacion? }`; invalida lo guardado de compras. */
  registrarPago = (id: Id, body: Cuerpo): Resp =>
    this.post(`/admin/compras/${e(String(id))}/pagos`, body).pipe(
      tap({ next: () => ['compra', 'orden_compra', 'cuentas-por-pagar'].forEach((t) => this.cache.invalidar(t)) }),
    );
  cuentasPorPagar = (p?: Params): Resp => this.get('/admin/cuentas-por-pagar', p);
}

@Injectable({ providedIn: 'root' })
export class RutinasApi extends Fase2Base {
  listar = (p?: Params): Resp => this.get('/admin/rutinas', p);
  crear = (body: Cuerpo): Resp => this.post('/admin/rutinas', body);
  detalle = (id: Id): Resp => this.get(`/admin/rutinas/${e(String(id))}`);
  editar = (id: Id, body: Cuerpo): Resp => this.put(`/admin/rutinas/${e(String(id))}`, body);
  cliente = (cedula: string): Resp => this.get(`/admin/rutinas/cliente/${e(cedula)}`);
  plantillas = (p?: Params): Resp => this.get('/admin/rutinas/plantillas', p);
  ejercicios = (p?: Params): Resp => this.get('/admin/rutinas/ejercicios', p);
  miRutina = (): Resp => this.get('/rutinas/mi-rutina');
}

@Injectable({ providedIn: 'root' })
export class AliadosApi extends Fase2Base {
  cobrar = (cedula: string, body: Cuerpo): Resp => this.post(`/admin/aliados/${e(cedula)}/comisiones`, body);
  comisiones = (p?: Params): Resp => this.get('/admin/aliados/comisiones', p);
}

@Injectable({ providedIn: 'root' })
export class MensajesApi extends Fase2Base {
  listar = (p?: Params): Resp => this.get('/admin/mensajes', p);
  respondido = (id: Id): Resp => this.patch(`/admin/mensajes/${e(String(id))}/respondido`);
}

@Injectable({ providedIn: 'root' })
export class AsistenciaApi extends Fase2Base {
  entrada = (body: Cuerpo = {}): Resp => this.post('/admin/personal/asistencia/entrada', body);
  salida = (body: Cuerpo = {}): Resp => this.post('/admin/personal/asistencia/salida', body);
  reporte = (p?: Params): Resp => this.get('/admin/personal/asistencia', p);
  // ADM corrige horas u observación (admin.routes.js: PATCH /admin/personal/asistencia/:id).
  corregir = (id: Id, body: Cuerpo): Resp => this.patch(`/admin/personal/asistencia/${e(String(id))}`, body);
}

export const REPORTES = ['clientes', 'entradas', 'ventas', 'ganancia', 'inventario', 'inscripciones', 'caja', 'comisiones'] as const;

@Injectable({ providedIn: 'root' })
export class ReportesApi extends Fase2Base {
  ver = (tipo: string, p?: Params): Resp => this.get(`/admin/reportes/${e(tipo)}`, p);
  // El CSV se descarga con el token, por eso pasa por el cliente HTTP y no por un enlace directo.
  csv = (tipo: string, p?: Params): Observable<string> =>
    this.api.getTexto(`/admin/reportes/${e(tipo)}${consulta({ ...p, formato: 'csv' })}`, { ...S, headers: { Accept: 'text/csv' } });
}

@Injectable({ providedIn: 'root' })
export class MembresiasAdminApi extends Fase2Base {
  private readonly cache = inject(CacheCatalogos);
  listar = (p?: Params): Resp => this.cache.obtener(`membresia:admin${consulta(p)}`, () => this.get('/admin/membresias', p));
}

@Injectable({ providedIn: 'root' })
export class PlanesApi {
  private readonly api = inject(ApiClient);
  private readonly cache = inject(CacheCatalogos);
  listar = (): Resp => this.cache.obtener('membresia:publica-cruda', () => this.api.get('/membresias'));
}
