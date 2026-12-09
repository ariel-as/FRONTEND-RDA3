import { readFileSync } from 'node:fs';
import { ACCESOS_RAPIDOS, INICIO_PANEL, MENU_ADMIN, grupoAbierto } from './menu.service';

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

describe('íconos del menú', () => {
  it('todos existen en bootstrap-icons', () => {
    const existentes = JSON.parse(readFileSync('node_modules/bootstrap-icons/font/bootstrap-icons.json', 'utf8')) as Record<string, number>;
    const usados = [INICIO_PANEL.icono, ...MENU_ADMIN.map((e) => e.icono), ...ACCESOS_RAPIDOS.map((e) => e.icono)];
    expect(usados.filter((i) => !(i in existentes))).toEqual([]);
  });
});
