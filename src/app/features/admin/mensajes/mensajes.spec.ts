import { enlaceContacto, puedeResponderse } from './mensajes.logic';

describe('mensajes.logic', () => {
  it('solo los pendientes se marcan como respondidos', () => {
    expect(puedeResponderse({ estado: 'P' })).toBe(true);
    expect(puedeResponderse({ estado: 'R' })).toBe(false);
  });
  it('arma enlaces de contacto y descarta valores raros', () => {
    expect(enlaceContacto('mailto', 'a@b.com')).toBe('mailto:a@b.com');
    expect(enlaceContacto('tel', '0991234567')).toBe('tel:0991234567');
    expect(enlaceContacto('mailto', '')).toBe('');
    expect(enlaceContacto('mailto', 'a b@c"')).toBe('');
  });
});
