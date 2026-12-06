import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { proveedoresHttp } from '../testing/ayudas';
import { Usuario } from '../models/sesion.models';
import { PermisosService } from './permisos.service';
import { SesionService } from './sesion.service';
import { CLAVES, StorageService } from './storage.service';
import { TemaService } from './tema.service';
import { MENU_ADMIN, MenuService, entradaDeRuta } from './menu.service';

const URL = environment.apiUrl;

describe('SesionService', () => {
  let sesion: SesionService;
  let http: HttpTestingController;
  let storage: StorageService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    sesion = TestBed.inject(SesionService);
    http = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(StorageService);
  });

  it('el login guarda el token y el usuario', async () => {
    const promesa = sesion.iniciarSesion('ana@correo.com', 'Clave123', 'cliente');
    const req = http.expectOne(`${URL}/auth/login`);
    expect(req.request.body).toEqual({ correo: 'ana@correo.com', contrasena: 'Clave123' });
    req.flush({ token: 'tok', usuario: { nombre: 'Ana', rol: 'user' } });
    const r = await promesa;
    expect(r.ok).toBe(true);
    expect(r.mensaje).toContain('Bienvenido, Ana');
    expect(storage.leerSesion(CLAVES.sesionToken, null)).toBe('tok');
    expect(sesion.usuario()?.nombre).toBe('Ana');
    expect(sesion.haySesion()).toBe(true);
  });

  it('el logout borra el token y el usuario', async () => {
    const promesa = sesion.iniciarSesion('ana@correo.com', 'Clave123');
    http.expectOne(`${URL}/auth/login`).flush({ token: 'tok', usuario: { nombre: 'Ana', rol: 'user' } });
    await promesa;
    sesion.cerrarSesion();
    expect(sesion.usuario()).toBeNull();
    expect(sesion.haySesion()).toBe(false);
    expect(storage.leerSesion(CLAVES.sesionToken, null)).toBeNull();
    expect(storage.leerSesion(CLAVES.sesionUsuario, null)).toBeNull();
  });

  it('rechaza una cuenta de cliente en el acceso administrativo, sin guardar nada', async () => {
    const promesa = sesion.iniciarSesion('ana@correo.com', 'Clave123', 'admin');
    http.expectOne(`${URL}/auth/login`).flush({ token: 'tok', usuario: { nombre: 'Ana', rol: 'user' } });
    const r = await promesa;
    expect(r.ok).toBe(false);
    expect(r.mensaje).toContain('Esta cuenta es de cliente');
    expect(sesion.haySesion()).toBe(false);
  });

  it('devuelve el mensaje del servidor cuando el login falla', async () => {
    const promesa = sesion.iniciarSesion('a@b.com', 'mala');
    http.expectOne(`${URL}/auth/login`).flush({ mensaje: 'Credenciales inválidas' }, { status: 400, statusText: 'x' });
    expect((await promesa).mensaje).toBe('Credenciales inválidas');
  });

  it('refrescarPerfil guarda los permisos que envía /auth/me', async () => {
    storage.guardarTokenYUsuario('tok', { nombre: 'Rita', rol: 'staff' });
    const promesa = sesion.refrescarPerfil();
    http.expectOne(`${URL}/auth/me`).flush({ usuario: { nombre: 'Rita', rol: 'staff' }, permisos: ['caja:operar'] });
    const u = await promesa;
    expect(u.permisos).toEqual(['caja:operar']);
    expect(storage.leerUsuarioGuardado<Usuario>()?.permisos).toEqual(['caja:operar']);
  });

  it('consume una sola vez la pendencia guardada', () => {
    sesion.guardarPendencia('compra', { id: 1 });
    expect(sesion.tienePendencia('compra')).toBe(true);
    expect(sesion.consumirPendencia('otra')).toBeNull();
    expect(sesion.consumirPendencia('compra')?.datos).toEqual({ id: 1 });
    expect(sesion.tienePendencia()).toBe(false);
  });
});

