import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { CacheCatalogos } from '../core/services/cache-catalogos.service';
import { camposDesdeMeta } from '../features/admin/tablas/tablas.logic';
import { iniciales } from './components/menu-usuario/menu-usuario';
import { esClaveEstado, estadoDeTexto } from './estados';
import { pulirCampo } from './formulario-dialogo/formulario-dialogo.service';

describe('Insignias de estado por texto', () => {
  it('reconoce las columnas de estado', () => {
    expect(esClaveEstado('estado')).toBe(true);
    expect(esClaveEstado('activo')).toBe(true);
    expect(esClaveEstado('situacion')).toBe(true);
    expect(esClaveEstado('nombre')).toBe(false);
  });

  it('da color e ícono según el texto o el código', () => {
    expect(estadoDeTexto('Activo')).toMatchObject({ texto: 'Activo', variante: 'exito' });
    expect(estadoDeTexto('Inactiva')).toMatchObject({ variante: 'neutro' });
    expect(estadoDeTexto('Pendiente de pago')).toMatchObject({ variante: 'advertencia' });
    expect(estadoDeTexto('Anulada')).toMatchObject({ variante: 'error', icono: 'x-circle-fill' });
    expect(estadoDeTexto('A')).toMatchObject({ texto: 'Activo', variante: 'exito' });
    expect(estadoDeTexto('S', 'activo')).toMatchObject({ texto: 'Activo' });
    expect(estadoDeTexto('S', 'estado')).toMatchObject({ texto: 'Suspendido', variante: 'advertencia' });
    expect(estadoDeTexto('N', 'activo')).toMatchObject({ texto: 'Inactivo', variante: 'neutro' });
    expect(estadoDeTexto('Caducó hace 3 días', 'situacion')).toMatchObject({ variante: 'error' });
    expect(estadoDeTexto('Caduca en 5 días', 'situacion')).toMatchObject({ variante: 'advertencia' });
  });

  it('sin valor no hay insignia', () => {
    expect(estadoDeTexto('')).toBeNull();
    expect(estadoDeTexto('—')).toBeNull();
    expect(estadoDeTexto(null)).toBeNull();
  });
});

describe('Pulido de campos del diálogo', () => {
  it('un select Sí/No pasa a interruptor', () => {
    const c = pulirCampo({ nombre: 'pagaIva', etiqueta: 'Paga IVA', tipo: 'select', opciones: [{ valor: 'S', texto: 'Sí' }, { valor: 'N', texto: 'No' }], valor: '' });
    expect(c).toMatchObject({ tipo: 'interruptor', valor: 'N', valorSi: 'S', valorNo: 'N' });
  });

  it('los números llevan prefijo o sufijo según su nombre', () => {
    expect(pulirCampo({ nombre: 'precio', etiqueta: 'Precio', tipo: 'number' }).prefijo).toBe('$');
    expect(pulirCampo({ nombre: 'porcentajeIva', etiqueta: 'IVA', tipo: 'number' }).sufijo).toBe('%');
    expect(pulirCampo({ nombre: 'diasAlertaCad', etiqueta: 'Días', tipo: 'number' }).sufijo).toBe('días');
    expect(pulirCampo({ nombre: 'cantidad', etiqueta: 'Cantidad', tipo: 'number' }).sufijo).toBe('u');
    expect(pulirCampo({ nombre: 'precio', etiqueta: 'Precio', tipo: 'text' }).prefijo).toBeUndefined();
  });

  it('el formulario dinámico agrupa los campos por sección', () => {
    const campos = camposDesdeMeta({ columnas: [{ nombre: 'nombre', tipo: 'String' }, { nombre: 'fechaInicio', tipo: 'DateTime' }, { nombre: 'categoriaId', referencia: 'categoria' }, { nombre: 'estado', opciones: ['A', 'I'] }] }, {}, 'crear', { categoria: [] });
    expect(campos.map((c) => c.seccion)).toEqual(['Datos generales', 'Fechas y horarios', 'Relaciones', 'Estado y opciones']);
  });
});

describe('Avatar del menú de usuario', () => {
  it('toma las iniciales del nombre y el apellido', () => {
    expect(iniciales('Ariel Chango')).toBe('AC');
    expect(iniciales('admin@planeta.ec')).toBe('AP');
    expect(iniciales('Lenin')).toBe('LE');
    expect(iniciales('')).toBe('?');
  });
});

describe('CacheCatalogos', () => {
  it('comparte una sola petición y se invalida al escribir', async () => {
    const cache = new CacheCatalogos();
    let llamadas = 0;
    const fuente = (): Observable<number> => {
      llamadas++;
      return of(llamadas);
    };
    expect(await firstValueFrom(cache.obtener('categoria:opciones', fuente))).toBe(1);
    expect(await firstValueFrom(cache.obtener('categoria:opciones', fuente))).toBe(1);
    expect(llamadas).toBe(1);
    cache.invalidar('categoria');
    expect(await firstValueFrom(cache.obtener('categoria:opciones', fuente))).toBe(2);
  });

  it('una relación invalida su catálogo base y un error no se guarda', async () => {
    const cache = new CacheCatalogos();
    let n = 0;
    await firstValueFrom(cache.obtener('membresia:publica', () => of(++n)));
    cache.invalidar('membresia_servicio');
    expect(await firstValueFrom(cache.obtener('membresia:publica', () => of(++n)))).toBe(2);
    await expect(firstValueFrom(cache.obtener('nivel:publica', () => throwError(() => new Error('x'))))).rejects.toThrow('x');
    expect(await firstValueFrom(cache.obtener('nivel:publica', () => of('ok')))).toBe('ok');
  });

  it('las listas con TTL corto vencen', async () => {
    const cache = new CacheCatalogos();
    const ahora = jest.spyOn(Date, 'now').mockReturnValue(1000);
    let n = 0;
    await firstValueFrom(cache.obtener('cliente:opciones', () => of(++n), 30_000));
    ahora.mockReturnValue(40_000);
    expect(await firstValueFrom(cache.obtener('cliente:opciones', () => of(++n), 30_000))).toBe(2);
    ahora.mockRestore();
  });
});
