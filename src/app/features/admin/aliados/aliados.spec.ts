import { cuerpoCobro, errorCobro, errorFiltrosComision, estadoComision, filasComisiones, metodoTexto, nombreAliado } from './aliados.logic';

describe('aliados.logic', () => {
  it('aplana la respuesta agrupada por aliado en una fila por periodo', () => {
    const r = {
      desde: '2026-01-01', hasta: '2026-12-07',
      aliados: [{ cedula: '1700000043', nombre: 'Nutri', pagados: [{ id: 2, fechaDesde: '2026-12-07', fechaHasta: '2026-12-07', monto: 0.01, metodoPago: 'EF', fechaCobro: '2026-12-08' }], pendientes: [{ desde: '2026-01-01', hasta: '2026-01-31', montoSugerido: 50 }] }],
    };
    const filas = filasComisiones(r);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({ cedula: '1700000043', nombre: 'Nutri', monto: 0.01, estado: 'Pagado' });
    expect(filas[1]).toMatchObject({ fechaDesde: '2026-01-01', fechaHasta: '2026-01-31', monto: 50, estado: 'Pendiente' });
    expect(nombreAliado(filas[0])).toBe('Nutri');
    expect(filasComisiones({ data: [{ id: 1 }] })).toEqual([{ id: 1 }]);
  });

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
