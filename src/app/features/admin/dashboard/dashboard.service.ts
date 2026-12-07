import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { AsistenciaApi, CajaApi, EntradasApi, FacturasApi, InscripcionesApi, InventarioApi, ReportesApi, RutinasApi } from '../../../core/api/fase2.api';
import { Permiso } from '../../../core/services/permisos.service';

export interface DefinicionIndicador {
  titulo: string;
  clave: string;
  permiso: Permiso;
  ruta: string;
  params?: Record<string, string>;
  fragmento?: string;
}

/** Indicadores por rol (sección 3 de la referencia); cada uno solo se muestra si el rol tiene su permiso. */
export const INDICADORES_ROL: Record<string, DefinicionIndicador[]> = {
  REC: [
    { titulo: 'Aforo actual', clave: 'aforo', permiso: 'aforo:ver', ruta: '/admin/entradas' },
    { titulo: 'Caja', clave: 'caja', permiso: 'caja:operar', ruta: '/admin/caja' },
    { titulo: 'Pedidos por verificar', clave: 'pedidosPorVerificar', permiso: 'pedidos:leer', ruta: '/admin/pedidos', params: { estado: 'R' } },
    { titulo: 'Inscripciones web pendientes', clave: 'webPendientes', permiso: 'inscripciones:leer', ruta: '/admin/inscripciones', params: { estado: 'P', canal: 'W' } },
  ],
  CON: [
    { titulo: 'Cuadres sin cierre semanal', clave: 'cuadresSinCerrar', permiso: 'caja:cierre', ruta: '/admin/caja', fragmento: 'cierres' },
    { titulo: 'Facturas emitidas', clave: 'facturasEmitidas', permiso: 'facturas:leer', ruta: '/admin/facturas' },
  ],
  ENT: [
    { titulo: 'Aforo actual', clave: 'aforo', permiso: 'aforo:ver', ruta: '/admin/entradas' },
    { titulo: 'Rutinas registradas', clave: 'rutinas', permiso: 'rutinas:gestionar', ruta: '/admin/rutinas' },
  ],
};

export interface Alertas {
  porCaducar: number;
  caducados: number;
  sinStock: number;
}

type Obj = Record<string, unknown>;
const cuerpo = (r: unknown): unknown => (r as { data?: unknown } | null)?.data ?? r;
export const totalDe = (r: unknown): number => {
  const o = r as { pagination?: { total?: number }; total?: number; data?: unknown[] } | unknown[] | null;
  if (Array.isArray(o)) return o.length;
  return o?.pagination?.total ?? o?.total ?? (o?.data ?? []).length;
};

/** `normalizarAlertas` de admin.controller.js: acepta conteos o listas con distintos nombres. */
export function normalizarAlertas(respuesta: unknown): Alertas {
  const datos = (cuerpo(respuesta) ?? {}) as Obj;
  const conteos = ((datos['conteos'] as Obj | undefined) ?? datos) as Obj;
  const valor = (...claves: string[]): number => {
    for (const clave of claves) {
      const n = Number(conteos[clave]);
      if (conteos[clave] !== null && conteos[clave] !== undefined && conteos[clave] !== '' && Number.isFinite(n)) return n;
    }
    for (const clave of claves) {
      const l = datos[clave];
      if (Array.isArray(l)) return l.length;
    }
    return 0;
  };
  return {
    porCaducar: valor('porCaducar', 'lotesPorCaducar', 'caducando'),
    caducados: valor('caducadosConUnidades', 'caducados'),
    sinStock: valor('sinStockYMinimo', 'sinStock', 'bajoStock'),
  };
}

