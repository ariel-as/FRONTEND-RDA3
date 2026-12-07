import { iconoIndicador } from './dashboard';

describe('iconoIndicador', () => {
  it('elige el ícono por el título de la tarjeta', () => {
    expect(iconoIndicador('Aforo actual')).toBe('bi-people-fill');
    expect(iconoIndicador('Facturas emitidas')).toBe('bi-receipt');
    expect(iconoIndicador('Otro indicador')).toBe('bi-graph-up');
  });
});
