import { PATRON_REFERENCIA, PRECIO_PASE, claseAforo } from './entradas';

describe('entradas', () => {
  it('la barra de aforo cambia de color según la ocupación', () => {
    expect(claseAforo(50)).toBe('bg-success');
    expect(claseAforo(75)).toContain('bg-warning');
    expect(claseAforo(95)).toBe('bg-danger');
  });
  it('la referencia de transferencia tiene de 4 a 30 caracteres válidos', () => {
    const r = new RegExp(PATRON_REFERENCIA);
    expect(r.test('AB-12')).toBe(true);
    expect(r.test('abc')).toBe(false);
    expect(r.test('con espacio')).toBe(false);
    expect(PRECIO_PASE).toBe(3);
  });
});
