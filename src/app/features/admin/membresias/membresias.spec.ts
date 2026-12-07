import { ingresosTexto, porTiempo, precioTexto, servicioInterno } from './membresias.logic';

describe('membresias.logic', () => {
  it('campos según el tipo de plan', () => {
    expect(porTiempo({ tipo: 'T' })).toBe(true);
    expect(porTiempo({ tipo: 'I' })).toBe(false);
    expect(ingresosTexto(30, { tipo: 'T' })).toBe('No aplica');
    expect(ingresosTexto(30, { tipo: 'I' })).toBe('30');
  });
  it('precio con IVA y servicios internos', () => {
    expect(precioTexto(10, { precioConIva: 11.5 })).toBe('$11.50 (con IVA)');
    expect(precioTexto(10, {})).toBe('$10.00 (con IVA)');
    expect(servicioInterno({ tipo: 'A' })).toBe(false);
    expect(servicioInterno({})).toBe(true);
  });
});
