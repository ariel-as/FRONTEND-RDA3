import { grupoAbierto } from './menu.service';

describe('grupoAbierto (sidebar en acordeón)', () => {
  it('por defecto abre solo el grupo de la ruta actual', () => {
    expect(grupoAbierto({}, 'Inventario', 'Inventario')).toBe(true);
    expect(grupoAbierto({}, 'Recepción', 'Inventario')).toBe(false);
    expect(grupoAbierto({}, 'Recepción', null)).toBe(false);
  });

  it('respeta lo que el usuario abrió o cerró', () => {
    expect(grupoAbierto({ Recepción: true }, 'Recepción', 'Inventario')).toBe(true);
    expect(grupoAbierto({ Inventario: false }, 'Inventario', 'Inventario')).toBe(false);
  });
});
