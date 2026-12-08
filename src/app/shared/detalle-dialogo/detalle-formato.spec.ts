import {
  columnasUtiles, esCampoOculto, formatearValor, formatoFecha, formatoMonto, resumenArreglo, SeccionDetalle, seccionesDeDetalle,
} from './detalle-formato';

const inscripcion = {
  id: 15,
  _v: 0,
  clienteId: 7,
  membresiaId: 3,
  estado: 'A',
  canal: 'W',
  total: '45.5',
  fechaInicio: '2026-12-01',
  createdAt: '2026-12-01T15:30:00.000Z',
  pagaIva: 'S',
  observacion: null,
  cliente: { id: 7, nombre: 'Cliente', apellido: 'Navidad', cedula: '1712345678' },
  pagos: [
    { id: 1, inscripcionId: 15, metodoPago: 'EF', monto: 20, fecha: '2026-12-01' },
    { id: 2, inscripcionId: 15, metodoPago: 'NC', monto: 25.5, fecha: '2026-12-02' },
  ],
  integrantes: [],
};

describe('Secciones del diálogo de detalle', () => {
  const secciones = seccionesDeDetalle(inscripcion);
  const porTitulo = (t: string): SeccionDetalle | undefined => secciones.find((s) => s.titulo === t);

  it('arma Datos generales, una tarjeta por objeto y una sección por arreglo con contador', () => {
    expect(secciones.map((s) => s.titulo)).toEqual(['Datos generales', 'Cliente', 'Pagos (2)', 'Integrantes (0)']);
  });

  it('el id principal va como N.º y se ocultan claves foráneas y campos con «_»', () => {
    const generales = porTitulo('Datos generales');
    if (generales?.tipo !== 'campos') throw new Error('sin datos generales');
    const etiquetas = generales.campos.map((c) => c.etiqueta);
    expect(etiquetas[0]).toBe('N.º');
    expect(etiquetas).not.toContain('Cliente');
    expect(etiquetas).not.toContain('Plan');
    expect(etiquetas.some((e) => e.startsWith('_') || e === 'V')).toBe(false);
    expect(generales.campos.find((c) => c.etiqueta === 'Observación')?.texto).toBe('—');
  });

  it('los objetos anidados no llevan prefijo ni su id', () => {
    const cliente = porTitulo('Cliente');
    if (cliente?.tipo !== 'campos') throw new Error('sin cliente');
    expect(cliente.tarjeta).toBe(true);
    expect(cliente.campos.map((c) => c.etiqueta)).toEqual(['Nombre', 'Apellido', 'Cédula']);
  });

  it('los arreglos de objetos son tablas con montos y textos legibles', () => {
    const pagos = porTitulo('Pagos (2)');
    if (pagos?.tipo !== 'tabla') throw new Error('sin tabla');
    expect(pagos.columnas.map((c) => c.etiqueta)).toEqual(['N.º', 'Método de pago', 'Monto', 'Fecha']);
    expect(pagos.columnas[2].monto).toBe(true);
    expect(pagos.filas[1].map((c) => c.texto)).toEqual(['2', 'Nota de crédito', '$25.50', '02/12/2026']);
  });

  it('un arreglo vacío queda sin elementos (Sin registros)', () => {
    const vacio = porTitulo('Integrantes (0)');
    expect(vacio).toEqual({ tipo: 'lista', titulo: 'Integrantes (0)', texto: '' });
  });

  it('los arreglos anidados en una fila se resumen como texto', () => {
    const [sec] = seccionesDeDetalle({
      inscripciones: [{ id: 1, integrantes: [{ nombre: 'Cliente', apellido: 'Navidad', esTitular: 'S' }, { nombre: 'Navidad', apellido: 'Cliente', esTitular: 'N' }] }],
    });
    if (sec.tipo !== 'tabla') throw new Error('sin tabla');
    expect(sec.filas[0][1].texto).toBe('Cliente Navidad (titular), Navidad Cliente');
  });

  it('los arreglos de valores simples se listan', () => {
    expect(seccionesDeDetalle({ permisos: ['ventas', 'compras'] })).toEqual([{ tipo: 'lista', titulo: 'Permisos (2)', texto: 'ventas, compras' }]);
  });

  it('sin datos no hay secciones', () => {
    expect(seccionesDeDetalle(null)).toEqual([]);
  });
});

describe('Formatos del detalle', () => {
  it('montos con dos decimales', () => {
    expect(formatoMonto(0)).toBe('$0.00');
    expect(formatoMonto(1234.5)).toBe('$1,234.50');
    expect(formatoMonto(-5)).toBe('-$5.00');
    expect(formatearValor('subtotal', '10')).toEqual({ texto: '$10.00', monto: true });
    expect(formatearValor('valorPagado', 3)).toMatchObject({ texto: '$3.00', monto: true });
    expect(formatearValor('ingresosRestantes', 4)).toMatchObject({ monto: true });
    expect(formatearValor('numIngresos', 4)).toEqual({ texto: '4' });
  });

  it('fechas sin hora y con hora en Guayaquil', () => {
    expect(formatoFecha('2026-12-07')).toBe('07/12/2026');
    expect(formatoFecha('2026-12-07T03:15:00.000Z')).toBe('06/12/2026 22:15');
    expect(formatoFecha('Lunes')).toBe('Lunes');
    expect(formatearValor('fechaFin', '2027-01-31')).toEqual({ texto: '31/01/2027' });
  });

  it('códigos legibles y estados con insignia', () => {
    expect(formatearValor('metodoPago', 'EF').texto).toBe('Efectivo');
    expect(formatearValor('metodoPago', 'TR').texto).toBe('Transferencia');
    expect(formatearValor('canal', 'L').texto).toBe('Local');
    expect(formatearValor('incluyeRutina', 'N').texto).toBe('No');
    expect(formatearValor('activoWeb', true).texto).toBe('Sí');
    expect(formatearValor('nombre', '').texto).toBe('—');
    expect(formatearValor('estado', 'A').insignia).toMatchObject({ texto: 'Activo', variante: 'exito' });
    expect(formatearValor('estado', 'E', { estadoNombre: 'Emitida' }).insignia?.texto).toBe('Emitida');
  });

  it('oculta campos técnicos y duplicados', () => {
    expect(esCampoOculto('_id')).toBe(true);
    expect(esCampoOculto('clienteId')).toBe(true);
    expect(esCampoOculto('id')).toBe(false);
    expect(esCampoOculto('estadoNombre', { estado: 'E' })).toBe(true);
    expect(esCampoOculto('clienteNombre', { cliente: { nombre: 'x' } })).toBe(false);
  });

  it('limita las columnas a 6 y deja las de auditoría al final', () => {
    const fila = { id: 1, a: 1, b: 2, c: 3, createdAt: 'x', d: 4, e: 5, f: 6, vacia: null };
    expect(columnasUtiles([fila])).toEqual(['id', 'a', 'b', 'c', 'd', 'e']);
  });

  it('resume arreglos vacíos con guion', () => {
    expect(resumenArreglo([])).toBe('—');
  });
});
