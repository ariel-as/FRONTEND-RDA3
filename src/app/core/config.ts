// Constantes de config.js de la referencia.
export const API_TIMEOUT_MS = 10000;
// Render duerme el servicio gratuito: la primera petición de la sesión puede tardar cerca de un minuto.
export const API_TIMEOUT_DESPERTAR_MS = 60000;
// Tiempo de espera antes de anunciar que el servidor se está despertando.
export const API_AVISO_DESPERTAR_MS = 2500;

// Cuenta para transferencias que se muestra en el checkout y en el cobro del panel. La API no la expone.
// Cuenta de prueba: datos ficticios para el proyecto.
export const CUENTA_TRANSFERENCIA = {
  banco: 'Banco Pichincha',
  tipo: 'Cuenta de ahorros',
  numero: '2205871430',
  titular: 'Lenin Caiza',
  ruc: '1799999999',
} as const;
