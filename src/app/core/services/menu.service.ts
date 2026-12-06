import { Injectable, inject } from '@angular/core';
import { Permiso, PermisosService } from './permisos.service';
import { SesionService } from './sesion.service';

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
  /**
   * Tabla de `/admin/tablas` que hace de pantalla mientras la pantalla real no esté migrada.
   * Cuando se migre, se borra este campo y la entrada apunta a su `ruta`.
   */
  tabla?: string;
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
  { texto: 'Entradas y aforo', ruta: '/admin/entradas', tabla: 'asistencia_cliente', grupo: 'Recepción', permiso: ['entradas', 'aforo'], icono: 'door-open' },
  { texto: 'Inscripciones', ruta: '/admin/inscripciones', tabla: 'inscripcion', grupo: 'Recepción', permiso: 'inscripciones', icono: 'person-plus' },
  { texto: 'Clientes', ruta: '/admin/clientes', tabla: 'cliente', grupo: 'Recepción', permiso: 'clientes', icono: 'people' },
  { texto: 'Pedidos web', ruta: '/admin/pedidos', tabla: 'pedido', grupo: 'Recepción', permiso: 'pedidos', icono: 'bag-check' },
  { texto: 'Ventas en mostrador', ruta: '/admin/ventas', tabla: 'venta', grupo: 'Recepción', permiso: 'ventas', icono: 'cash-coin' },
  { texto: 'Caja', ruta: '/admin/caja', tabla: 'cuadre_turno', grupo: 'Recepción', permiso: 'caja', icono: 'safe' },
  { texto: 'Productos', ruta: '/admin/productos', grupo: 'Inventario', permiso: 'inventario', icono: 'box-seam' },
  { texto: 'Lotes y kárdex', ruta: '/admin/inventario', tabla: 'lote_producto', grupo: 'Inventario', permiso: 'inventario', icono: 'boxes' },
  { texto: 'Compras', ruta: '/admin/compras', tabla: 'orden_compra', grupo: 'Inventario', permiso: 'compras', icono: 'truck' },
  { texto: 'Planes y promociones', ruta: '/admin/membresias', tabla: 'membresia', grupo: 'Gimnasio', permiso: 'planes', icono: 'card-checklist' },
  { texto: 'Clases', ruta: '/admin/clases', tabla: 'clase', grupo: 'Gimnasio', permiso: 'clases', icono: 'calendar-event' },
  { texto: 'Rutinas', ruta: '/admin/rutinas', tabla: 'rutina', grupo: 'Gimnasio', permiso: 'rutinas', icono: 'clipboard-pulse' },
  { texto: 'Personal', ruta: '/admin/personal', tabla: 'empleado', grupo: 'Gimnasio', permiso: ['empleados', 'asistencia'], icono: 'person-badge' },
  { texto: 'Aliados y comisiones', ruta: '/admin/aliados', tabla: 'profesional_aliado', grupo: 'Gimnasio', permiso: 'aliados', icono: 'handshake' },
  { texto: 'Usuarios', ruta: '/admin/usuarios', tabla: 'usuario', grupo: 'Administración', permiso: 'usuarios', icono: 'person-gear' },
  { texto: 'Datos del gimnasio', ruta: '/admin/gimnasio', tabla: 'gimnasio', grupo: 'Administración', permiso: 'gimnasio', icono: 'building' },
  { texto: 'Otras tablas', ruta: '/admin/tablas', grupo: 'Administración', permiso: 'tablas', icono: 'table' },
  { texto: 'Cierres de caja', ruta: '/admin/caja', fragmento: 'cierres', tabla: 'cuadre_turno', grupo: 'Contabilidad', permiso: 'caja:cierre', icono: 'lock' },
  { texto: 'Facturas', ruta: '/admin/facturas', tabla: 'factura', grupo: 'Contabilidad', permiso: 'facturas', icono: 'receipt' },
  { texto: 'Notas de crédito', ruta: '/admin/notas-credito', tabla: 'nota_credito', grupo: 'Contabilidad', permiso: 'facturas:leer', icono: 'receipt-cutoff' },
  { texto: 'Reportes', ruta: '/admin/reportes', grupo: 'Contabilidad', permiso: 'reportes', icono: 'graph-up' },
  { texto: 'Mensajes de contacto', ruta: '/admin/mensajes', tabla: 'mensaje_contacto', grupo: 'Comunicación', permiso: 'mensajes', icono: 'envelope' },
  { texto: 'Notificaciones', ruta: '/admin/notificaciones', tabla: 'notificacion', grupo: 'Comunicación', permiso: null, icono: 'bell' },
];

