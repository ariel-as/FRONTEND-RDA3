import { TestBed } from '@angular/core/testing';
import { ApiError } from '../../core/models/api.models';
import { CampoDialogo, FormularioDialogoService, construirGrupo, valoresDe } from './formulario-dialogo.service';

const campos: CampoDialogo[] = [
  { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, maxlength: 10 },
  { nombre: 'cantidad', etiqueta: 'Cantidad', tipo: 'number', min: 1 },
  { nombre: 'cedula', etiqueta: 'Cédula', patron: '^\\d{10}$', mensajePatron: 'Escribe 10 dígitos.' },
  { nombre: 'activo', etiqueta: 'Activo', tipo: 'checkbox' },
];

describe('FormularioDialogoService', () => {
  let servicio: FormularioDialogoService;
  beforeEach(() => {
    TestBed.configureTestingModule({});
    servicio = TestBed.inject(FormularioDialogoService);
  });

  it('un campo requerido vacío no deja enviar y no llama a alConfirmar', async () => {
    const alConfirmar = jest.fn().mockResolvedValue('ok');
    void servicio.abrir({ titulo: 'T', campos, alConfirmar });
    expect(await servicio.enviar()).toBe(false);
    expect(alConfirmar).not.toHaveBeenCalled();
    expect(servicio.solicitud()?.form.controls['nombre'].errors).toEqual({ required: true });
  });

  it('valida min y patrón con su mensaje', () => {
    const form = construirGrupo(campos);
    form.patchValue({ nombre: 'Ana', cantidad: 0, cedula: '123' });
    expect(form.controls['cantidad'].errors?.['min']).toBeTruthy();
    expect(form.controls['cedula'].errors).toEqual({ patron: 'Escribe 10 dígitos.' });
    form.patchValue({ cantidad: 2, cedula: '1234567890' });
    expect(form.valid).toBe(true);
  });

  it('entrega números como número, vacío como indefinido y casillas como booleano', () => {
    const form = construirGrupo(campos);
    form.patchValue({ nombre: ' Ana ', cantidad: '3' });
    expect(valoresDe(campos, form)).toMatchObject({ nombre: 'Ana', cantidad: 3, activo: false });
    form.patchValue({ cantidad: '' });
    expect(valoresDe(campos, form)['cantidad']).toBeUndefined();
  });

  it('con datos válidos llama a alConfirmar, cierra y devuelve el mensaje de éxito', async () => {
    const alConfirmar = jest.fn().mockResolvedValue({ id: 1 });
    const mensaje = servicio.formulario({ titulo: 'T', campos, alConfirmar, exito: (r: { id: number }) => `Creado ${r.id}` });
    servicio.solicitud()?.form.patchValue({ nombre: 'Ana', cedula: '1234567890' });
    expect(await servicio.enviar()).toBe(true);
    expect(await mensaje).toBe('Creado 1');
    expect(servicio.solicitud()).toBeNull();
  });

  it('un error del servidor con detalles queda junto al campo y el diálogo sigue abierto', async () => {
    const error = new ApiError({ status: 400, mensaje: 'Datos inválidos', detalles: [{ campo: 'cedula', mensaje: 'La cédula ya existe.' }] });
    void servicio.abrir({ titulo: 'T', campos, alConfirmar: () => Promise.reject(error) });
    servicio.solicitud()?.form.patchValue({ nombre: 'Ana' });
    expect(await servicio.enviar()).toBe(false);
    expect(servicio.solicitud()?.form.controls['cedula'].errors).toEqual({ servidor: 'La cédula ya existe.' });
    expect(servicio.errorGeneral()).toBe('Datos inválidos');
    expect(servicio.ocupado()).toBe(false);
  });

  it('un error sin detalles se muestra como mensaje general', async () => {
    void servicio.abrir({ titulo: 'T', campos, alConfirmar: () => Promise.reject(new ApiError({ status: 409, mensaje: 'Stock insuficiente' })) });
    servicio.solicitud()?.form.patchValue({ nombre: 'Ana' });
    await servicio.enviar();
    expect(servicio.errorGeneral()).toBe('Stock insuficiente');
  });

  it('cancelar cierra y devuelve null', async () => {
    const r = servicio.abrir({ titulo: 'T', campos });
    servicio.cancelar();
    expect(await r).toBeNull();
  });
});
