import { correoRespuesta, enlaceContacto, puedeResponderse } from './mensajes.logic';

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

describe('responder por correo', () => {
  it('mailto con asunto «Re: Planeta Fitness» y el mensaje citado', () => {
    const url = correoRespuesta({ nombre: 'Ana', correo: 'ana@x.com', mensaje: 'Hola\nHorarios?' });
    expect(url.startsWith('mailto:ana@x.com?subject=Re%3A%20Planeta%20Fitness&body=')).toBe(true);
    const cuerpo = decodeURIComponent(url.split('&body=')[1]);
    expect(cuerpo).toContain('Ana escribió:');
    expect(cuerpo).toContain('> Hola\n> Horarios?');
  });
  it('sin correo válido no hay enlace', () => {
    expect(correoRespuesta({ nombre: 'Ana', mensaje: 'Hola' })).toBe('');
  });
});
