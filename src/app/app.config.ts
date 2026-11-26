import {
  ApplicationConfig,
  importProvidersFrom,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { authInterceptor } from './common/guard/auth.interceptor';
import { LucideAngularModule } from 'lucide-angular';
import { APP_ICONS } from './common/constants/app-icons';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes),
    importProvidersFrom(LucideAngularModule.pick(APP_ICONS)),
    provideHttpClient(
      withInterceptors([
        authInterceptor
      ])
    )
  ]
};