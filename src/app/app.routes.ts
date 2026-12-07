import { Route, Routes } from '@angular/router';
import { clienteGuard, panelGuard, permisoGuard } from './core/guards/guards';
import { entradaDeRuta } from './core/services/menu.service';

const provisional = () => import('./shared/components/pantalla-provisional/pantalla-provisional').then((m) => m.PantallaProvisional);
const marca = ' · Planeta Fitness';

/** Pantalla provisional con su título; las rutas reales reemplazan `loadComponent` en los bloques B, C y D. */
function pantalla(path: string, titulo: string, extra: Partial<Route> = {}): Route {
  const { data, ...resto } = extra;
  return { path, loadComponent: provisional, title: titulo + marca, data: { titulo, ...data }, ...resto };
}

/** Rutas del panel; el permiso sale de MenuService para que haya una sola fuente (menu.model.js). */
const SECCIONES_ADMIN: [string, string][] = [
  ['aliados', 'Aliados y comisiones'],
  ['caja', 'Caja'],
  ['clases', 'Clases'],
  ['clientes', 'Clientes'],
  ['compras', 'Compras'],
  ['entradas', 'Entradas y aforo'],
  ['facturas', 'Facturas'],
  ['gimnasio', 'Datos del gimnasio'],
  ['inscripciones', 'Inscripciones'],
  ['inventario', 'Lotes y kárdex'],
  ['membresias', 'Planes y promociones'],
  ['mensajes', 'Mensajes de contacto'],
  ['notas-credito', 'Notas de crédito'],
  ['notificaciones', 'Notificaciones'],
  ['pedidos', 'Pedidos web'],
  ['personal', 'Personal'],
  ['productos', 'Productos'],
  ['reportes', 'Reportes'],
  ['rutinas', 'Rutinas'],
  ['tablas', 'Otras tablas'],
  ['usuarios', 'Usuarios'],
  ['ventas', 'Ventas en mostrador'],
];

/** Pantallas reales del panel (las que aún no se migran caen en su tabla de `/admin/tablas` o en la provisional). */
const REALES: Record<string, () => Promise<unknown>> = {
  caja: () => import('./features/admin/caja/caja').then((m) => m.Caja),
  ventas: () => import('./features/admin/ventas/ventas').then((m) => m.Ventas),
  inscripciones: () => import('./features/admin/inscripciones/inscripciones').then((m) => m.Inscripciones),
  pedidos: () => import('./features/admin/pedidos/pedidos').then((m) => m.Pedidos),
  productos: () => import('./features/admin/productos/productos').then((m) => m.Productos),
  inventario: () => import('./features/admin/inventario/inventario').then((m) => m.Inventario),
  compras: () => import('./features/admin/compras/compras').then((m) => m.Compras),
  clientes: () => import('./features/admin/clientes/clientes').then((m) => m.Clientes),
  membresias: () => import('./features/admin/membresias/membresias').then((m) => m.Membresias),
  personal: () => import('./features/admin/personal/personal').then((m) => m.Personal),
  aliados: () => import('./features/admin/aliados/aliados').then((m) => m.Aliados),
  gimnasio: () => import('./features/admin/gimnasio/gimnasio').then((m) => m.Gimnasio),
  clases: () => import('./features/admin/clases/clases').then((m) => m.Clases),
  reportes: () => import('./features/admin/reportes/reportes').then((m) => m.Reportes),
  rutinas: () => import('./features/admin/rutinas/rutinas').then((m) => m.Rutinas),
  usuarios: () => import('./features/admin/usuarios/usuarios').then((m) => m.Usuarios),
  mensajes: () => import('./features/admin/mensajes/mensajes').then((m) => m.Mensajes),
  notificaciones: () => import('./features/admin/notificaciones/notificaciones').then((m) => m.Notificaciones),
  'notas-credito': () => import('./features/admin/notas-credito/notas-credito').then((m) => m.NotasCredito),
  facturas: () => import('./features/admin/facturas/facturas').then((m) => m.Facturas),
  entradas: () => import('./features/admin/entradas/entradas').then((m) => m.Entradas),
  tablas: () => import('./features/admin/tablas/tablas').then((m) => m.Tablas),
};

function rutaAdmin([path, titulo]: [string, string]): Route {
  const entrada = entradaDeRuta(`/admin/${path}`) as { permiso: string | string[] | null; tabla?: string } | null;
  const real = REALES[path];
  if (real) return { path, loadComponent: real as Route['loadComponent'], title: titulo + marca, canActivate: [permisoGuard], data: { permiso: entrada?.permiso ?? null } };
  // Comodín del menú: la pantalla aún no está migrada y se abre su tabla en el panel de Tablas.
  if (entrada?.tabla) return { path, loadComponent: REALES['tablas'] as Route['loadComponent'], title: titulo + marca, canActivate: [permisoGuard], data: { permiso: entrada.permiso ?? null, tabla: entrada.tabla, titulo } };
  return pantalla(path, titulo, { canActivate: [permisoGuard], data: { permiso: entrada?.permiso ?? null } });
}

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layouts/publico-layout/publico-layout').then((m) => m.PublicoLayout),
    children: [
      { path: '', loadComponent: () => import('./features/publico/inicio/inicio').then((m) => m.Inicio), title: 'Inicio' + marca },
      { path: 'checkout', loadComponent: () => import('./features/publico/checkout/checkout').then((m) => m.Checkout), canActivate: [clienteGuard], title: 'Finalizar compra' + marca },
      { path: 'cliente/login', loadComponent: () => import('./features/cliente/login/login').then((m) => m.Login), title: 'Ingresar o crear cuenta' + marca },
      { path: 'cliente/mi-cuenta', loadComponent: () => import('./features/cliente/mi-cuenta/mi-cuenta').then((m) => m.MiCuenta), canActivate: [clienteGuard], title: 'Mi cuenta' + marca },
      { path: 'cliente/mis-pedidos', loadComponent: () => import('./features/cliente/mis-pedidos/mis-pedidos').then((m) => m.MisPedidos), canActivate: [clienteGuard], title: 'Mis pedidos' + marca },
      { path: 'cliente/nutricion', loadComponent: () => import('./features/cliente/nutricion/nutricion').then((m) => m.Nutricion), title: 'Nutrición' + marca },
    ],
  },
  // El login del panel va fuera del layout: no tiene sidebar.
  { path: 'admin/login', loadComponent: () => import('./features/admin/login/login-admin').then((m) => m.LoginAdmin), title: 'Acceso administrativo' + marca },
  {
    path: 'admin',
    loadComponent: () => import('./layouts/admin-layout/admin-layout').then((m) => m.AdminLayout),
    canActivate: [panelGuard],
    children: [
      { path: '', loadComponent: () => import('./features/admin/dashboard/dashboard').then((m) => m.Dashboard), title: 'Dashboard' + marca },
      ...SECCIONES_ADMIN.map(rutaAdmin),
    ],
  },
  // 404 amigable dentro del layout público, con enlace al inicio.
  {
    path: '**',
    loadComponent: () => import('./layouts/publico-layout/publico-layout').then((m) => m.PublicoLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./shared/components/pantalla-provisional/no-encontrado').then((m) => m.NoEncontrado),
        title: 'Página no encontrada' + marca,
      },
    ],
  },
];
