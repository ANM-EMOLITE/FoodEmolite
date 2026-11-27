import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environment/environment';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { URL_ENDPOINT } from '../constants/url-endpoint';
import { AGENT_STORE_FREE_PATHS, AGENT_VALIDATION_CODE } from './agent.guard';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('access_token');

  // Chỉ gắn token khi gọi BE của mình — không gửi token sang API bên ngoài (VietQR, danh mục tỉnh thành, bản đồ...)
  if (!token || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const authService = inject(AuthService);
  const toastService = inject(ToastService);
  const router = inject(Router);

  const clonedRequest = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });

  return next(clonedRequest).pipe(
    catchError((error: HttpErrorResponse) => {
      const code = error.error?.data;
      const message = error.error?.message;

      const inAgentArea = router.url.startsWith(`/${URL_ENDPOINT.AGENT}`) || router.url.startsWith(`/${URL_ENDPOINT.POS}`);

      if (error.status === 401 && inAgentArea) {
        authService.logout();
        toastService.error(message || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
        router.navigate([`/${URL_ENDPOINT.LOGIN}`]);
      }

      if (error.status === 403
        && (code === AGENT_VALIDATION_CODE.StoreNotFound || code === AGENT_VALIDATION_CODE.StoreNotApproved)) {
        const onFreePage = AGENT_STORE_FREE_PATHS.some(path => router.url.startsWith(`/${URL_ENDPOINT.AGENT}/${path}`));

        if (!onFreePage) {
          toastService.error(message);
          router.navigateByUrl(`/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_SETTINGS}/${URL_ENDPOINT.AGENT_STORE}`);
        }
      }

      return throwError(() => error);
    })
  );
};
