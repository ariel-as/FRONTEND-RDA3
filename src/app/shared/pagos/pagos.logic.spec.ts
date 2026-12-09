import { EstadoPagos, armarPagos, cubreNota, diferencia, montoNotaSugerido, textoEstado, totalDesdeError, validar, vueltoCentavos } from './pagos.logic';

const base: EstadoPagos = { total: 10, metodo: 'EF', montoEf: '10.00', montoTr: '', referencia: '', nota: null, montoNc: '' };

describe('pagos.logic', () => {
  it('efectivo exacto cuadra y se envía un solo pago', () => {
    expect(diferencia(base)).toBe(0);
    expect(validar(base)).toBeNull();
    expect(armarPagos(base)).toEqual([{ metodoPago: 'EF', monto: 10 }]);
  });

  it('la nota de crédito que cubre todo no pide efectivo', () => {
    const e: EstadoPagos = { ...base, montoEf: '', nota: { id: 7, saldo: 25 }, montoNc: montoNotaSugerido({ id: 7, saldo: 25 }, 10) };
    expect(e.montoNc).toBe('10.00');
    expect(cubreNota(e)).toBe(true);
    expect(validar(e)).toBeNull();
    expect(armarPagos(e)).toEqual([{ metodoPago: 'NC', notaCreditoId: 7, monto: 10 }]);
  });

  it('la nota parcial pide el resto en efectivo', () => {
    const e: EstadoPagos = { ...base, montoEf: '', nota: { id: 3, saldo: 4 }, montoNc: '4.00' };
    expect(montoNotaSugerido({ id: 3, saldo: 4 }, 10)).toBe('4.00');
    expect(cubreNota(e)).toBe(false);
    expect(validar(e)?.campo).toBe('ef');
    expect(armarPagos({ ...e, montoEf: '6.00' })).toEqual([
      { metodoPago: 'NC', notaCreditoId: 3, monto: 4 },
      { metodoPago: 'EF', monto: 6 },
    ]);
  });

  it('el pago mixto suma el total y exige referencia', () => {
    const e: EstadoPagos = { ...base, metodo: 'AM', montoEf: '4.00', montoTr: '6.00', referencia: '' };
    expect(diferencia(e)).toBe(0);
    expect(validar(e)?.campo).toBe('ref');
    const ok = { ...e, referencia: 'AB-1234' };
    expect(validar(ok)).toBeNull();
    expect(armarPagos(ok)).toEqual([
      { metodoPago: 'EF', monto: 4 },
      { metodoPago: 'TR', monto: 6, referencia: 'AB-1234' },
    ]);
  });

  it('rechaza referencias fuera del patrón y montos que no cuadran', () => {
    expect(validar({ ...base, metodo: 'TR', montoTr: '10.00', referencia: 'ab' })?.campo).toBe('ref');
    expect(validar({ ...base, montoEf: '9.00' })?.mensaje).toContain('Falta $1.00');
    expect(validar({ ...base, montoEf: '11.00' })?.mensaje).toContain('Sobran $1.00');
    expect(textoEstado(0).tipo).toBe('exito');
  });

  it('toma el total que indica el servidor', () => {
    expect(totalDesdeError('El pago debe ser exactamente el total: 12.50. Recibido 10.00')).toBe(12.5);
    expect(totalDesdeError('Otro error')).toBeNull();
  });
});

describe('vuelto del efectivo', () => {
  it('es lo recibido menos lo que se cobra, solo si lo supera', () => {
    expect(vueltoCentavos('20', '13.50')).toBe(650);
    expect(vueltoCentavos('13.50', '13.50')).toBe(0);
    expect(vueltoCentavos('10', '13.50')).toBe(0);
    expect(vueltoCentavos('', '13.50')).toBe(0);
    expect(vueltoCentavos('20', '')).toBe(0);
  });
});
