import { duracionTexto, ingresosTexto, normalizarPlan, porTiempo, precioTexto, servicioInterno, siNoTexto, tipoTexto } from './membresias.logic';

describe('membresias.logic', () => {
  it('campos según el tipo de plan', () => {
    expect(porTiempo({ tipo: 'T' })).toBe(true);
    expect(porTiempo({ tipo: 'I' })).toBe(false);
    expect(ingresosTexto(30, { tipo: 'T' })).toBe('No aplica');
    expect(ingresosTexto(30, { tipo: 'I' })).toBe('30');
  });
  it('precio con IVA y servicios internos', () => {
    expect(precioTexto(10, { precioConIva: 11.5, pagaIva: 'S' })).toBe('$11.50 (con IVA)');
    expect(precioTexto(10, { pagaIva: 'N' })).toBe('$10.00');
    expect(servicioInterno({ tipo: 'A' })).toBe(false);
    expect(servicioInterno({})).toBe(true);
  });
  it('normaliza filas y muestra textos legibles', () => {
    expect(normalizarPlan({ personas: 3, porcentajeIva: 15, publicarWeb: true })).toMatchObject({ numPersonas: 3, pagaIva: 'S', publicarWeb: 'S' });
    expect(normalizarPlan({ porcentajeIva: 0, publicarWeb: false })).toMatchObject({ pagaIva: 'N', publicarWeb: 'N' });
    expect(duracionTexto(1, { tipo: 'T', unidadDuracion: 'M' })).toBe('1 mes');
    expect(duracionTexto(30, { tipo: 'T', unidadDuracion: 'D' })).toBe('30 días');
    expect(tipoTexto('T')).toBe('Por tiempo');
    expect(tipoTexto('I')).toBe('Por ingresos');
    expect(siNoTexto('S')).toBe('Sí');
    expect(siNoTexto(false)).toBe('No');
  });
});
