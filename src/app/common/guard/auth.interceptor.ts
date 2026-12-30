import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../environment/environment';
import { AuthService } from '../services/auth.service';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ProfileService } from '../services/profile.service';
import { ServerWakeService } from '../services/server-wake.service';
import { ToastService } from '../services/toast.service';
import { URL_ENDPOINT } from '../constants/url-endpoint';
import { AGENT_STORE_FREE_PATHS, AGENT_VALIDATION_CODE } from './agent.guard';

const BACKGROUND_API_PARTS = ['/payment-status', '/store-notifications'];

let permissionReload = false;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('access_token');

  // Chỉ gắn token / xử lý lỗi khi gọi BE của mình — không đụng tới API bên ngoài (VietQR, danh mục tỉnh thành, bản đồ...)
  if (!req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const authService = inject(AuthService);
  const toastService = inject(ToastService);
  const router = inject(Router);
  const profileService = inject(ProfileService);
  const serverWakeService = inject(ServerWakeService);

  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  const isAuthApi = req.url.startsWith(`${environment.apiUrl}/auth/`);
  const isBackgroundApi = BACKGROUND_API_PARTS.some(part => req.url.includes(part));

  // Chỉ tự gọi lại request đọc dữ liệu; đặt đơn, thanh toán mà gọi lại có thể bị trùng.
  const isRead = req.method === 'GET' || req.url.endsWith('/search') || req.url === `${environment.apiUrl}/${API_ENDPOINT.AUTH.VERIFY}`;
  const canResend = isRead && !isBackgroundApi;

  // Giữ nguyên URL trên thanh địa chỉ để "Thử lại" tải lại đúng trang đang xem (vd: link đặt món ?link=...).
  const showErrorPage = (page: string) => router.navigate([`/${page}`], { skipLocationChange: true });

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => error.status === 0 && canResend && navigator.onLine
      ? serverWakeService.ready$.pipe(switchMap(() => next(request)))
      : throwError(() => error)),
    tap(event => {
      if (req.method !== 'GET' && event instanceof HttpResponse) profileService.clearMyProfileCache();
    }),
    catchError((error: HttpErrorResponse) => {
      const code = error.error?.data;
      const message = error.error?.message;

      // Lúc F5 router.url vẫn là '/' → đọc URL thật trên thanh địa chỉ.
      const path = window.location.pathname;
      const inAgentArea = path.startsWith(`/${URL_ENDPOINT.AGENT}`) || path.startsWith(`/${URL_ENDPOINT.POS}`);
      const onErrorPage = [URL_ENDPOINT.ERROR_401, URL_ENDPOINT.ERROR_403, URL_ENDPOINT.ERROR_500, URL_ENDPOINT.STORE_HIDDEN].some(p => router.url === `/${p}`);

      if (isAuthApi || onErrorPage) {
        return throwError(() => error);
      }

      if (error.status === 401 && token) {
        authService.logout();

        if (inAgentArea) {
          toastService.error(message || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
          router.navigate([`/${URL_ENDPOINT.LOGIN}`]);
        } else {
          showErrorPage(URL_ENDPOINT.ERROR_401);
        }
      }

      if (error.status === 403) {
        if (code === AGENT_VALIDATION_CODE.PermissionDenied) {
          // Chủ cửa hàng vừa đổi quyền: tải lại quyền để menu và nút khớp ngay, giữ nguyên trang đang xem.
          if (!permissionReload) {
            permissionReload = true;
            toastService.error(message || 'Bạn không có quyền thực hiện chức năng này');
            authService.verify().pipe(finalize(() => permissionReload = false)).subscribe({ error: () => undefined });
          }
        } else if (code === AGENT_VALIDATION_CODE.StoreHidden) {
          showErrorPage(URL_ENDPOINT.STORE_HIDDEN);
        } else if (code === AGENT_VALIDATION_CODE.StoreNotFound || code === AGENT_VALIDATION_CODE.StoreNotApproved) {
          const onFreePage = AGENT_STORE_FREE_PATHS.some(p => path.startsWith(`/${URL_ENDPOINT.AGENT}/${p}`));

          if (!onFreePage) {
            toastService.error(message);
            router.navigateByUrl(`/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_SETTINGS}/${URL_ENDPOINT.AGENT_STORE}`);
          }
        } else {
          showErrorPage(URL_ENDPOINT.ERROR_403);
        }
      }

      // Chỉ chuyển trang khi lỗi lúc tải dữ liệu (GET); lỗi khi lưu thì để trang tự báo, tránh mất dữ liệu đang nhập.
      // Request chạy ngầm (kiểm tra thanh toán, thông báo) lỗi thì bỏ qua, lần gọi sau tự thử lại.
      if (error.status >= 500 && req.method === 'GET' && !isBackgroundApi) {
        showErrorPage(URL_ENDPOINT.ERROR_500);
      }

      return throwError(() => error);
    })
  );
};
