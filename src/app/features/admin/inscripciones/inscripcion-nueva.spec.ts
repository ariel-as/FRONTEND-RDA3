import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ClientesApi, InscripcionesApi } from '../../../core/api/fase2.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { hoyGimnasio } from '../caja/caja.logic';
import { InscripcionNueva } from './inscripcion-nueva';

type Fila = Record<string, unknown>;
interface Vista { form: { controls: { membresiaId: { setValue(v: string): void } } }; alCambiarPlan(): Promise<void>; promociones(): Fila[]; aviso(): string }

const desplazar = (dias: number): string => {
  const d = new Date(`${hoyGimnasio()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

describe('nueva inscripción: promociones del plan', () => {
  let tablaFilas: jest.Mock;

  const crear = async (): Promise<Vista> => {
    await TestBed.configureTestingModule({
      imports: [InscripcionNueva],
      providers: [
        provideRouter([]),
        { provide: AdminApi, useValue: { tablaFilas, tablaOpciones: () => of([]) } },
        { provide: ClientesApi, useValue: { listar: () => of({ data: [] }) } },
        { provide: InscripcionesApi, useValue: {} },
        { provide: PermisosService, useValue: { puede: () => true, esAdm: () => true } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(InscripcionNueva);
    fixture.componentRef.setInput('planes', [{ id: 'M01', nombre: 'Mensual', precio: 30, personas: 1 }]);
    fixture.detectChanges();
    const c = fixture.componentInstance as unknown as Vista;
    c.form.controls.membresiaId.setValue('M01');
    await c.alCambiarPlan();
    return c;
  };

  it('muestra la promoción ligada y vigente, y no la vencida', async () => {
    tablaFilas = jest.fn((t: string, p?: Fila) => {
      if (t === 'membresia_promocion') return of({ data: [{ membresiaId: 'M01', promocionId: 7 }, { membresiaId: 'M01', promocionId: 8 }] });
      if (t === 'promocion') {
        if (p && 'estado' in p) return throwError(() => new Error('columna estado no existe'));
        return of({ data: [
          { id: 7, descripcion: 'Navidad', fechaIni: desplazar(-5), fechaFin: desplazar(10) },
          { id: 8, descripcion: 'Verano', fechaIni: desplazar(-60), fechaFin: desplazar(-1) },
          { id: 9, descripcion: 'Otra', fechaIni: desplazar(-5), fechaFin: desplazar(10) },
        ] });
      }
      return of({ data: [] });
    });
    const c = await crear();
    expect(c.promociones().map((p) => p['id'])).toEqual([7]);
    expect(c.aviso()).toBe('');
    expect(tablaFilas).toHaveBeenCalledWith('promocion', { limit: 100 });
  });

  it('si no se pueden leer las promociones muestra un aviso', async () => {
    tablaFilas = jest.fn((t: string) => (t === 'promocion' ? throwError(() => new Error('falló')) : of({ data: [{ membresiaId: 'M01', promocionId: 7 }] })));
    const c = await crear();
    expect(c.promociones()).toEqual([]);
    expect(c.aviso()).toContain('No se pudo leer las promociones');
  });
});
