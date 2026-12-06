import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { proveedoresHttp } from '../testing/ayudas';
import { CANTIDAD_MAXIMA, CarritoService } from './carrito.service';
import { CLAVES, StorageService } from './storage.service';

const producto = (extra = {}) => ({ id: 'PF0001', nombre: 'Whey', precio: 10, porcentajeIva: 15, stock: 50, ...extra });
const plan = { id: 'MI1', nombre: 'Plan Mensual', precio: 30, tipo: 'plan' };

describe('CarritoService', () => {
  let carrito: CarritoService;
  let storage: StorageService;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    carrito = TestBed.inject(CarritoService);
    storage = TestBed.inject(StorageService);
  });

  it('un producto no pasa de 20 unidades', () => {
    carrito.agregar(producto(), 15);
    carrito.agregar(producto(), 15);
    expect(carrito.obtener()[0].cantidad).toBe(CANTIDAD_MAXIMA);
    carrito.cambiar('PF0001', 99);
    expect(carrito.obtener()[0].cantidad).toBe(20);
  });

  it('un plan se agrega una sola vez', () => {
    carrito.agregar(plan, 1);
    carrito.agregar(plan, 1);
    carrito.agregar(plan, 5);
    expect(carrito.obtener()).toHaveLength(1);
    expect(carrito.obtener()[0].cantidad).toBe(1);
  });

  it('la cantidad se limita por el stock vendible', () => {
    carrito.agregar(producto({ stock: 3 }), 10);
    expect(carrito.obtener()[0].cantidad).toBe(3);
    carrito.cambiar('PF0001', 8);
    expect(carrito.obtener()[0].cantidad).toBe(3);
  });

  it('un producto sin stock o no disponible no entra al carrito', () => {
    carrito.agregar(producto({ stock: 0 }), 1);
    carrito.agregar(producto({ id: 'PF0002', disponible: false }), 1);
    expect(carrito.lineas()).toHaveLength(0);
  });

  it('calcula contador, subtotal, IVA y total', () => {
    carrito.agregar(producto({ precio: 11.5 }), 2);
    carrito.agregar(plan, 1);
    expect(carrito.cantidad()).toBe(3);
    expect(carrito.subtotal()).toBeCloseTo(53);
    expect(carrito.total()).toBeCloseTo(53);
    // 23 con IVA 15 % incluido: 23 - 23 / 1,15 = 3
    expect(carrito.iva()).toBeCloseTo(3);
  });

  it('cambiar a 0 quita la línea y vaciar deja el carrito sin nada', () => {
    carrito.agregar(producto(), 2);
    carrito.cambiar('PF0001', 0);
    expect(carrito.lineas()).toHaveLength(0);
    carrito.agregar(producto(), 1);
    carrito.vaciar();
    expect(storage.leerLocal(CLAVES.carrito, null)).toEqual([]);
  });

  it('guarda en la clave `carrito` y la recupera al recargar', () => {
    carrito.agregar(producto(), 2);
    expect(storage.leerLocal<unknown[]>(CLAVES.carrito, [])).toHaveLength(1);
    localStorage.setItem(CLAVES.carrito, JSON.stringify([{ id: 'X', nombre: 'X', precio: 1, tipo: 'producto', cantidad: 4 }]));
    carrito.recargar();
    expect(carrito.cantidad()).toBe(4);
  });
});

describe('Checkout: ir a pagar', () => {
  let carrito: CarritoService;
  let router: Router;
  let storage: StorageService;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    carrito = TestBed.inject(CarritoService);
    router = TestBed.inject(Router);
    storage = TestBed.inject(StorageService);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  it('con el carrito vacío no navega', async () => {
    expect(await carrito.irAPagar()).toBe('vacio');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('sin sesión guarda la pendencia y redirige al login con ?volver=/checkout', async () => {
    carrito.agregar(producto(), 1);
    expect(await carrito.irAPagar()).toBe('login');
    expect(storage.leerSesion<{ clave: string }>(CLAVES.sesionPendiente, { clave: '' }).clave).toBe('checkout');
    expect(router.navigate).toHaveBeenCalledWith(['/cliente/login'], { queryParams: { volver: '/checkout' } });
  });

  it('con sesión va directo al checkout', async () => {
    // La sesión se lee al crear SesionService: se guarda antes de volver a crear los servicios.
    storage.guardarTokenYUsuario('tok', { id: 1, rol: 'user' });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    carrito = TestBed.inject(CarritoService);
    jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    router = TestBed.inject(Router);
    carrito.agregar(producto(), 1);
    expect(await carrito.irAPagar()).toBe('checkout');
    expect(router.navigate).toHaveBeenCalledWith(['/checkout']);
  });
});
