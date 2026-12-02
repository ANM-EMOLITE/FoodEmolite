import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateChildFn, CanActivateFn, RedirectCommand, Router, UrlTree } from '@angular/router';
import { catchError, map, Observable, of, switchMap } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { ProfileService } from '../services/profile.service';
import { ToastService } from '../services/toast.service';
import { URL_ENDPOINT } from '../constants/url-endpoint';

export const AGENT_VALIDATION_CODE = {
    Unauthorized: 'UNAUTHORIZED',
    TokenExpired: 'TOKEN_EXPIRED',
    StoreNotFound: 'STORE_NOT_FOUND',
    StoreNotApproved: 'STORE_NOT_APPROVED',
    StoreHidden: 'STORE_HIDDEN'
} as const;

export const AGENT_STORE_FREE_PATHS: string[] = [
    URL_ENDPOINT.AGENT_PROFILE,
    URL_ENDPOINT.AGENT_STORE,
    URL_ENDPOINT.AGENT_SETTINGS,
    URL_ENDPOINT.AGENT_SETTINGS_PASSWORD,
    URL_ENDPOINT.AGENT_SETTINGS_BANK
];

let approvedToken: string | null = null;

export function isTokenExpired(token: string): boolean {
    try {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
    } catch {
        return true;
    }
}

export function validateAgent(requireStore: boolean): Observable<true | UrlTree | RedirectCommand> {
    const authService = inject(AuthService);
    const profileService = inject(ProfileService);
    const toastService = inject(ToastService);
    const router = inject(Router);

    const loginUrl = router.createUrlTree([`/${URL_ENDPOINT.LOGIN}`]);
    const storeUrl = router.parseUrl(`/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_SETTINGS}/${URL_ENDPOINT.AGENT_STORE}`);
    const token = authService.token();
    const errorPage = (page: string) => new RedirectCommand(router.parseUrl(`/${page}`), { skipLocationChange: true });

    if (!token) {
        return of(errorPage(URL_ENDPOINT.ERROR_401));
    }

    if (isTokenExpired(token)) {
        authService.logout();
        toastService.error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
        return of(loginUrl);
    }

    if (approvedToken === token) {
        return of(true);
    }

    const verify$ = authService.currentUser()
        ? of(authService.currentUser())
        : authService.verify().pipe(map(res => res.isSuccess ? res.data ?? null : null));

    return verify$.pipe(
        switchMap(user => {
            if (!user) {
                authService.logout();
                toastService.error('Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại');
                return of(loginUrl);
            }

            if (user.role !== 'Agent') {
                return of(errorPage(URL_ENDPOINT.ERROR_403));
            }

            return profileService.getMyProfile().pipe(
                map(res => {
                    const store = res.data?.store;

                    // Cửa hàng bị admin ẩn: chặn toàn bộ khu vực đại lý (kể cả trang cài đặt), chỉ còn trang xin mở lại.
                    if (store && !store.isActive) {
                        return errorPage(URL_ENDPOINT.STORE_HIDDEN);
                    }

                    if (!requireStore) {
                        return true as const;
                    }

                    if (!store) {
                        toastService.error('Bạn chưa có thông tin cửa hàng, vui lòng tạo cửa hàng trước');
                        return storeUrl;
                    }

                    if (!store.isApproved) {
                        toastService.error('Cửa hàng của bạn chưa được duyệt');
                        return storeUrl;
                    }

                    approvedToken = token;
                    return true as const;
                })
            );
        }),
        catchError(() => {
            authService.logout();
            return of(loginUrl);
        })
    );
}

function requiresStore(route: ActivatedRouteSnapshot): boolean {
    const path = route.routeConfig?.path ?? '';
    return !AGENT_STORE_FREE_PATHS.includes(path);
}

export const agentGuard: CanActivateFn = () => validateAgent(false);

export const agentStoreGuard: CanActivateChildFn = (childRoute) => validateAgent(requiresStore(childRoute));

export const agentPosGuard: CanActivateFn = () => validateAgent(true);
