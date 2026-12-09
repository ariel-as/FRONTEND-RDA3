import { resolverEstado } from '../../../shared/estados';
import { cantidadConSigno, movimientoVista, coincideEstado, cuerpoAjuste, cuerpoEntrada, errorAjuste, esFefo, estadoParaServidor, nombreMovimiento, puedeDarseDeBaja, tipoInventarioTexto } from './inventario.logic';

describe('inventario.logic', () => {
  it('la insignia de lote distingue los dos casos de C', () => {
    const pendiente = resolverEstado('lote', 'C', { cantidadDisponible: 4 }).texto;
    const baja = resolverEstado('lote', 'C', { cantidadDisponible: 0 }).texto;
    expect(pendiente).toBe('Caducado – pendiente de baja');
    expect(baja).toBe('Caducado – dado de baja');
    expect(pendiente).not.toBe(baja);
    expect(resolverEstado('lote', 'A').texto).toBe('Agotado');
  });

  it('el filtro de estado separa C en pendiente y dado de baja', () => {
    const conUnidades = { estado: 'C', cantidadDisponible: 3 };
    const sinUnidades = { estado: 'C', cantidadDisponible: 0 };
    expect(coincideEstado(conUnidades, 'CP')).toBe(true);
    expect(coincideEstado(sinUnidades, 'CP')).toBe(false);
    expect(coincideEstado(sinUnidades, 'CB')).toBe(true);
    expect(coincideEstado(conUnidades, 'CB')).toBe(false);
    expect(estadoParaServidor('CP')).toBe('C');
    expect(estadoParaServidor('D')).toBe('D');
  });

  it('solo se da de baja un lote caducado con unidades', () => {
    expect(puedeDarseDeBaja({ fechaCaducidad: '2020-01-01', cantidadDisponible: 2 }, '2026-01-01')).toBe(true);
    expect(puedeDarseDeBaja({ fechaCaducidad: '2020-01-01', cantidadDisponible: 0 }, '2026-01-01')).toBe(false);
    expect(puedeDarseDeBaja({ fechaCaducidad: '2030-01-01', cantidadDisponible: 2 }, '2026-01-01')).toBe(false);
  });

  it('los movimientos del kárdex tienen nombre legible', () => {
    expect(nombreMovimiento('DPR')).toBe('Devolución a proveedor');
    expect(nombreMovimiento('CAD')).toBe('Baja por caducidad');
  });

  it('el ajuste sin motivo no se envía', () => {
    expect(errorAjuste({ productoId: '1', cantidad: -2, observacion: '  ' }, undefined, '2026-01-01')?.campo).toBe('observacion');
    expect(errorAjuste({ productoId: '1', cantidad: 0, observacion: 'x' }, undefined, '2026-01-01')?.campo).toBe('cantidad');
    expect(errorAjuste({ productoId: '1', cantidad: -2, observacion: 'dañado' }, undefined, '2026-01-01')).toBeNull();
  });

  it('el ajuste positivo de un producto que caduca pide fecha futura', () => {
    const fefo = { controlaCaducidad: 'S' };
    expect(errorAjuste({ productoId: '1', cantidad: 3, observacion: 'bonificación' }, fefo, '2026-01-01')?.campo).toBe('fechaCaducidad');
    expect(errorAjuste({ productoId: '1', cantidad: 3, observacion: 'b', fechaCaducidad: '2025-01-01' }, fefo, '2026-01-01')?.campo).toBe('fechaCaducidad');
    expect(errorAjuste({ productoId: '1', cantidad: 3, observacion: 'b', fechaCaducidad: '2027-01-01' }, fefo, '2026-01-01')).toBeNull();
  });

  it('arma los cuerpos del contrato', () => {
    expect(cuerpoAjuste({ productoId: '1', cantidad: '-2', observacion: ' roto ' }, undefined)).toEqual({ productoId: '1', cantidad: -2, observacion: 'roto' });
    expect(cuerpoEntrada({ productoId: '1', cantidad: 5, costoUnit: 2, numFabricante: ' L1 ', observacion: '' })).toEqual({ productoId: '1', cantidad: 5, costoUnit: 2, numFabricante: 'L1' });
  });
  it('FEFO/FIFO lo decide primero el producto y luego el lote', () => {
    const lote = { productoId: '1', fechaCaducidad: '2027-01-01' };
    expect(esFefo(lote, { metodoSalida: 'F', controlaCaducidad: 'N' })).toBe(false);
    expect(esFefo({ productoId: '1' }, { metodoSalida: 'E' })).toBe(true);
    expect(esFefo({ productoId: '1' }, { controlaCaducidad: 'S' })).toBe(true);
    expect(esFefo({ ...lote, producto: { controlaCaducidad: 'N' } })).toBe(false);
    expect(esFefo(lote)).toBe(true);
    expect(tipoInventarioTexto({ productoId: '1' })).toContain('FIFO');
  });
});

describe('kárdex legible', () => {
  it('agrupa los movimientos en insignias con ícono', () => {
    expect(movimientoVista('COM').texto).toBe('Compra');
    expect(movimientoVista('DCL').texto).toBe('Devolución cliente');
    expect(movimientoVista('DPR').texto).toBe('Devolución proveedor');
    expect(['AJP', 'AJN', 'CAD'].map((c) => movimientoVista(c).texto)).toEqual(['Ajuste', 'Ajuste', 'Ajuste']);
    expect(movimientoVista('VEN').icono).toBeTruthy();
  });
  it('la cantidad lleva signo según el sentido', () => {
    expect(cantidadConSigno({ cantidad: 5, sentido: 'I' })).toEqual({ texto: '+5', sentido: 'entrada' });
    expect(cantidadConSigno({ cantidad: -3, sentido: 'E' })).toEqual({ texto: '\u22123', sentido: 'salida' });
    expect(cantidadConSigno({ cantidad: 2 }).sentido).toBe('neutro');
  });
});
