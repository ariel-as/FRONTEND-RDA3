import { FormControl, FormGroup, ValidatorFn } from '@angular/forms';
import {
  cedulaEcuatorianaValida,
  mensajeDeErrores,
  validarCedula,
  validarCedulaORuc,
  validarCoincidencia,
  validarCorreo,
  validarEnteroPositivo,
  validarFecha,
  validarMonto,
  validarTelefono,
} from './validators';

const errores = (fn: ValidatorFn, valor: unknown) => fn(new FormControl(valor));

describe('validadores', () => {
  describe('cédula', () => {
    it('acepta una cédula válida y vacío', () => {
      expect(cedulaEcuatorianaValida('1710034065')).toBe(true);
      expect(errores(validarCedula(), '1710034065')).toBeNull();
      expect(errores(validarCedula(), '')).toBeNull();
    });
    it('rechaza formato, provincia y dígito verificador', () => {
      expect(errores(validarCedula(), '12345')).toEqual({ cedulaFormato: true });
      expect(errores(validarCedula(), 'abcdefghij')).toEqual({ cedulaFormato: true });
      expect(errores(validarCedula(), '9910034065')).toEqual({ cedulaInvalida: true });
      expect(errores(validarCedula(), '1710034066')).toEqual({ cedulaInvalida: true });
    });
  });

  describe('cédula o RUC', () => {
    it('acepta 10 o 13 dígitos', () => {
      expect(errores(validarCedulaORuc(), '1710034065')).toBeNull();
      expect(errores(validarCedulaORuc(), '1710034065001')).toBeNull();
    });
    it('rechaza otras longitudes y letras', () => {
      expect(errores(validarCedulaORuc(), '17100340650')).toEqual({ cedulaORuc: true });
      expect(errores(validarCedulaORuc(), '171003406a')).toEqual({ cedulaORuc: true });
    });
  });

  it('correo', () => {
    expect(errores(validarCorreo(), 'ana@correo.com')).toBeNull();
    expect(errores(validarCorreo(), 'ana@correo')).toEqual({ correo: true });
    expect(errores(validarCorreo(), 'ana correo.com')).toEqual({ correo: true });
  });

  it('teléfono: 10 dígitos que empiezan por 09', () => {
    expect(errores(validarTelefono(), '0991234567')).toBeNull();
    expect(errores(validarTelefono(), '0291234567')).toEqual({ telefono: true });
  });

  it('montos, enteros positivos y fechas', () => {
    expect(errores(validarMonto(), '12.50')).toBeNull();
    expect(errores(validarMonto(), '12.505')).toEqual({ monto: true });
    expect(errores(validarMonto(1), '0.5')).toEqual({ montoMinimo: { min: 1 } });
    expect(errores(validarEnteroPositivo(20), '5')).toBeNull();
    expect(errores(validarEnteroPositivo(20), '0')).toEqual({ enteroPositivo: true });
    expect(errores(validarEnteroPositivo(20), '21')).toEqual({ enteroMaximo: { max: 20 } });
    expect(errores(validarFecha(), '2026-02-28')).toBeNull();
    expect(errores(validarFecha(), '2026-02-30')).toEqual({ fecha: true });
    expect(errores(validarFecha({ max: '2026-01-01' }), '2026-06-01')).toEqual({ fechaMaxima: { max: '2026-01-01' } });
  });

  it('coincidencia entre dos campos', () => {
    const f = new FormGroup({ a: new FormControl('x'), b: new FormControl('y', validarCoincidencia('a')) });
    expect(f.controls.b.errors).toEqual({ coincidencia: true });
    f.controls.b.setValue('x');
    expect(f.controls.b.errors).toBeNull();
  });

  it('los mensajes dicen qué pasó', () => {
    expect(mensajeDeErrores({ required: true })).toBe('Este campo es obligatorio.');
    expect(mensajeDeErrores({ cedulaORuc: true })).toContain('13 dígitos');
    expect(mensajeDeErrores({ servidor: 'Cédula repetida' })).toBe('Cédula repetida');
    expect(mensajeDeErrores(null)).toBe('');
  });
});
