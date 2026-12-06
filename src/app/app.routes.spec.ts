import { Route } from '@angular/router';
import { clienteGuard, panelGuard, permisoGuard } from './core/guards/guards';
import { MENU_ADMIN } from './core/services/menu.service';
import { routes } from './app.routes';

function aplanar(lista: Route[], prefijo = ''): { ruta: string; route: Route }[] {
  return lista.flatMap((r) => {
    const ruta = [prefijo, r.path].filter((p) => p !== undefined && p !== '').join('/');
    return [{ ruta, route: r }, ...aplanar(r.children ?? [], ruta)];
  });
}

describe('rutas', () => {
  const todas = aplanar(routes);
  const buscar = (ruta: string) => todas.find((r) => r.ruta === ruta)?.route;

  it('incluyen admin/productos y checkout', () => {
    expect(buscar('admin/productos')).toBeDefined();
    expect(buscar('checkout')).toBeDefined();
  });

  it('tienen todas las rutas públicas, de cliente y del panel pedidas', () => {
    const secciones = [
      'aliados', 'caja', 'clases', 'clientes', 'compras', 'entradas', 'facturas', 'gimnasio', 'inscripciones', 'inventario', 'membresias',
      'mensajes', 'notas-credito', 'notificaciones', 'pedidos', 'personal', 'productos', 'reportes', 'rutinas', 'tablas', 'usuarios', 'ventas',
    ];
    const esperadas = [
      'checkout', 'cliente/login', 'cliente/mi-cuenta', 'cliente/mis-pedidos', 'cliente/nutricion', 'admin/login',
      ...secciones.map((s) => `admin/${s}`),
    ];
    esperadas.forEach((ruta) => expect(buscar(ruta)).toBeDefined());
    expect(todas.some((r) => r.route.path === '**')).toBe(true);
  });

  it('todas las rutas se cargan de forma diferida (lazy)', () => {
    const conComponente = todas.filter((r) => r.route.loadComponent || r.route.component);
    expect(conComponente.length).toBeGreaterThan(25);
    expect(conComponente.every((r) => r.route.loadComponent && !r.route.component)).toBe(true);
  });

  it('aplican los guards: cliente, panel y permiso por pantalla', () => {
    ['checkout', 'cliente/mi-cuenta', 'cliente/mis-pedidos'].forEach((r) => expect(buscar(r)?.canActivate).toEqual([clienteGuard]));
    expect(buscar('cliente/login')?.canActivate).toBeUndefined();
    expect(buscar('admin/login')?.canActivate).toBeUndefined();
    expect(buscar('admin')?.canActivate).toEqual([panelGuard]);
    expect(buscar('admin/caja')?.canActivate).toEqual([permisoGuard]);
  });

  it('el permiso de cada pantalla del panel es el de menu.model.js', () => {
    const permisoDe = (ruta: string) => (buscar(ruta)?.data as { permiso: unknown }).permiso;
    expect(permisoDe('admin/productos')).toBe('inventario');
    expect(permisoDe('admin/caja')).toBe('caja');
    expect(permisoDe('admin/notas-credito')).toBe('facturas:leer');
    expect(permisoDe('admin/personal')).toEqual(['empleados', 'asistencia']);
    expect(permisoDe('admin/notificaciones')).toBeNull();
    // Cada entrada del menú tiene su ruta.
    MENU_ADMIN.forEach((e) => expect(buscar(e.ruta.slice(1))).toBeDefined());
  });
});
