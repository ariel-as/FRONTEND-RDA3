import { construirGrupo, valoresDe } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { camposEmpaque, enlazarCostos } from './catalogo-proveedor';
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
