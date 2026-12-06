import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { errorInterceptor } from '../interceptors/error.interceptor';
import { timeoutInterceptor } from '../interceptors/timeout.interceptor';

/** Proveedores comunes de las pruebas con HTTP: los tres interceptores reales y el backend simulado. */
export function proveedoresHttp(): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter([]),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor, timeoutInterceptor])),
    provideHttpClientTesting(),
  ];
}

