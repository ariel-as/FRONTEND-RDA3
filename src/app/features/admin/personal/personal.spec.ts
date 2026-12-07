import { atrasoTexto, cuerpoCorreccion, errorCorreccion, errorFiltros, mensajeMarca, nombreEmpleado, observacionTexto } from './personal.logic';

describe('personal.logic', () => {
  it('textos del reporte', () => {
    expect(nombreEmpleado({ empleado: { nombre: 'Ana', apellido: 'Paz' } })).toBe('Ana Paz');
    expect(nombreEmpleado({ empleadoId: '1' })).toBe('1');
    expect(atrasoTexto({ atraso: true })).toBe('Sí');
    expect(atrasoTexto({ minutosAtraso: 5 })).toBe('5 min');
    expect(observacionTexto({ falta: true })).toBe('Falta');
  });
  it('filtros y corrección', () => {
    expect(errorFiltros('2026-02-01', '2026-01-01', '')).toContain('anterior');
    expect(errorFiltros('', '', '123')).toContain('10 dígitos');
    expect(errorFiltros('', '', '')).toBe('');
    expect(cuerpoCorreccion({ horaEntrada: '08:00', horaSalida: '', observacion: ' ok ' })).toEqual({ horaEntrada: '08:00', horaSalida: null, observacion: 'ok' });
    expect(errorCorreccion({ horaEntrada: '09:00', horaSalida: '08:00' })).toBeTruthy();
  });
  it('mensaje al marcar', () => {
    expect(mensajeMarca('entrada', { horaEntrada: '08:05:00' })).toBe('Entrada registrada a las 08:05.');
    expect(mensajeMarca('salida', null)).toBe('Salida registrada.');
  });
});