export interface EnlaceMenu {
  ruta: string;
  params?: Record<string, string>;
  fragmento?: string;
}

export interface AccesoRapido {
  texto: string;
  ruta: string;
  permiso: Permiso;
  /** Roles a los que se ofrece (ADM los ve todos). */
  roles: string[];
  icono: string;
  tabla?: string;
}

/** H7 y regla de 3 clics: tareas frecuentes de cada rol, a un clic desde el dashboard. */
export const ACCESOS_RAPIDOS: AccesoRapido[] = [
  { texto: 'Venta en mostrador', ruta: '/admin/ventas', permiso: 'ventas', roles: ['REC'], icono: 'cash-coin', tabla: 'venta' },
  { texto: 'Cobrar inscripción', ruta: '/admin/inscripciones', permiso: 'inscripciones', roles: ['REC'], icono: 'person-plus', tabla: 'inscripcion' },
  { texto: 'Registrar entrada', ruta: '/admin/entradas', permiso: ['entradas', 'aforo'], roles: ['REC'], icono: 'door-open', tabla: 'asistencia_cliente' },
  { texto: 'Pedidos web', ruta: '/admin/pedidos', permiso: 'pedidos', roles: ['REC'], icono: 'bag-check', tabla: 'pedido' },
  { texto: 'Facturas', ruta: '/admin/facturas', permiso: 'facturas', roles: ['CON'], icono: 'receipt', tabla: 'factura' },
  { texto: 'Reportes', ruta: '/admin/reportes', permiso: 'reportes', roles: ['CON'], icono: 'graph-up' },
  { texto: 'Cierres de caja', ruta: '/admin/caja', permiso: 'caja:cierre', roles: ['CON'], icono: 'lock', tabla: 'cuadre_turno' },
  { texto: 'Rutinas', ruta: '/admin/rutinas', permiso: 'rutinas', roles: ['ENT'], icono: 'clipboard-pulse', tabla: 'rutina' },
  { texto: 'Clases', ruta: '/admin/clases', permiso: 'clases', roles: ['ENT'], icono: 'calendar-event', tabla: 'clase' },
  { texto: 'Productos', ruta: '/admin/productos', permiso: 'inventario', roles: ['ADM'], icono: 'box-seam' },
];

/** Entrada que controla el acceso a una ruta (la primera que la nombra sin ancla). */
export function entradaDeRuta(ruta: string): EntradaMenu | typeof INICIO_PANEL | null {
  const limpia = String(ruta || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/admin';
  if (limpia === INICIO_PANEL.ruta) return INICIO_PANEL;
  // `/admin/tablas?tabla=clase` es la pantalla provisional de «Clases»: se nombra con la entrada de esa tabla.
  const tabla = new URLSearchParams(String(ruta).split('#')[0].split('?')[1] ?? '').get('tabla');
  if (limpia === '/admin/tablas' && tabla) {
    const propia = MENU_ADMIN.find((entrada) => entrada.tabla === tabla);
    if (propia) return propia;
  }
  return MENU_ADMIN.find((entrada) => entrada.ruta === limpia) ?? null;
}

@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly permisos = inject(PermisosService);
  private readonly sesion = inject(SesionService);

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

  /** Enlace real de una entrada: si su pantalla aún no está migrada, abre su tabla en `/admin/tablas`. */
  enlace(entrada: { ruta: string; fragmento?: string; tabla?: string }): EnlaceMenu {
    if (entrada.tabla) return { ruta: '/admin/tablas', params: { tabla: entrada.tabla }, fragmento: entrada.fragmento };
    return { ruta: entrada.ruta, fragmento: entrada.fragmento };
  }

  /** Accesos rápidos del rol: ADM los ve todos; el resto, los de su rol que su permiso deja usar. */
  accesosRapidos(): (AccesoRapido & { enlace: EnlaceMenu })[] {
    const codigos = this.sesion.codigosRol();
    const adm = this.permisos.esAdm();
    return ACCESOS_RAPIDOS.filter((a) => this.permisos.puede(a.permiso) && (adm || a.roles.some((r) => codigos.includes(r)))).map((a) => ({
      ...a,
      enlace: this.enlace(a),
    }));
  }
}
