import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { ModoProducto, aplicarModo, crearFormProducto, cuerpoCatalogo, cuerpoProducto, estadoStock, faltaFechaCaducidad } from './producto-form';
import { Productos, filtrarPorCaducidad, ordenarProductos } from './productos';
import { costoPactado, recienSinCosto } from './proveedores-producto';

describe('formulario de producto', () => {
  const llenar = (modo: ModoProducto) => {
    const form = crearFormProducto();
    aplicarModo(form, modo);
    return form;
  };

  it('al crear, el código es opcional y se generan solos los demás valores por defecto', () => {
    const form = llenar('crear');
    form.patchValue({ nombre: 'Proteína', categoriaId: 'SUP', precio: 25 });
    expect(form.valid).toBe(true);
    const cuerpo = cuerpoProducto(form.getRawValue(), 'crear');
    expect(cuerpo['id']).toBeUndefined();
    expect(cuerpo).toMatchObject({ nombre: 'Proteína', unidadMedidaId: 'UND', precio: 25, pagaIva: 'S', publicarWeb: 'S', estado: 'A' });
  });

  it('al crear, el precio es obligatorio', () => {
    const form = llenar('crear');
    form.patchValue({ nombre: 'Agua', categoriaId: 'BEB' });
    expect(form.controls.precio.errors).toEqual({ required: true });
  });

  it('en modo proveedor no hay precio ni stock, el costo es obligatorio y el stock mínimo es opcional', () => {
    const form = llenar('proveedor');
    expect(form.controls.precio.disabled).toBe(true);
    expect(form.controls.stock.disabled).toBe(true);
    expect(form.controls.publicarWeb.disabled).toBe(true);
    form.patchValue({ nombre: 'Barra', categoriaId: 'SNK' });
    expect(form.valid).toBe(false);
    expect(form.controls.costoUnit.errors).toEqual({ required: true });
    form.patchValue({ costoUnit: 0.8, codigoProveedor: 'B-1', cantidadMinima: 12 });
    expect(form.valid).toBe(true);
    const cuerpo = cuerpoCatalogo(form.getRawValue());
    expect(cuerpo['stockMin']).toBe(0);
    expect(cuerpo).toMatchObject({ costoUnit: 0.8, codigoProveedor: 'B-1', cantidadMinima: 12 });
    expect(cuerpo['precio']).toBeUndefined();
    expect(cuerpo['stock']).toBeUndefined();
  });

  it('envía stockMin: 0 cuando el stock mínimo está vacío (POST /productos lo exige)', () => {
    const form = llenar('crear');
    form.patchValue({ nombre: 'Proteína', categoriaId: 'SUP', precio: 25 });
    expect(cuerpoProducto(form.getRawValue(), 'crear')['stockMin']).toBe(0);
    const catalogo = llenar('proveedor');
    catalogo.patchValue({ nombre: 'Barra', categoriaId: 'SNK', costoUnit: 1 });
    expect(cuerpoCatalogo(catalogo.getRawValue())['stockMin']).toBe(0);
    form.patchValue({ stockMin: 5 });
    expect(cuerpoProducto(form.getRawValue(), 'crear')['stockMin']).toBe(5);
  });

  it('al editar, vaciar la imagen la quita (null); al crear no se envía', () => {
    const form = llenar('editar');
    expect(cuerpoProducto(form.getRawValue(), 'editar')['imagenUrl']).toBeNull();
    expect(cuerpoProducto(form.getRawValue(), 'crear')['imagenUrl']).toBeUndefined();
    form.patchValue({ imagenUrl: 'https://ejemplo.com/a.png' });
    expect(cuerpoProducto(form.getRawValue(), 'editar')['imagenUrl']).toBe('https://ejemplo.com/a.png');
  });

  it('exige la fecha de caducidad solo cuando caduca y el stock sube', () => {
    const form = llenar('editar');
    form.patchValue({ controlaCaducidad: true, stock: 10 });
    expect(faltaFechaCaducidad(form.getRawValue(), 10)).toBe(false);
    expect(faltaFechaCaducidad(form.getRawValue(), 5)).toBe(true);
    form.patchValue({ fechaCaducidad: '2027-01-31' });
    expect(faltaFechaCaducidad(form.getRawValue(), 5)).toBe(false);
  });

  it('estadoStock distingue sin stock, stock mínimo y unidades caducadas', () => {
    expect(estadoStock({ stock: 0 }).nivel).toBe('sin');
    expect(estadoStock({ stock: 3, stockMin: 5 }).nivel).toBe('minimo');
    expect(estadoStock({ stock: 10, stockVendible: 7 }).nivel).toBe('caducadas');
    expect(estadoStock({ stock: 10, stockMin: 2 }).nivel).toBe('normal');
  });
});

