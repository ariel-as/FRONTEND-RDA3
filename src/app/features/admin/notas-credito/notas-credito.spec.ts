import { cuerpoDevolucion, errorDevolucion, lineasDevolvibles, puedeAnularse } from './notas-credito.logic';

const venta = { lineas: [{ productoId: 'A', nombre: 'Agua', cantidad: 5 }, { productoId: 'B', nombre: 'Barra', cantidad: 2 }] };

describe('notas-credito.logic', () => {
  it('descuenta lo ya devuelto', () => {
    const l = lineasDevolvibles(venta, { A: 3 });
    expect(l.map((x) => x.disponible)).toEqual([2, 2]);
  });
  it('valida tope, al menos una línea y motivo', () => {
    const l = lineasDevolvibles(venta, {});
    expect(errorDevolucion(l, { 'cantidad-0': 6, motivo: 'roto' })).toContain('máximo 5');
    expect(errorDevolucion(l, { 'cantidad-0': 0, 'cantidad-1': 0, motivo: 'roto' })).toContain('al menos un');
    expect(errorDevolucion(l, { 'cantidad-0': 1, motivo: 'x' })).toContain('motivo');
    expect(errorDevolucion(l, { 'cantidad-0': 1, motivo: 'roto' })).toBeNull();
  });
  it('el cuerpo solo lleva las líneas con cantidad', () => {
    const l = lineasDevolvibles(venta, {});
    expect(cuerpoDevolucion(l, { 'cantidad-0': 0, 'cantidad-1': 2, 'destino-1': 'D', motivo: ' roto ' })).toEqual({ motivo: 'roto', items: [{ productoId: 'B', cantidad: 2, destino: 'D' }] });
  });
  it('solo se anulan notas emitidas sin uso', () => {
    expect(puedeAnularse({ estado: 'E', total: 10, saldo: 10 })).toBe(true);
    expect(puedeAnularse({ estado: 'E', total: 10, saldo: 4 })).toBe(false);
    expect(puedeAnularse({ estado: 'X', total: 10, saldo: 10 })).toBe(false);
  });
});
