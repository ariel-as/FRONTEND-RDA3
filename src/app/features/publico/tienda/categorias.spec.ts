import { anclaCategoria, iconoCategoria, planRecomendado, textoStockBajo } from './categorias';

describe('categorías de la tienda', () => {
  it('asigna un ícono por nombre y uno genérico si no coincide', () => {
    expect(iconoCategoria('Suplementos')).toBe('capsule');
    expect(iconoCategoria('ROPA')).toBe('person-standing');
    expect(iconoCategoria('Bebidas')).toBe('cup-straw');
    expect(iconoCategoria('Otros')).toBe('bag');
  });

  it('genera un ancla sin tildes ni espacios', () => {
    expect(anclaCategoria('Ropa deportiva')).toBe('cat-ropa-deportiva');
    expect(anclaCategoria('Alimentación')).toBe('cat-alimentacion');
    expect(anclaCategoria('')).toBe('cat-productos');
  });

  it('avisa stock bajo solo entre 1 y el umbral', () => {
    expect(textoStockBajo(3)).toBe('Quedan 3');
    expect(textoStockBajo(0)).toBe('');
    expect(textoStockBajo(12)).toBe('');
  });
});

describe('planRecomendado', () => {
  it('usa la marca del servidor o el del medio por precio', () => {
    expect(planRecomendado([{ id: 'A', precio: 30 }, { id: 'B', precio: 10, destacado: true }])).toBe('B');
    expect(planRecomendado([{ id: 'A', precio: 30 }, { id: 'B', precio: 10 }, { id: 'C', precio: 20 }])).toBe('C');
    expect(planRecomendado([{ id: 'A', precio: 30 }])).toBeNull();
  });
});
