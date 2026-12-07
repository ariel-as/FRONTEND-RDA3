import { diasParaDetalle, ejercicioVacio, erroresFechas, estadoRutina, motivoFicha, mover, normalizarDias, normalizarFicha, puedeEditarRutina, ubicarCampo, validarRutina } from './rutinas.logic';

describe('rutinas.logic', () => {
  it('lee el formato del backend, el de filas y el texto viejo', () => {
    const d = normalizarDias({ dias: [{ nombre: 'Lunes', ejercicios: [{ nombre: 'Plancha', series: 3, tiempo: 45, descanso: '30 s' }] }] });
    expect(d[0].ejercicios[0]).toMatchObject({ nombre: 'Plancha', modo: 'seg', cantidad: '45', descanso: '30s' });
    expect(normalizarDias(JSON.stringify([{ dia: 'Martes', filas: [{ ejercicio: 'Sentadilla', repeticiones: '2 min' }] }]))[0].ejercicios[0]).toMatchObject({ modo: 'seg', cantidad: '120' });
    expect(normalizarDias('- Trote\nBici').map((x) => x.nombre)).toEqual(['Lunes', 'Martes']);
  });
  it('arma el detalle con enteros y nota opcional', () => {
    const det = diasParaDetalle([{ nombre: ' Día 1 ', ejercicios: [{ ...ejercicioVacio(), nombre: 'Remo', modo: 'seg', cantidad: '40' }] }], ' ok ') as { dias: { ejercicios: Record<string, unknown>[] }[]; nota: string };
    expect(det.dias[0].ejercicios[0]).toMatchObject({ nombre: 'Remo', series: 3, repeticiones: null, tiempo: 40, grupo: null });
    expect(det.nota).toBe('ok');
  });
  it('valida con las reglas del backend y apunta al campo', () => {
    const errores = validarRutina([{ nombre: 'D', ejercicios: [{ ...ejercicioVacio(), nombre: 'x', series: '11', cantidad: '101', descanso: '' }] }]);
    expect(errores.map((e) => e.campo)).toEqual(['detalle.dias[0].nombre', 'detalle.dias[0].ejercicios[0].nombre', 'detalle.dias[0].ejercicios[0].series', 'detalle.dias[0].ejercicios[0].repeticiones', 'detalle.dias[0].ejercicios[0].descanso']);
    expect(validarRutina([])[0].campo).toBe('nivelId');
  });
  it('traduce rutas del servidor', () => {
    expect(ubicarCampo('body.detalle.dias[1].ejercicios[3].tiempo')).toBe('detalle.dias[1].ejercicios[3].repeticiones');
    expect(ubicarCampo('observaciones')).toBe('detalle.nota');
    expect(ubicarCampo('detalle.dias[2]')).toBe('detalle.dias[2].nombre');
  });
  it('ficha, permisos y motivo', () => {
    const f = normalizarFicha({ cedula: '1712345678', planActivo: { incluyeRutina: true, fechaFin: '2026-12-31T00:00' }, rutinaVigente: { id: 5, empleadoId: 9 } });
    expect(f.fechaFin).toBe('2026-12-31');
    expect(puedeEditarRutina(f.rutina, false, true, 9)).toBe(true);
    expect(puedeEditarRutina(f.rutina, false, true, 3)).toBe(false);
    expect(motivoFicha(f, true, false)).toContain('otro entrenador');
    expect(motivoFicha({ ...f, tienePlan: false }, true, true)).toContain('membresía');
  });
  it('estado, fechas y mover', () => {
    expect(estadoRutina({ fechaFin: '2026-01-01' }, '2026-01-05')).toBe('Vencida');
    expect(estadoRutina({ fechaFin: '2026-01-08' }, '2026-01-05')).toBe('Por vencer en 7 días');
    expect(erroresFechas('2026-02-01', '2026-01-01', '')[0].campo).toBe('fechaFin');
    expect(erroresFechas('2026-01-01', '2026-03-01', '2026-02-01')[0].mensaje).toContain('01/02/2026');
    expect(mover([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
  });
});