describe('listado de productos', () => {
  const filas = [
    { id: 'B', nombre: 'Barra', proximaCaducidad: '2027-03-01', diasParaCaducar: 90 },
    { id: 'A', nombre: 'Agua', proximaCaducidad: '2026-12-20', diasParaCaducar: 10 },
    { id: 'C', nombre: 'Creatina', proximaCaducidad: null, diasParaCaducar: null },
    { id: 'D', nombre: 'Doble', proximaCaducidad: '2026-11-01', diasParaCaducar: -5 },
  ];
  it('ordena por caducidad (los que no caducan al final) o por nombre', () => {
    expect(ordenarProductos(filas, 'caducidad').map((p) => p['id'])).toEqual(['D', 'A', 'B', 'C']);
    expect(ordenarProductos(filas, 'nombre').map((p) => p['id'])).toEqual(['A', 'B', 'C', 'D']);
  });
  it('filtra por caducar (0 a 30 días) y caducados', () => {
    expect(filtrarPorCaducidad(filas, 'porCaducar').map((p) => p['id'])).toEqual(['A']);
    expect(filtrarPorCaducidad(filas, 'caducados').map((p) => p['id'])).toEqual(['D']);
  });
});

describe('desactivar producto', () => {
  let admin: Record<string, jest.Mock>;
  let fixture: ComponentFixture<Productos>;

  beforeEach(async () => {
    admin = {
      productos: jest.fn(() => of({ data: [{ id: 'PF1', nombre: 'Agua', estado: 'A', stock: 5 }], pagination: { page: 1, total: 1, totalPages: 1 } })),
      categorias: jest.fn(() => of([])),
      tablaOpciones: jest.fn(() => of([])),
      desactivarProducto: jest.fn(() => of({})),
    };
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AdminApi, useValue: admin },
        { provide: PermisosService, useValue: { puede: () => true, esAdm: () => true } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}), data: {} } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Productos);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('el filtro de estado solo ofrece A e I (GET /admin/productos no acepta P)', () => {
    const valores = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLOptionElement>('#filtro-estado option')).map((o) => o.value);
    expect(valores).toEqual(['', 'porCaducar', 'caducados', 'A', 'I']);
    expect(valores).not.toContain('P');
  });

  function accionDesactivar(): AccionFila {
    const acciones = (fixture.componentInstance as unknown as { acciones: (p: object) => AccionFila[] }).acciones({ id: 'PF1', nombre: 'Agua', estado: 'A' });
    return acciones.find((a) => a.texto === 'Desactivar') as AccionFila;
  }

  it('explica que dejará de mostrarse en la tienda y solo llama a la API al confirmar', async () => {
    const accion = accionDesactivar();
    expect(accion.peligro).toBe(true);
    expect(accion.confirmar?.mensaje).toContain('Dejará de mostrarse en la tienda');

    const filaFixture = TestBed.createComponent(AccionesFila);
    filaFixture.componentRef.setInput('acciones', [accion]);
    filaFixture.detectChanges();
    const dialogo = TestBed.inject(DialogoService);

    // Cancelar: no se llama a la API.
    const cancelada = filaFixture.componentInstance.ejecutar(accion);
    expect(dialogo.solicitud()).not.toBeNull();
    dialogo.responder(false);
    await cancelada;
    expect(admin['desactivarProducto']).not.toHaveBeenCalled();

    // Confirmar: ahora sí.
    const confirmada = filaFixture.componentInstance.ejecutar(accion);
    dialogo.responder(true);
    await confirmada;
    expect(admin['desactivarProducto']).toHaveBeenCalledWith('PF1');
  });
});