describe('PermisosService.puede', () => {
  let permisos: PermisosService;
  const usuario = (permisosLista: string[] | undefined, roles: string[], rol = 'staff'): Usuario => ({ rol, roles, permisos: permisosLista });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    permisos = TestBed.inject(PermisosService);
  });

  it('ADM puede todo, incluso sin lista de permisos', () => {
    const adm = usuario(undefined, ['ADM'], 'admin');
    expect(permisos.puede('caja:cierre', adm)).toBe(true);
    expect(permisos.puede(['x', 'y:z'], adm)).toBe(true);
  });

  it('un permiso de grupo se cumple con cualquier acción del grupo', () => {
    const rec = usuario(['pedidos:leer'], ['REC']);
    expect(permisos.puede('pedidos', rec)).toBe(true);
    expect(permisos.puede('caja', rec)).toBe(false);
  });

  it('un permiso concreto exige el mismo texto, el comodín del grupo o *', () => {
    expect(permisos.puede('pedidos:convertir', usuario(['pedidos:convertir'], ['REC']))).toBe(true);
    expect(permisos.puede('pedidos:convertir', usuario(['pedidos:leer'], ['REC']))).toBe(false);
    expect(permisos.puede('pedidos:convertir', usuario(['pedidos:*'], ['REC']))).toBe(true);
    expect(permisos.puede('caja:cierre', usuario(['*'], ['CON']))).toBe(true);
  });

  it('con una lista basta cumplir una; sin permiso requerido pasa; sin sesión no', () => {
    const ent = usuario(['rutinas:leer'], ['ENT']);
    expect(permisos.puede(['clases', 'rutinas'], ent)).toBe(true);
    expect(permisos.puede(null, ent)).toBe(true);
    expect(permisos.puede('rutinas', null)).toBe(false);
  });

  it('si el servidor no envía permisos, solo ADM tiene acceso', () => {
    expect(permisos.puede('caja', usuario(undefined, ['REC']))).toBe(false);
  });
});

describe('TemaService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-bs-theme');
  });

  it('cambia el tema, lo aplica y guarda la preferencia', () => {
    const tema = TestBed.inject(TemaService);
    tema.establecer('oscuro');
    expect(tema.tema()).toBe('oscuro');
    expect(document.documentElement.getAttribute('data-bs-theme')).toBe('dark');
    expect(JSON.parse(localStorage.getItem(CLAVES.tema) as string)).toBe('oscuro');
    tema.alternar();
    expect(document.documentElement.getAttribute('data-bs-theme')).toBe('light');
    expect(JSON.parse(localStorage.getItem(CLAVES.tema) as string)).toBe('claro');
  });

  it('al iniciar usa lo guardado', () => {
    localStorage.setItem(CLAVES.tema, JSON.stringify('oscuro'));
    TestBed.resetTestingModule();
    expect(TestBed.inject(TemaService).tema()).toBe('oscuro');
  });
});

describe('MenuService', () => {
  it('los grupos y permisos salen de la referencia y cada rol ve solo lo suyo', () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    const storage = TestBed.inject(StorageService);
    storage.guardarTokenYUsuario('t', { rol: 'staff', roles: ['REC'], permisos: ['caja:operar', 'ventas:crear'] });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    const grupos = TestBed.inject(MenuService).visible();
    expect(grupos.map((g) => g.grupo)).toEqual(['Recepción', 'Comunicación']);
    expect(grupos[0].entradas.map((e) => e.texto)).toEqual(['Ventas en mostrador', 'Caja']);
  });

  it('tiene las 23 entradas del menú de la referencia y las rutas se resuelven', () => {
    expect(MENU_ADMIN).toHaveLength(23);
    expect(entradaDeRuta('/admin/productos')?.texto).toBe('Productos');
    expect(entradaDeRuta('/admin')?.texto).toBe('Dashboard');
    expect(entradaDeRuta('/admin/no-existe')).toBeNull();
  });
});
