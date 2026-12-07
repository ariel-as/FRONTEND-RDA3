import { iconoAccion, repartirAcciones } from './acciones-fila';

describe('repartirAcciones (columna de acciones compacta)', () => {
  it('una sola acción va como botón, aunque sea peligrosa', () => {
    const a = { texto: 'Anular', peligro: true };
    expect(repartirAcciones([a])).toEqual({ principal: a, menu: [] });
  });

  it('la principal es la primera que no es de consulta ni peligrosa', () => {
    const detalle = { texto: 'Detalle' };
    const recibir = { texto: 'Recibir' };
    const anular = { texto: 'Anular', peligro: true };
    const devolver = { texto: 'Devolver al proveedor' };
    const r = repartirAcciones([detalle, recibir, anular, devolver]);
    expect(r.principal).toBe(recibir);
    expect(r.menu).toEqual([detalle, devolver, anular]);
  });

  it('respeta la marca principal y, si todo es de consulta, usa la primera segura', () => {
    const editar = { texto: 'Editar' };
    const cobrar = { texto: 'Cobrar', principal: true };
    expect(repartirAcciones([editar, { texto: 'Otro' }, cobrar]).principal).toBe(cobrar);
    expect(repartirAcciones([editar, { texto: 'Desactivar', peligro: true }]).principal).toBe(editar);
  });

  it('si todas son peligrosas, van todas al menú', () => {
    const r = repartirAcciones([{ texto: 'Anular', peligro: true }, { texto: 'Eliminar', peligro: true }]);
    expect(r.principal).toBeNull();
    expect(r.menu).toHaveLength(2);
  });
});

describe('iconoAccion', () => {
  it('asigna el mismo ícono al mismo verbo', () => {
    expect(iconoAccion('Editar')).toBe('bi-pencil');
    expect(iconoAccion('Desactivar')).toBe('bi-slash-circle');
    expect(iconoAccion('Recibir')).toBe('bi-box-arrow-in-down');
    expect(iconoAccion('Algo nuevo')).toBe('bi-chevron-right');
  });
});
