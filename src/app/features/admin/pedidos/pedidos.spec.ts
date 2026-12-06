import { accionesDePedido, unidadesDePedido, ventaIdDe } from './pedidos.logic';

describe('pedidos web', () => {
  it('cada estado ofrece sus acciones y solo a quien gestiona', () => {
    expect(accionesDePedido({ estado: 'P', metodoPago: 'TR' }, true)).toEqual(['reportar', 'cancelar']);
    expect(accionesDePedido({ estado: 'P', metodoPago: 'EF' }, true)).toEqual(['convertir', 'cancelar']);
    expect(accionesDePedido({ estado: 'R', metodoPago: 'TR' }, true)).toEqual(['convertir', 'cancelar']);
    expect(accionesDePedido({ estado: 'C' }, true)).toEqual(['entregar']);
    expect(accionesDePedido({ estado: 'E' }, true)).toEqual([]);
    expect(accionesDePedido({ estado: 'X' }, true)).toEqual([]);
    expect(accionesDePedido({ estado: 'P', metodoPago: 'EF' }, false)).toEqual([]);
  });

  it('encuentra la venta creada al convertir', () => {
    expect(ventaIdDe({ data: { ventaId: 12 } })).toBe(12);
    expect(ventaIdDe({ venta: { id: 5 } })).toBe(5);
    expect(ventaIdDe({ data: { ventas: { id: 8 } } })).toBe(8);
    expect(ventaIdDe({ data: {} })).toBeNull();
  });

  it('cuenta las unidades del pedido', () => {
    expect(unidadesDePedido({ detalles: [{ cantidad: 2 }, { cantidad: '3' }] })).toBe(5);
    expect(unidadesDePedido({})).toBe(0);
  });
});
