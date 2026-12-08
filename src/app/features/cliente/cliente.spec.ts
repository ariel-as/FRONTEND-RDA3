import { TestBed } from '@angular/core/testing';
import { CarritoService } from '../../core/services/carrito.service';
import { PedidoService } from '../../core/services/pedido.service';
import { proveedoresHttp } from '../../core/testing/ayudas';
import { destinoSeguro } from './login/login';
import { datosPerfil, diasDeRutina } from './mi-cuenta/mi-cuenta';

describe('destinoSeguro', () => {
  it('con pendencia de checkout va al checkout', () => expect(destinoSeguro('/cliente/mis-pedidos', true)).toBe('/checkout'));
  it('usa ?volver= si es una ruta interna', () => expect(destinoSeguro('/cliente/mis-pedidos', false)).toBe('/cliente/mis-pedidos'));
  it('rechaza destinos externos', () => {
    expect(destinoSeguro('//malo.com', false)).toBe('/');
    expect(destinoSeguro('https://malo.com', false)).toBe('/');
    expect(destinoSeguro(null, false)).toBe('/');
  });
});

describe('datosPerfil', () => {
  it('usa el login como correo y el clienteId como cédula si /auth/me no trae correo ni cédula', () => {
    expect(datosPerfil({ login: 'ana@correo.ec', clienteId: '1710034065', nombre: 'Ana' })).toEqual({ correo: 'ana@correo.ec', telefono: '-', cedula: '1710034065' });
  });
  it('prefiere correo y cédula explícitos, y muestra «-» sin usuario', () => {
    expect(datosPerfil({ correo: 'a@b.ec', login: 'otro@b.ec', cedula: '1', clienteId: '2', telefono: '0991234567' })).toEqual({ correo: 'a@b.ec', telefono: '0991234567', cedula: '1' });
    expect(datosPerfil(null)).toEqual({ correo: '-', telefono: '-', cedula: '-' });
  });
});

describe('diasDeRutina', () => {
  it('separa el texto por día y los ordena', () => {
    const dias = diasDeRutina({ detalle: 'Miércoles: Piernas\n- Sentadilla\nLunes: Pecho' });
    expect(dias.map((d) => d.dia)).toEqual(['Lunes', 'Miércoles']);
    expect(dias[1].detalle).toBe('Piernas\nSentadilla');
  });
});

describe('PedidoService.ajustarPorConflicto', () => {
  it('ajusta o quita líneas según el stock que informa el servidor', () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    const carrito = TestBed.inject(CarritoService);
    carrito.agregar({ id: 'A', nombre: 'A', precio: 1, stock: 10 }, 5);
    carrito.agregar({ id: 'B', nombre: 'B', precio: 1, stock: 10 }, 2);
    const ajustes = TestBed.inject(PedidoService).ajustarPorConflicto([{ productoId: 'A', disponible: 3 }, { productoId: 'B', disponible: 0 }]);
    expect(ajustes).toEqual([{ productoId: 'A', nombre: 'A', disponible: 3 }, { productoId: 'B', nombre: 'B', disponible: 0 }]);
    expect(carrito.lineas().map((l) => [l.id, l.cantidad, l.stock])).toEqual([['A', 3, 3]]);
  });
});
