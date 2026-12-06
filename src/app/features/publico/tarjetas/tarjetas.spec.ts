import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Registro } from '../../../core/models/dominio.models';
import { TarjetaProducto } from './tarjeta-producto';

describe('TarjetaProducto', () => {
  let fixture: ComponentFixture<TarjetaProducto>;
  const boton = (): HTMLButtonElement => fixture.nativeElement.querySelector('button');

  const crear = async (producto: Registro) => {
    fixture = TestBed.createComponent(TarjetaProducto);
    fixture.componentRef.setInput('producto', producto);
    await fixture.whenStable();
  };

  it('con stock permite agregar y emite el producto', async () => {
    await crear({ id: 'PF1', nombre: 'Whey', precio: 11.5, porcentajeIva: 15, stock: 5, disponible: true, imagen: 'img/productos/whey-protein.jpg' });
    const emitido = jest.fn();
    fixture.componentInstance.agregar.subscribe(emitido);
    expect(boton().disabled).toBe(false);
    boton().click();
    expect(emitido).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('$11.50');
    expect(fixture.nativeElement.textContent).toContain('IVA incluido');
  });

  it('sin stock deshabilita "Agregar" y muestra "Agotado"', async () => {
    await crear({ id: 'PF1', nombre: 'Whey', precio: 10, stock: 0, disponible: true, imagen: 'img/productos/whey-protein.jpg' });
    const emitido = jest.fn();
    fixture.componentInstance.agregar.subscribe(emitido);
    expect(boton().disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Agotado');
    boton().click();
    expect(emitido).not.toHaveBeenCalled();
  });

  it('si la imagen falla cae a la imagen fija y luego a la genérica', async () => {
    await crear({ id: 'PF1', nombre: 'Whey', precio: 10, stock: 2, imagenUrl: 'https://x.test/a.jpg', imagen: 'img/productos/whey-protein.jpg' });
    const img = (): HTMLImageElement => fixture.nativeElement.querySelector('img');
    expect(img().getAttribute('src')).toBe('https://x.test/a.jpg');
    img().dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(img().getAttribute('src')).toBe('img/productos/whey-protein.jpg');
    img().dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(img().getAttribute('src')).toBe('img/productos/generico.svg');
  });
});
