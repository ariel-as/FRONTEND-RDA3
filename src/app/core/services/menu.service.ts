import { Injectable, inject } from '@angular/core';
import { Permiso, PermisosService } from './permisos.service';

/**
 * menu.model.js: único lugar donde se define el menú del panel.
 * `permiso`: grupo del backend (`caja` se cumple con caja:operar o caja:leer) o un permiso concreto como `caja:cierre`.
 * Los grupos y textos son los mismos de la referencia para que el personal no tenga que reaprender nada.
 */
export const GRUPOS_MENU = ['Recepción', 'Inventario', 'Gimnasio', 'Administración', 'Contabilidad', 'Comunicación'] as const;
export type GrupoMenu = (typeof GRUPOS_MENU)[number];

export interface EntradaMenu {
  texto: string;
  /** Ruta Angular dentro del panel (por ejemplo `/admin/caja`). */
  ruta: string;
  fragmento?: string;
  grupo: GrupoMenu;
  permiso: Permiso;
  icono: string;
}

export interface GrupoVisible {
  grupo: GrupoMenu;
  entradas: EntradaMenu[];
}

export const INICIO_PANEL = { texto: 'Dashboard', ruta: '/admin', permiso: null as Permiso, icono: 'speedometer2' };

export const MENU_ADMIN: EntradaMenu[] = [
  { texto: 'Entradas y aforo', ruta: '/admin/entradas', grupo: 'Recepción', permiso: ['entradas', 'aforo'], icono: 'door-open' },
  { texto: 'Inscripciones', ruta: '/admin/inscripciones', grupo: 'Recepción', permiso: 'inscripciones', icono: 'person-plus' },
  { texto: 'Clientes', ruta: '/admin/clientes', grupo: 'Recepción', permiso: 'clientes', icono: 'people' },
  { texto: 'Pedidos web', ruta: '/admin/pedidos', grupo: 'Recepción', permiso: 'pedidos', icono: 'bag-check' },
  { texto: 'Ventas en mostrador', ruta: '/admin/ventas', grupo: 'Recepción', permiso: 'ventas', icono: 'cash-coin' },
  { texto: 'Caja', ruta: '/admin/caja', grupo: 'Recepción', permiso: 'caja', icono: 'safe' },
  { texto: 'Productos', ruta: '/admin/productos', grupo: 'Inventario', permiso: 'inventario', icono: 'box-seam' },
  { texto: 'Lotes y kárdex', ruta: '/admin/inventario', grupo: 'Inventario', permiso: 'inventario', icono: 'boxes' },
  { texto: 'Compras', ruta: '/admin/compras', grupo: 'Inventario', permiso: 'compras', icono: 'truck' },
  { texto: 'Planes y promociones', ruta: '/admin/membresias', grupo: 'Gimnasio', permiso: 'planes', icono: 'card-checklist' },
  { texto: 'Clases', ruta: '/admin/clases', grupo: 'Gimnasio', permiso: 'clases', icono: 'calendar-event' },
  { texto: 'Rutinas', ruta: '/admin/rutinas', grupo: 'Gimnasio', permiso: 'rutinas', icono: 'clipboard-pulse' },
  { texto: 'Personal', ruta: '/admin/personal', grupo: 'Gimnasio', permiso: ['empleados', 'asistencia'], icono: 'person-badge' },
  { texto: 'Aliados y comisiones', ruta: '/admin/aliados', grupo: 'Gimnasio', permiso: 'aliados', icono: 'handshake' },
  { texto: 'Usuarios', ruta: '/admin/usuarios', grupo: 'Administración', permiso: 'usuarios', icono: 'person-gear' },
  { texto: 'Datos del gimnasio', ruta: '/admin/gimnasio', grupo: 'Administración', permiso: 'gimnasio', icono: 'building' },
  { texto: 'Otras tablas', ruta: '/admin/tablas', grupo: 'Administración', permiso: 'tablas', icono: 'table' },
  { texto: 'Cierres de caja', ruta: '/admin/caja', fragmento: 'cierres', grupo: 'Contabilidad', permiso: 'caja:cierre', icono: 'lock' },
  { texto: 'Facturas', ruta: '/admin/facturas', grupo: 'Contabilidad', permiso: 'facturas', icono: 'receipt' },
  { texto: 'Notas de crédito', ruta: '/admin/notas-credito', grupo: 'Contabilidad', permiso: 'facturas:leer', icono: 'receipt-cutoff' },
  { texto: 'Reportes', ruta: '/admin/reportes', grupo: 'Contabilidad', permiso: 'reportes', icono: 'graph-up' },
  { texto: 'Mensajes de contacto', ruta: '/admin/mensajes', grupo: 'Comunicación', permiso: 'mensajes', icono: 'envelope' },
  { texto: 'Notificaciones', ruta: '/admin/notificaciones', grupo: 'Comunicación', permiso: null, icono: 'bell' },
];

/** Entrada que controla el acceso a una ruta (la primera que la nombra sin ancla). */
export function entradaDeRuta(ruta: string): EntradaMenu | typeof INICIO_PANEL | null {
  const limpia = String(ruta || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/admin';
  if (limpia === INICIO_PANEL.ruta) return INICIO_PANEL;
  return MENU_ADMIN.find((entrada) => entrada.ruta === limpia) ?? null;
}

@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly permisos = inject(PermisosService);

  readonly inicio = INICIO_PANEL;
  readonly grupos = GRUPOS_MENU;

  /** Menú agrupado y filtrado con los permisos del usuario. */
  visible(): GrupoVisible[] {
    return GRUPOS_MENU.map((grupo) => ({
      grupo,
      entradas: MENU_ADMIN.filter((e) => e.grupo === grupo && this.permisos.puede(e.permiso)),
    })).filter((g) => g.entradas.length);
  }

  entradaDeRuta(ruta: string): EntradaMenu | typeof INICIO_PANEL | null {
    return entradaDeRuta(ruta);
  }
}
