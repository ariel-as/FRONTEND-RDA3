import { TestBed } from '@angular/core/testing';
import { destinoPanel } from '../../features/admin/login/login-admin';
import { MenuService, entradaDeRuta } from './menu.service';
import { PermisosService } from './permisos.service';
import { SesionService } from './sesion.service';
import { normalizarAlertas, textoAlertas } from '../../features/admin/dashboard/dashboard.service';

function menu(codigos: string[], permitidos: string[], adm = false): MenuService {
  TestBed.configureTestingModule({
    providers: [
      { provide: SesionService, useValue: { codigosRol: () => codigos } },
      { provide: PermisosService, useValue: { esAdm: () => adm, puede: (p: string | string[] | null) => adm || p === null || [p].flat().some((x) => permitidos.includes(String(x))) } },
    ],
  });
  return TestBed.inject(MenuService);
}

describe('accesos rápidos del dashboard', () => {
  it('recepción ve venta, cobrar inscripción y registrar entrada si tiene el permiso', () => {
    const textos = menu(['REC'], ['ventas', 'inscripciones', 'entradas']).accesosRapidos().map((a) => a.texto);
    expect(textos).toEqual(['Venta en mostrador', 'Cobrar inscripción', 'Registrar entrada']);
  });

  it('sin el permiso no se ofrece el acceso, aunque el rol lo pida', () => {
    const textos = menu(['REC'], ['ventas']).accesosRapidos().map((a) => a.texto);
    expect(textos).toEqual(['Venta en mostrador']);
  });

  it('contabilidad ve facturas, reportes y cierres; nunca los de recepción', () => {
    const textos = menu(['CON'], ['facturas', 'reportes', 'caja:cierre', 'ventas']).accesosRapidos().map((a) => a.texto);
    expect(textos).toEqual(['Facturas', 'Reportes', 'Cierres de caja']);
  });

  it('el administrador los ve todos', () => {
    expect(menu(['ADM'], [], true).accesosRapidos().length).toBeGreaterThanOrEqual(9);
  });

  it('un rol sin permisos no ve accesos', () => {
    expect(menu(['ENT'], []).accesosRapidos()).toEqual([]);
  });
});

describe('menú como comodín de Tablas', () => {
  it('las pantallas sin migrar apuntan a /admin/tablas?tabla=', () => {
    const m = menu(['ADM'], [], true);
    m.visible().flatMap((g) => g.entradas).filter((e) => e.tabla).forEach((e) => expect(m.enlace(e)).toEqual({ ruta: '/admin/tablas', params: { tabla: e.tabla }, fragmento: e.fragmento }));
    const productos = m.visible().flatMap((g) => g.entradas).find((e) => e.texto === 'Productos');
    expect(m.enlace(productos!).ruta).toBe('/admin/productos');
  });

  it('cada opción del menú tiene pantalla real o tabla, salvo Notas de crédito (hasta EXTRA) y Reportes', () => {
    const m = menu(['ADM'], [], true);
    const sinPantalla = m.visible().flatMap((g) => g.entradas).filter((e) => !e.tabla && !['/admin/productos', '/admin/tablas', '/admin/caja', '/admin/ventas', '/admin/inscripciones', '/admin/pedidos', '/admin/inventario', '/admin/compras', '/admin/entradas', '/admin/facturas', '/admin/notas-credito', '/admin/mensajes', '/admin/notificaciones', '/admin/usuarios', '/admin/rutinas', '/admin/clases', '/admin/reportes', '/admin/clientes', '/admin/membresias', '/admin/personal', '/admin/aliados', '/admin/gimnasio'].includes(e.ruta));
    expect(sinPantalla.map((e) => e.texto)).toEqual([]);
  });

  it('la miga de pan de /admin/tablas?tabla=… nombra la entrada provisional, o «Otras tablas» si ya está migrada', () => {
    expect(entradaDeRuta('/admin/tablas?tabla=clase')?.texto).toBe('Otras tablas');
  });
});

describe('login del panel y dashboard', () => {
  it('destinoPanel solo acepta rutas internas del panel', () => {
    expect(destinoPanel('/admin/productos')).toBe('/admin/productos');
    expect(destinoPanel('//malo.com')).toBe('/admin');
    expect(destinoPanel('/cliente/mi-cuenta')).toBe('/admin');
    expect(destinoPanel('/admin/login')).toBe('/admin');
    expect(destinoPanel(null)).toBe('/admin');
  });

  it('normaliza las alertas de inventario con distintos nombres y arma el aviso', () => {
    const a = normalizarAlertas({ data: { conteos: { porCaducar: 2, caducadosConUnidades: 1, sinStockYMinimo: 4 } } });
    expect(a).toEqual({ porCaducar: 2, caducados: 1, sinStock: 4 });
    expect(textoAlertas(a)).toBe('2 lotes por caducar · 1 lote caducado con unidades · 4 productos sin stock o en stock mínimo.');
    expect(normalizarAlertas({ sinStock: [1, 2, 3] }).sinStock).toBe(3);
    expect(textoAlertas(normalizarAlertas(null))).toBe('');
  });
});
