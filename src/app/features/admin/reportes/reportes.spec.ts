import { errorRango, graficoDe, parametros, rangoInicial, seccionesDe } from './reportes.logic';

describe('reportes.logic', () => {
  it('rango inicial de un mes, validación y parámetros', () => {
    expect(rangoInicial(new Date(2026, 2, 15, 12))).toEqual({ desde: '2026-02-15', hasta: '2026-03-15' });
    expect(errorRango('2026-03-02', '2026-03-01')).toContain('anterior');
    expect(errorRango('', '2026-03-01')).toBe('');
    expect(parametros('', '2026-01-01')).toEqual({ hasta: '2026-01-01' });
  });
  it('gráfico con la primera lista de etiqueta y número, escalado al máximo', () => {
    const g = graficoDe({ total: 3, porDia: [{ dia: 'Lunes', entradas: 10 }, { dia: 'Martes', entradas: 5 }] });
    expect(g?.barras).toEqual([{ texto: 'Lunes', valor: 10, pct: 100 }, { texto: 'Martes', valor: 5, pct: 50 }]);
    expect(graficoDe({ total: 1 })).toBeNull();
  });
  it('secciones: valores sueltos y tablas', () => {
    const s = seccionesDe({ total: 2, resumen: { activos: 1 }, filas: [{ a: 1, b: null }] });
    expect(s.lineas.length).toBe(2);
    expect(s.tablas[0].filas).toEqual([['1', '—']]);
  });
});
