import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { proveedoresHttp } from '../../../core/testing/ayudas';
import { Contacto } from './contacto';

describe('Formulario de contacto', () => {
  let fixture: ComponentFixture<Contacto>;
  let http: HttpTestingController;
  const el = (id: string) => fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
  const escribir = (id: string, valor: string) => {
    el(id).value = valor;
    el(id).dispatchEvent(new Event('input'));
  };
  const enviar = async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: proveedoresHttp() });
    fixture = TestBed.createComponent(Contacto);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  it('inválido no envía y muestra el resumen de errores', async () => {
    escribir('contacto-nombre', 'A');
    escribir('contacto-correo', 'no-es-correo');
    await enviar();
    http.expectNone(`${environment.apiUrl}/contacto`);
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Revisa');
  });

  it('válido envía a /contacto sin teléfono vacío y limpia el formulario', async () => {
    escribir('contacto-nombre', 'Ana Pérez');
    escribir('contacto-correo', 'ana@correo.com');
    escribir('contacto-mensaje', 'Quiero información de planes.');
    await enviar();
    const req = http.expectOne(`${environment.apiUrl}/contacto`);
    expect(req.request.body).toEqual({ nombre: 'Ana Pérez', correo: 'ana@correo.com', telefono: undefined, mensaje: 'Quiero información de planes.' });
    req.flush({});
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Mensaje enviado correctamente');
    expect(el('contacto-nombre').value).toBe('');
  });
});
