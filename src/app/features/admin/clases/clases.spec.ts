import { claveRelacion, cuerpoCambioEstado, diferencias, ajustarCampos, columnasVista } from '../../../shared/pantalla-tabla/pantalla-tabla.logic';
import { mapaDe, opcionesDe, textoHorario } from './clases.logic';

describe('clases y pantalla de tabla', () => {
  it('textos de horario, mapas y opciones con respaldo al código', () => {
    expect(textoHorario({ dia: 'Lunes', horaInicio: '08:00', horaFin: '09:00' })).toBe('Lunes 08:00-09:00');
    expect(mapaDe([{ id: 3, nombre: '' }], (f) => String(f['nombre'])).get('3')).toBe('3');
    expect(opcionesDe([{ id: 1, nombre: 'Yoga' }], (f) => String(f['nombre']))).toEqual([{ valor: '1', texto: 'Yoga' }]);
  });
  it('relaciones: altas, bajas y clave compuesta', () => {
    expect(diferencias(['1', '2'], ['2', '3'])).toEqual({ altas: ['3'], bajas: ['1'] });
    const rel = { tabla: 'clase_horario', titulo: 'H', idLocal: 'claseId', idRemoto: 'horarioId', opcionesTabla: 'horario' };
    expect(claveRelacion(null, rel, '5', '7')).toBe('5~7');
    expect(claveRelacion({ idCampos: ['horarioId', 'claseId'] }, rel, '5', '7')).toBe('7~5');
  });
  it('ajusta campos con etiquetas, valores fijos, defaults y solo lectura', () => {
    const [c] = ajustarCampos([{ nombre: 'estado', etiqueta: 'Estado', valor: '' }], { tabla: 't', titulo: 'T', opcionesFijas: { estado: { A: 'Activa' } }, defaults: { estado: 'A' }, soloLecturaCampos: ['estado'], etiquetas: { estado: 'Situación' } }, 'crear');
    expect(c).toMatchObject({ tipo: 'select', valor: 'A', soloLectura: true, etiqueta: 'Situación', opciones: [{ valor: 'A', texto: 'Activa' }] });
  });
  it('columnas pedidas en orden y cuerpo para cambiar estado', () => {
    expect(columnasVista({ columnas: [{ nombre: 'a' }, { nombre: 'b' }] }, ['b', 'a']).map((c) => c.nombre)).toEqual(['b', 'a']);
    expect(cuerpoCambioEstado({ columnas: [{ nombre: 'id', esId: true }, { nombre: 'nombre' }, { nombre: 'estado' }] }, { id: '1', nombre: 'Ana', estado: 'A' }, 'I')).toEqual({ nombre: 'Ana', estado: 'I' });
  });
});
