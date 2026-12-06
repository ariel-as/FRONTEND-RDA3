import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Usuario } from '../models/sesion.models';
import { MensajesService } from '../services/mensajes.service';
import { CLAVES, StorageService } from '../services/storage.service';
import { proveedoresHttp } from '../testing/ayudas';
import { clienteGuard, panelGuard, permisoGuard } from './guards';

const estado = (url: string) => ({ url }) as RouterStateSnapshot;
const ruta = (permiso?: unknown) => ({ data: { permiso } }) as unknown as ActivatedRouteSnapshot;

describe('guards', () => {
  let storage: StorageService;
  let router: Router;

  const iniciar = (usuario: Usuario) => storage.guardarTokenYUsuario('tok', usuario);
  const ejecutar = (guard: typeof clienteGuard, r: ActivatedRouteSnapshot, url: string) =>
    TestBed.runInInjectionContext(() => guard(r, estado(url)));
  const comoTexto = (resultado: unknown) => router.serializeUrl(resultado as UrlTree);

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    storage = TestBed.inject(StorageService);
    router = TestBed.inject(Router);
  });

  describe('clienteGuard', () => {
    it('sin sesión va a /cliente/login con ?volver=', () => {
      expect(comoTexto(ejecutar(clienteGuard, ruta(), '/checkout'))).toBe('/cliente/login?volver=%2Fcheckout');
    });
    it('con sesión deja pasar', () => {
      iniciar({ rol: 'user' });
      expect(ejecutar(clienteGuard, ruta(), '/checkout')).toBe(true);
    });
    it('con la sesión vencida redirige', () => {
      storage.escribirSesion(CLAVES.sesionUsuario, { rol: 'user' });
      // Token con exp en el pasado.
      storage.escribirSesion(CLAVES.sesionToken, `h.${btoa(JSON.stringify({ exp: 1 }))}.f`);
      expect(ejecutar(clienteGuard, ruta(), '/cliente/mi-cuenta')).toBeInstanceOf(UrlTree);
    });
  });

  describe('panelGuard', () => {
    it('sin sesión va a /admin/login', () => {
      expect(comoTexto(ejecutar(panelGuard, ruta(), '/admin/caja'))).toBe('/admin/login?volver=%2Fadmin%2Fcaja');
    });
    it('un cliente no entra al panel', () => {
      iniciar({ rol: 'user', roles: ['CLI'] });
      expect(ejecutar(panelGuard, ruta(), '/admin')).toBeInstanceOf(UrlTree);
    });
    it('el personal (staff) y el admin entran', () => {
      iniciar({ rol: 'staff', roles: ['REC'] });
      expect(ejecutar(panelGuard, ruta(), '/admin')).toBe(true);
      iniciar({ rol: 'admin', roles: ['ADM'] });
      expect(ejecutar(panelGuard, ruta(), '/admin')).toBe(true);
    });
  });

  describe('permisoGuard', () => {
    it('sin permiso va al dashboard con el mensaje de acceso', () => {
      iniciar({ rol: 'staff', roles: ['REC'], permisos: ['ventas:crear'] });
      const resultado = ejecutar(permisoGuard, ruta('caja'), '/admin/caja');
      expect(comoTexto(resultado)).toBe('/admin');
      expect(TestBed.inject(MensajesService).mensajes()[0].texto).toBe('Tu cuenta no tiene acceso a esa pantalla.');
    });
    it('con permiso deja pasar', () => {
      iniciar({ rol: 'staff', roles: ['REC'], permisos: ['caja:operar'] });
      expect(ejecutar(permisoGuard, ruta('caja'), '/admin/caja')).toBe(true);
    });
    it('una ruta sin permiso requerido pasa', () => {
      iniciar({ rol: 'staff', roles: ['REC'], permisos: [] });
      expect(ejecutar(permisoGuard, ruta(null), '/admin/notificaciones')).toBe(true);
    });
    it('ADM pasa todo', () => {
      iniciar({ rol: 'admin', roles: ['ADM'] });
      expect(ejecutar(permisoGuard, ruta('usuarios'), '/admin/usuarios')).toBe(true);
    });
  });
});
