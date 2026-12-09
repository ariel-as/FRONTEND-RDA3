import {
  conEmpaques, costoPorEmpaque, costoPorUnidad, cuerpoCatalogo, cuerpoOrden, cuerpoRecepcion, equivalenteEmpaques, errorLineaRecepcion, errorRecepcion, erroresOrden,
  etiquetaEmpaques, lineaDesdeCatalogo, lineasDeRecepcion, ordenConEmpaques, resumenEmpaques, totalOrden,
} from './compras.logic';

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

describe('compras por empaque', () => {
  const base = { productoId: 'AG1', nombre: 'Agua', codigo: 'AG1', costoUnit: 0.5 };
  const paquete = { ...base, unidadesEmpaque: 24, nombreEmpaque: 'Paquete', permiteSueltas: 'N' };

  it('con factor 1 la línea y los cuerpos enviados son los de siempre', () => {
    const antes = lineaDesdeCatalogo(base);
    const linea = lineaDesdeCatalogo({ ...base, unidadesEmpaque: 1, nombreEmpaque: null, permiteSueltas: 'N' });
    expect(linea).toEqual(antes);
    expect(linea.empaque).toBeUndefined();
    expect(cuerpoOrden('3', '', [{ ...linea, cantidad: 7 }])).toStrictEqual({ proveedorId: '3', items: [{ productoId: 'AG1', cantidad: 7 }] });
    expect(cuerpoCatalogo({ costoUnit: 0.1234, unidadesEmpaque: 1 }, 'A', 1)).toStrictEqual({ costoUnit: 0.1234, estado: 'A' });
  });

  it('con factor 24, 2 empaques envían 48 y sin sueltas no hay campo', () => {
    const linea = conEmpaques(lineaDesdeCatalogo(paquete), { empaques: 2 });
    expect(linea.empaque?.permiteSueltas).toBe(false);
    expect(cuerpoOrden('3', '', [linea])).toEqual({ proveedorId: '3', items: [{ productoId: 'AG1', cantidad: 48 }] });
    expect(resumenEmpaques(linea)).toBe('2 paquetes = 48 unidades');
    expect(etiquetaEmpaques(linea.empaque!)).toBe('Paquetes');
    expect(totalOrden([linea])).toBe(24);
  });

  it('con sueltas, 2 empaques + 4 envían 52 y las sueltas no pasan del factor − 1', () => {
    const linea = conEmpaques(lineaDesdeCatalogo({ ...paquete, permiteSueltas: 'S' }), { empaques: 2, sueltas: 4 });
    expect(cuerpoOrden('3', '', [linea])).toEqual({ proveedorId: '3', items: [{ productoId: 'AG1', cantidad: 52 }] });
    expect(resumenEmpaques(linea)).toBe('2 paquetes + 4 sueltas = 52 unidades');
    expect(erroresOrden([linea]).lineas).toEqual({});
    expect(erroresOrden([conEmpaques(linea, { sueltas: 24 })]).lineas['AG1']).toContain('0 a 23');
    expect(erroresOrden([conEmpaques(linea, { empaques: 1.5 })]).lineas['AG1']).toContain('paquetes');
    expect(erroresOrden([conEmpaques(linea, { empaques: 0, sueltas: 0 })]).lineas['AG1']).toBeTruthy();
  });

  it('el detalle y la recepción muestran el equivalente', () => {
    const empaque = { unidades: 24, nombre: 'Cajas', permiteSueltas: true };
    expect(equivalenteEmpaques(52, empaque)).toBe('(2 cajas de 24 + 4 sueltas)');
    expect(equivalenteEmpaques(25, empaque)).toBe('(1 caja de 24 + 1 suelta)');
    expect(equivalenteEmpaques(52, undefined)).toBe('');
    const item = { productoId: 'AG1', cantidad: 52, unidadesEmpaque: 24, nombreEmpaque: 'Paquete', permiteSueltas: 'S' };
    expect(ordenConEmpaques({ items: [item] })).toEqual({ items: [{ productoId: 'AG1', cantidad: '52 (2 paquetes de 24 + 4 sueltas)' }] });
    expect(ordenConEmpaques({ items: [{ ...item, unidadesEmpaque: 1 }] })).toEqual({ items: [{ productoId: 'AG1', cantidad: 52 }] });
    expect(lineasDeRecepcion({ items: [item] })[0]).toMatchObject({ cantidad: 52, empaque: { unidades: 24 } });
    expect(lineasDeRecepcion({ items: [{ ...item, unidadesEmpaque: 1 }] })[0].empaque).toBeUndefined();
  });

  it('convierte el costo del empaque y lo envía al catálogo', () => {
    expect(costoPorEmpaque(0.8, 12)).toBe(9.6);
    expect(costoPorUnidad(9.6, 12)).toBe(0.8);
    expect(costoPorUnidad(10, 12)).toBeNull();
    expect(cuerpoCatalogo({ costoUnit: 0.8, unidadesEmpaque: 12, nombreEmpaque: ' Caja ', permiteSueltas: true }, 'A')).toEqual({ costoUnit: 0.8, estado: 'A', unidadesEmpaque: 12, nombreEmpaque: 'Caja', permiteSueltas: 'S' });
    expect(cuerpoCatalogo({ costoUnit: 0.8, unidadesEmpaque: 1 }, 'A', 12)).toMatchObject({ unidadesEmpaque: 1, nombreEmpaque: null, permiteSueltas: 'N' });
  });
});
