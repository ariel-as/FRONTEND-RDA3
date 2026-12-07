import { rangoSemana, ventasSemana } from './ventas-semana';

describe('ventas de la semana', () => {
  const hoy = new Date(2026, 11, 7, 10, 0, 0);

  it('el rango abarca 7 días hasta hoy', () => {
    expect(rangoSemana(hoy)).toEqual({ desde: '2026-12-01', hasta: '2026-12-07' });
  });

  it('suma local y web por día, completa con 0 y calcula porcentajes', () => {
    const r = ventasSemana(
      {
        porDia: [
          { fecha: '2026-12-07', canal: 'L', ventas: 2, total: 30 },
          { fecha: '2026-12-07', canal: 'W', ventas: 1, total: 10 },
          { fecha: '2026-12-05T00:00:00.000Z', canal: 'L', ventas: 1, total: 20 },
          { fecha: '2026-11-20', canal: 'L', ventas: 9, total: 999 },
        ],
      },
      hoy,
    );
    expect(r.dias).toHaveLength(7);
    expect(r.dias[0].fecha).toBe('2026-12-01');
    expect(r.dias[6]).toEqual({ fecha: '2026-12-07', etiqueta: 'Lun 07/12', total: 40, ventas: 3, pct: 100 });
    expect(r.dias[4].total).toBe(20);
    expect(r.dias[4].pct).toBe(50);
    expect(r.dias[1].total).toBe(0);
    expect(r.total).toBe(60);
    expect(r.ventas).toBe(4);
  });

  it('sin datos deja todo en 0', () => {
    const r = ventasSemana(null, hoy);
    expect(r.total).toBe(0);
    expect(r.ventas).toBe(0);
    expect(r.dias.every((d) => d.pct === 0)).toBe(true);
  });
});
