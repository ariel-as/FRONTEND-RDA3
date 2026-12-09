import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstadoVacio } from './estado-vacio/estado-vacio';
import { PanelResumen } from './panel-resumen/panel-resumen';
import { TarjetaSeccion } from './tarjeta-seccion/tarjeta-seccion';

function crear<T>(tipo: new () => T, entradas: Record<string, unknown>): HTMLElement {
  const fixture: ComponentFixture<T> = TestBed.createComponent(tipo);
  Object.entries(entradas).forEach(([k, v]) => fixture.componentRef.setInput(k, v));
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Tarjeta de sección', () => {
  it('con número de paso muestra el círculo y lo anuncia a los lectores', () => {
    const el = crear(TarjetaSeccion, { titulo: 'Cliente', paso: 1, ayuda: 'Ayuda corta' });
    expect(el.querySelector('.pf-form-paso')?.textContent?.trim()).toBe('1');
    expect(el.querySelector('h3')?.textContent).toContain('Paso 1');
    expect(el.querySelector('.pf-tarjeta-ayuda')?.textContent).toBe('Ayuda corta');
  });

  it('sin paso usa el ícono', () => {
    const el = crear(TarjetaSeccion, { titulo: 'Datos', icono: 'box-seam' });
    expect(el.querySelector('.pf-form-paso')).toBeNull();
    expect(el.querySelector('.bi-box-seam')).not.toBeNull();
  });
});

describe('Panel resumen', () => {
  it('muestra solo las líneas con valor y el total grande', () => {
    const el = crear(PanelResumen, { subtotal: 10, iva: 1.5, total: 11.5 });
    const textos = Array.from(el.querySelectorAll('dt')).map((d) => d.textContent?.trim());
    expect(textos).toEqual(['Subtotal', 'IVA', 'Total']);
    expect(el.querySelector('.pf-resumen-total dd')?.textContent).toContain('11.50');
    expect(el.textContent).toContain('3');
    expect(el.textContent).toContain('Forma de pago al cobrar');
  });

  it('mientras calcula no muestra un total', () => {
    const el = crear(PanelResumen, { total: null, calculando: true });
    expect(el.querySelector('.pf-resumen-total dd')?.textContent).toContain('Calculando');
  });
});

describe('Estado vacío punteado', () => {
  it('usa el recuadro punteado con la frase de invitación', () => {
    const el = crear(EstadoVacio, { titulo: 'Agrega productos para armar la venta', punteado: true, icono: 'bag-plus' });
    expect(el.querySelector('.pf-vacio')).not.toBeNull();
    expect(el.textContent).toContain('Agrega productos para armar la venta');
  });
});
