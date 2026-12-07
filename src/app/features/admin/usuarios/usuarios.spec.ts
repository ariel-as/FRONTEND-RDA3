import { errorNuevoUsuario, errorRoles, estadoSiguiente, rolesTexto } from './usuarios.logic';

describe('usuarios.logic', () => {
  it('debe quedar al menos un rol y el ADM no se quita el suyo', () => {
    expect(errorRoles([], false)).toBeTruthy();
    expect(errorRoles(['REC'], true)).toContain('Administrador');
    expect(errorRoles(['ADM', 'REC'], true)).toBeNull();
    expect(errorRoles(['REC'], false)).toBeNull();
  });
  it('alta: roles y contraseñas coincidentes', () => {
    expect(errorNuevoUsuario({ roles: [], contrasena: 'a1', confirmacion: 'a1' })).toContain('rol');
    expect(errorNuevoUsuario({ roles: ['REC'], contrasena: 'abc12345', confirmacion: 'otra' })).toContain('no coinciden');
    expect(errorNuevoUsuario({ roles: ['REC'], contrasena: 'abc12345', confirmacion: 'abc12345' })).toBeNull();
  });
  it('nombres de rol y cambio de estado', () => {
    expect(rolesTexto(['ADM', 'CON'])).toBe('Administrador, Contadora');
    expect(estadoSiguiente('A')).toBe('I');
    expect(estadoSiguiente('I')).toBe('A');
  });
});
