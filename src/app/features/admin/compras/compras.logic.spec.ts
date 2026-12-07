import { cuerpoCatalogo, cuerpoOrden, cuerpoRecepcion, errorLineaRecepcion, errorRecepcion, erroresOrden, lineaDesdeCatalogo, lineasDeRecepcion, totalOrden } from './compras.logic';

const orden = {
  items: [
    { productoId: 'PF1', producto: 'Proteína', cantidad: 10, recibido: 4, costoUnit: 12.5 },
    { productoId: 'PF2', producto: 'Yogur', cantidad: 6, recibido: 0, costoUnit: 1.2 },
  ],
};

describe('compras.logic', () => {
  it('la recepción trae el pendiente por defecto', () => {
    const l = lineasDeRecepcion(orden, (id) => id === 'PF2');
    expect(l.map((x) => x.pendiente)).toEqual([6, 6]);
    expect(l.map((x) => x.cantidad)).toEqual([6, 6]);
    expect(l[1].caduca).toBe(true);
    expect(l[0].caduca).toBe(false);
  });

  it('la cantidad a recibir no puede pasar del pendiente', () => {
    const [l] = lineasDeRecepcion(orden);
    expect(errorLineaRecepcion({ ...l, cantidad: 7 })).toContain('6');
    expect(errorLineaRecepcion({ ...l, cantidad: 6 })).toBe('');
  });

  it('la caducidad es obligatoria solo en los productos que caducan', () => {
    const [a, b] = lineasDeRecepcion(orden, (id) => id === 'PF2');
    expect(errorLineaRecepcion({ ...a, cantidad: 2 })).toBe('');
    expect(errorLineaRecepcion({ ...b, cantidad: 2 })).toContain('caducidad');
    expect(errorLineaRecepcion({ ...b, cantidad: 2, fechaCaducidad: '2027-05-01' })).toBe('');
  });

  it('las líneas en 0 no se envían y el cuerpo coincide con el contrato', () => {
    const [a, b] = lineasDeRecepcion(orden, (id) => id === 'PF2');
    const cuerpo = cuerpoRecepcion([{ ...a, cantidad: 0 }, { ...b, cantidad: 3, fechaCaducidad: '2027-05-01', numFabricante: ' L9 ' }], ' llegó completo ');
    expect(cuerpo).toEqual({ items: [{ productoId: 'PF2', cantidad: 3, costoUnit: 1.2, fechaCaducidad: '2027-05-01', numFabricante: 'L9' }], observacion: 'llegó completo' });
    expect(errorRecepcion([{ ...a, cantidad: 0 }, { ...b, cantidad: 0 }])).toContain('al menos una');
  });

  it('una orden sin líneas no guarda', () => {
    expect(erroresOrden([]).general).toBeTruthy();
  });

  it('el costo de la línea sale del catálogo y la cantidad respeta el mínimo', () => {
    const linea = lineaDesdeCatalogo({ productoId: 7, nombre: 'Barra', codigo: 'PF7', costoUnit: '0.8', cantidadMinima: 12 });
    expect(linea.costoUnit).toBe(0.8);
    expect(linea.cantidad).toBe(12);
    expect(erroresOrden([{ ...linea, cantidad: 5 }]).lineas['7']).toContain('12');
    expect(erroresOrden([linea]).lineas).toEqual({});
    expect(totalOrden([linea])).toBeCloseTo(9.6);
    expect(cuerpoOrden('3', '', [linea])).toEqual({ proveedorId: '3', items: [{ productoId: '7', cantidad: 12 }] });
  });

  it('arma el cuerpo del catálogo', () => {
    expect(cuerpoCatalogo({ costoUnit: '2.5', codigoProveedor: ' X1 ', cantidadMinima: '' }, 'A')).toEqual({ costoUnit: 2.5, codigoProveedor: 'X1', estado: 'A' });
  });
});
