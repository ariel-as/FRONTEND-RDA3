import {
  MIN_BUSQUEDA,
  buscaSugerencias,
  cedulaAConsultar,
  cedulaEntrada,
  claseEntrada,
  clienteEntrada,
  duracion,
  filtrarHistorial,
  horaCorta,
  ingresoEntrada,
  paseConEntrada,
  planEntrada,
  salidaEntrada,
  sugerenciasClientes,
} from './entradas.logic';

describe('entradas.logic', () => {
  it('las sugerencias muestran «Nombre Apellido — cédula» y su valor es la cédula', () => {
    const op = sugerenciasClientes({ data: [{ cedula: '1712345678', nombre: 'Ana', apellido: 'Pérez' }, { cedula: '0102030405' }] });
    expect(op).toEqual([
      { valor: '1712345678', texto: 'Ana Pérez — 1712345678' },
      { valor: '0102030405', texto: '0102030405' },
    ]);
  });

  it('solo busca sugerencias desde 3 caracteres', () => {
    expect(MIN_BUSQUEDA).toBe(3);
    expect(buscaSugerencias('an')).toBe(false);
    expect(buscaSugerencias('  an ')).toBe(false);
    expect(buscaSugerencias('ana')).toBe(true);
  });

  it('consulta la cédula elegida o, si no hay, la escrita', () => {
    expect(cedulaAConsultar('1712345678', 'ana')).toBe('1712345678');
    expect(cedulaAConsultar('', ' 0102030405 ')).toBe('0102030405');
  });

  it('lee cliente, cédula, plan y clase de una entrada', () => {
    const e = { clienteId: '1712345678', cliente: { nombre: 'Ana', apellido: 'Pérez' }, plan: 'Mensual', inscripcionId: 7, clase: { nombre: 'Spinning' } };
    expect(clienteEntrada(e)).toBe('Ana Pérez');
    expect(cedulaEntrada(e)).toBe('1712345678');
    expect(planEntrada(e)).toBe('Mensual (#7)');
    expect(claseEntrada(e)).toBe('Spinning');
    expect(clienteEntrada({ clienteId: '0102030405' })).toBe('0102030405');
    expect(planEntrada({ inscripcionId: 3 })).toBe('Inscripción #3');
    expect(planEntrada({})).toBe('Pase diario');
    expect(claseEntrada({ claseId: 4 })).toBe('Clase 4');
    expect(claseEntrada({})).toBe('');
  });

  it('horas y duración', () => {
    expect(horaCorta('08:05:30')).toBe('08:05');
    expect(horaCorta('2026-12-08T17:40:00')).toBe('17:40');
    expect(horaCorta(null)).toBe('');
    expect(ingresoEntrada({ horaIngreso: '08:00:00' })).toBe('08:00');
    expect(salidaEntrada({ horaSalida: null })).toBe('');
    expect(duracion('08:00', '09:05')).toBe('1 h 05 min');
    expect(duracion('08:00', '08:45')).toBe('45 min');
    expect(duracion('08:00', '')).toBe('');
    expect(duracion('09:00', '08:00')).toBe('');
  });

  it('filtra el historial por cliente, cédula, plan o clase', () => {
    const filas = [
      { clienteId: '1712345678', cliente: { nombre: 'Ana', apellido: 'Pérez' }, plan: 'Mensual' },
      { clienteId: '0102030405', cliente: { nombre: 'Luis', apellido: 'Mora' }, clase: 'Yoga' },
    ];
    expect(filtrarHistorial(filas, '')).toHaveLength(2);
    expect(filtrarHistorial(filas, 'ana')).toHaveLength(1);
    expect(filtrarHistorial(filas, '0102')).toHaveLength(1);
    expect(filtrarHistorial(filas, 'yoga')[0]['clienteId']).toBe('0102030405');
    expect(filtrarHistorial(filas, 'mensual')[0]['clienteId']).toBe('1712345678');
    expect(filtrarHistorial(filas, 'zzz')).toHaveLength(0);
  });

  it('sabe si el pase diario ya registró la entrada', () => {
    expect(paseConEntrada({ id: 1, horaIngreso: '10:00' })).toBe(true);
    expect(paseConEntrada({ id: 1 })).toBe(false);
    expect(paseConEntrada(null)).toBe(false);
  });
});
