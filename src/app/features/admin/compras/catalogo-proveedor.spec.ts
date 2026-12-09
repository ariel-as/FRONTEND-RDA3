import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ComprasApi } from '../../../core/api/fase2.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { FormularioDialogoService, OpcionesFormulario, construirGrupo, valoresDe } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { CatalogoProveedor, camposEmpaque, enlazarCostos } from './catalogo-proveedor';
import { ERROR_COSTO_EMPAQUE } from './compras.logic';

describe('costo por empaque en el catálogo', () => {
  const armar = () => {
    const campos = [{ nombre: 'costoUnit', etiqueta: 'Costo', tipo: 'number' as const, valor: 0.8 }, ...camposEmpaque({ costoUnit: 0.8, unidadesEmpaque: 12 })];
    const form = construirGrupo(campos);
    const enlace = enlazarCostos();
    const leer = (): void => enlace(valoresDe(campos, form), form);
    leer();
    form.valueChanges.subscribe(leer);
    return form;
  };

  it('se calcula desde el costo por unidad y al editarlo convierte de vuelta', () => {
    const form = armar();
    expect(form.controls['costoEmpaque'].value).toBe(9.6);
    form.controls['costoEmpaque'].setValue(12);
    expect(form.controls['costoUnit'].value).toBe(1);
    form.controls['unidadesEmpaque'].setValue(6);
    expect(form.controls['costoEmpaque'].value).toBe(6);
  });

  it('marca el campo si el costo por unidad daría más de 2 decimales', () => {
    const form = armar();
    form.controls['costoEmpaque'].setValue(10);
    expect(form.controls['costoEmpaque'].errors).toEqual({ patron: ERROR_COSTO_EMPAQUE });
    expect(form.controls['costoUnit'].value).toBe(0.8);
    form.controls['costoEmpaque'].setValue(9);
    expect(form.valid).toBe(true);
    expect(form.controls['costoUnit'].value).toBe(0.75);
  });

  it('con factor 1 los campos extra se ocultan', () => {
    const visibles = camposEmpaque().filter((c) => !c.visibleSi || c.visibleSi({ unidadesEmpaque: 1 }));
    expect(visibles.map((c) => c.nombre)).toEqual(['unidadesEmpaque']);
  });
});

describe('agregar producto al catálogo', () => {
  const abrir = async (items: Record<string, unknown>[] = []) => {
    const guardarCatalogo = jest.fn(() => of({}));
    const formulario = jest.fn<Promise<string | null>, [OpcionesFormulario]>(async () => null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ComprasApi, useValue: { catalogo: () => of(items), guardarCatalogo } },
        { provide: AdminApi, useValue: { productos: () => of([{ id: 'P1', nombre: 'Agua' }]) } },
        { provide: PermisosService, useValue: { puede: () => true } },
        { provide: FormularioDialogoService, useValue: { formulario } },
      ],
    });
    const f = TestBed.createComponent(CatalogoProveedor);
    f.componentRef.setInput('proveedor', { id: 'V1', nombre: 'Proveedor' });
    f.detectChanges();
    await f.whenStable();
    await (f.componentInstance as unknown as { agregar(): Promise<void> }).agregar();
    return { opciones: formulario.mock.calls[0][0], guardarCatalogo };
  };

  it('ofrece los mismos campos de empaque que Editar y enlaza los costos', async () => {
    const { opciones } = await abrir();
    expect(opciones.campos.map((c) => c.nombre)).toEqual(['productoId', 'costoUnit', 'unidadesEmpaque', 'nombreEmpaque', 'permiteSueltas', 'costoEmpaque', 'codigoProveedor', 'cantidadMinima']);
    expect(opciones.campos.find((c) => c.nombre === 'unidadesEmpaque')?.valor).toBe(1);
    expect(opciones.campos.find((c) => c.nombre === 'codigoProveedor')?.etiqueta).toBe('Código del proveedor (opcional)');
    expect(opciones.alCambiar).toBeDefined();
  });

  it('envía el empaque en el mismo PUT', async () => {
    const { opciones, guardarCatalogo } = await abrir();
    await opciones.alConfirmar!({ productoId: 'P1', costoUnit: 0.5, unidadesEmpaque: 24, nombreEmpaque: 'Paquete', permiteSueltas: true }, []);
    expect(guardarCatalogo).toHaveBeenCalledWith('V1', 'P1', { costoUnit: 0.5, estado: 'A', unidadesEmpaque: 24, nombreEmpaque: 'Paquete', permiteSueltas: 'S' });
  });

  it('al reagregar un producto quitado que tenía empaque, factor 1 lo borra', async () => {
    const { opciones, guardarCatalogo } = await abrir([{ productoId: 'P1', estado: 'I', unidadesEmpaque: 12 }]);
    await opciones.alConfirmar!({ productoId: 'P1', costoUnit: 0.5, unidadesEmpaque: 1 }, []);
    expect(guardarCatalogo).toHaveBeenCalledWith('V1', 'P1', { costoUnit: 0.5, estado: 'A', unidadesEmpaque: 1, nombreEmpaque: null, permiteSueltas: 'N' });
  });
});
