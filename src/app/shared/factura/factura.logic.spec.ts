import { idsDePendientes, ivaFactura, lineasFactura, numeroFactura, subtotalFactura } from './factura.logic';

describe('factura.logic', () => {
  it('toma el número de la factura de los campos conocidos', () => {
    expect(numeroFactura({ numFactura: '001-002-000000015', id: 4 })).toBe('001-002-000000015');
    expect(numeroFactura({ id: 4 })).toBe('4');
  });

  it('arma las líneas de una venta y de una inscripción', () => {
    const f = { venta: { detalles: [{ producto: { nombre: 'Proteína' }, cantidad: 2, precioUnitario: 10, descuento: 1 }] }, inscripcion: { id: 9, membresia: { nombre: 'Mensual' }, total: 30 } };
    const lineas = lineasFactura(f);
    expect(lineas).toHaveLength(2);
    expect(lineas[0]).toMatchObject({ descripcion: 'Proteína', cantidad: 2, subtotal: 19 });
    expect(lineas[1]).toMatchObject({ descripcion: 'Mensual', subtotal: 30 });
    expect(subtotalFactura({}, lineas)).toBe(49);
    expect(ivaFactura({ valorIva: '5.5' })).toBe(5.5);
  });

  it('marca qué operaciones siguen sin factura', () => {
    const ids = idsDePendientes([{ tipo: 'venta', numero: 3 }, { tipo: 'inscripcion', id: 8 }]);
    expect(ids.has('venta:3')).toBe(true);
    expect(ids.has('inscripcion:8')).toBe(true);
  });
});