/** Texto del aviso de alertas de inventario (vacío si no hay nada que avisar). */
export function textoAlertas(a: Alertas): string {
  const partes: string[] = [];
  if (a.porCaducar) partes.push(`${a.porCaducar} ${a.porCaducar === 1 ? 'lote por caducar' : 'lotes por caducar'}`);
  if (a.caducados) partes.push(`${a.caducados} ${a.caducados === 1 ? 'lote caducado' : 'lotes caducados'} con unidades`);
  if (a.sinStock) partes.push(`${a.sinStock} ${a.sinStock === 1 ? 'producto' : 'productos'} sin stock o en stock mínimo`);
  return partes.length ? `${partes.join(' · ')}.` : '';
}

/** Datos del dashboard (admin.controller.js: `valorIndicador`, `iniciarDashboard`, `enlazarAsistencia`). */
@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly admin = inject(AdminApi);
  private readonly inventario = inject(InventarioApi);
  private readonly entradas = inject(EntradasApi);
  private readonly caja = inject(CajaApi);
  private readonly inscripciones = inject(InscripcionesApi);
  private readonly facturas = inject(FacturasApi);
  private readonly rutinas = inject(RutinasApi);
  private readonly asistencia = inject(AsistenciaApi);
  private readonly reportes = inject(ReportesApi);

  /** Mismo endpoint y formato que la pantalla Reportes: GET /admin/reportes/ventas?desde&hasta, datos en `data`. */
  ventas = (p: Record<string, string>): Promise<unknown> =>
    firstValueFrom(this.reportes.ver('ventas', p)).then((r) => (r as { data?: unknown } | null)?.data ?? r);


  resumen = (): Promise<Obj> => firstValueFrom(this.admin.resumen()).then((r) => (r ?? {}) as Obj);
  pedidosRecientes = (): Promise<unknown> => firstValueFrom(this.admin.pedidos({ limit: 5 }));
  alertas = (): Promise<unknown> => firstValueFrom(this.inventario.alertas());

  async valorIndicador(clave: string): Promise<string | number> {
    const pedir = <T>(o: import('rxjs').Observable<T>): Promise<T> => firstValueFrom(o);
    switch (clave) {
      case 'pedidosPorVerificar':
        return totalDe(await pedir(this.admin.pedidos({ estado: 'R', limit: 1 })));
      case 'aforo': {
        const a = (cuerpo(await pedir(this.entradas.aforo())) ?? {}) as Obj;
        return `${a['personasAdentro'] ?? 0} de ${a['aforoMax'] ?? 0}`;
      }
      case 'caja': {
        const t = (await pedir(this.caja.turnoAbierto())) as Obj | null;
        return t ? `Abierta (${t['turno'] ?? t['turnoId'] ?? ''})` : 'Sin turno abierto';
      }
      case 'webPendientes':
        return totalDe(await pedir(this.inscripciones.listar({ estado: 'P', canal: 'W', limit: 1 })));
      case 'facturasEmitidas':
        return totalDe(await pedir(this.facturas.listar({ limit: 1 })));
      case 'rutinas':
        return totalDe(await pedir(this.rutinas.listar({ limit: 1 })));
      case 'cuadresSinCerrar': {
        const r = cuerpo(await pedir(this.caja.turnos({ limit: 100 }))) as Obj[] | null;
        return (r ?? []).filter((c) => !c['cierreCajaId'] && c['efectivoContado'] !== null && c['efectivoContado'] !== undefined).length;
      }
      default:
        return '—';
    }
  }

  /** Marca entrada o salida del empleado conectado; devuelve el mensaje de éxito. */
  async marcar(tipo: 'entrada' | 'salida'): Promise<string> {
    const r = (cuerpo(await firstValueFrom(tipo === 'entrada' ? this.asistencia.entrada() : this.asistencia.salida())) ?? {}) as Obj;
    const hora = String((tipo === 'entrada' ? r['horaEntrada'] : r['horaSalida']) ?? '').slice(0, 5);
    return `${tipo === 'entrada' ? 'Entrada' : 'Salida'} registrada${hora ? ` a las ${hora}` : ''}.`;
  }
}