describe('editar producto lleva al formulario', () => {
  let fixture: ComponentFixture<Productos>;
  let scroll: jest.Mock;

  beforeEach(async () => {
    scroll = jest.fn();
    Element.prototype.scrollIntoView = scroll;
    const admin = {
      productos: jest.fn(() => of({ data: [{ id: 'PF1', nombre: 'Agua', estado: 'A', stock: 5 }], pagination: { page: 1, total: 1, totalPages: 1 } })),
      producto: jest.fn(() => of({ data: { id: 'PF1', nombre: 'Agua', estado: 'A', precio: 1, categoriaId: 'BEB' } })),
      categorias: jest.fn(() => of([])),
      tablaOpciones: jest.fn(() => of([])),
    };
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AdminApi, useValue: admin },
        { provide: PermisosService, useValue: { puede: () => true, esAdm: () => true } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}), data: {} } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Productos);
    fixture.autoDetectChanges();
    await estable();
  });

  /** Espera a que terminen las cargas asíncronas y el renderizado. */
  async function estable(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r));
      await fixture.whenStable();
    }
  }

  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  const el = () => fixture.nativeElement as HTMLElement;

  it('al pulsar Editar desplaza al formulario, enfoca el primer campo y muestra el aviso; al cancelar vuelve a la tabla y a la fila', async () => {
    // «Editar» está en el menú «⋯» de la fila.
    const mas = el().querySelector<HTMLButtonElement>('app-acciones-fila button.mas') as HTMLButtonElement;
    mas.click();
    await estable();
    const boton = [...el().querySelectorAll<HTMLButtonElement>('app-acciones-fila button')].find((b) => b.textContent?.includes('Editar')) as HTMLButtonElement;
    boton.focus();
    boton.click();
    await estable();

    const zona = el().querySelector('#zona-formulario-producto') as HTMLElement;
    expect(zona).not.toBeNull();
    expect(scroll.mock.contexts).toContain(zona);
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'smooth', block: 'start' });
    expect(zona.contains(document.activeElement)).toBe(true);
    expect(['INPUT', 'SELECT', 'TEXTAREA']).toContain(document.activeElement?.tagName);
    expect(zona.textContent).toContain('Editando: Agua (PF1)');

    scroll.mockClear();
    const cancelar = [...zona.querySelectorAll('button')].find((b) => b.textContent?.includes('Cancelar edición')) as HTMLButtonElement;
    cancelar.click();
    await estable();

    expect(scroll.mock.contexts).toContain(el().querySelector('#titulo-listado'));
    expect(el().textContent).not.toContain('Editando:');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Más acciones (Editar: producto Agua (PF1))');
  });

  it('Nuevo producto también desplaza al formulario', async () => {
    const nuevo = [...el().querySelectorAll('button')].find((b) => b.textContent?.includes('Nuevo producto')) as HTMLButtonElement;
    nuevo.click();
    await estable();
    expect(scroll.mock.contexts).toContain(el().querySelector('#zona-formulario-producto'));
    expect(el().querySelector('#zona-formulario-producto')?.contains(document.activeElement)).toBe(true);
  });
});

describe('proveedores recién asignados', () => {
  const codigo = (p: Record<string, unknown>) => String(p['proveedorId']);
  const nombre = (p: Record<string, unknown>) => String(p['nombre']);
  it('avisa solo de los nuevos con costo pactado en $0', () => {
    const filas = [{ proveedorId: 'A', nombre: 'Viejo', costoUnit: 0 }, { proveedorId: 'B', nombre: 'Nuevo sin costo', costoUnit: 0 }, { proveedorId: 'C', nombre: 'Nuevo con costo', costoUnit: 1.5 }, { proveedorId: 'D', nombre: 'Sin dato' }];
    expect(recienSinCosto(['A'], filas, codigo, nombre)).toEqual([{ id: 'B', nombre: 'Nuevo sin costo' }, { id: 'D', nombre: 'Sin dato' }]);
    expect(costoPactado({ costoUnit: '2.5' })).toBe(2.5);
  });
});
