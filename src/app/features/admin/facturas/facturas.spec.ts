import { clientePendiente, estadoFacturaTexto, numeroPendiente, origenPendiente, tipoPendiente } from './facturas.logic';

describe('facturas.logic', () => {
  it('distingue venta e inscripción pendientes y arma el origen', () => {
    expect(tipoPendiente({ tipo: 'venta' })).toBe('Venta');
    expect(tipoPendiente({ tipo: 'inscripcion' })).toBe('Inscripción');
    expect(origenPendiente({ tipo: 'venta', numero: 5 })).toEqual({ ventaId: '5' });
    expect(origenPendiente({ tipo: 'inscripcion', id: 8 })).toEqual({ inscripcionId: '8' });
    expect(numeroPendiente({ numeroOperacion: 3 })).toBe('3');
  });
  it('cliente de un pendiente', () => {
    expect(clientePendiente({ cliente: { nombre: 'Ana' } })).toBe('Ana');
    expect(clientePendiente({ clienteId: '123' })).toBe('123');
  });
  it('estado legible de la factura', () => {
    expect(estadoFacturaTexto({ estado: 'A' })).toBe('Anulada');
    expect(estadoFacturaTexto({ numComprobante: '001', claveAcceso: 'x' })).toBe('Emitida');
    expect(estadoFacturaTexto({})).toBe('Pendiente de número');
  });
});
