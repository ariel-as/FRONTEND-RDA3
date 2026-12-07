import { cuerpoCobro, errorCobro, errorFiltrosComision, estadoComision, metodoTexto, nombreAliado } from './aliados.logic';

describe('aliados.logic', () => {
  it('textos de la comisión', () => {
    expect(nombreAliado({ aliado: { nombre: 'Nutri' } })).toBe('Nutri');
    expect(metodoTexto({ metodoPago: 'TR', referencia: 'A1' })).toBe('Transferencia A1');
    expect(metodoTexto({ metodoPagoId: 'EF' })).toBe('Efectivo');
    expect(estadoComision({ fechaCobro: '2026-01-01' })).toBe('Pagado');
    expect(estadoComision({})).toBe('Pendiente');
  });
  it('cobro: validación y cuerpo', () => {
    expect(errorCobro({ fechaDesde: '2026-02-01', fechaHasta: '2026-01-01' })).toContain('anterior');
    expect(errorCobro({ metodoPago: 'TR', referencia: ' ' })).toContain('referencia');
    expect(errorCobro({ metodoPago: 'EF' })).toBeNull();
    expect(cuerpoCobro({ fechaDesde: 'a', fechaHasta: 'b', monto: '5.5', metodoPago: 'EF', referencia: '' })).toEqual({ fechaDesde: 'a', fechaHasta: 'b', monto: 5.5, metodoPago: 'EF' });
    expect(errorFiltrosComision('', '', '12')).toContain('10');
  });
});
