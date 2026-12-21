import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateChildFn, CanActivateFn, RedirectCommand, Router, UrlTree } from '@angular/router';
import { catchError, map, Observable, of, switchMap } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { ProfileService } from '../services/profile.service';
import { ToastService } from '../services/toast.service';
import { URL_ENDPOINT } from '../constants/url-endpoint';
import { AGENT_NAV } from '../../layouts/layout-agent/agent-sidebar/agent-sidebar.config';

export const AGENT_VALIDATION_CODE = {
    Unauthorized: 'UNAUTHORIZED',
    TokenExpired: 'TOKEN_EXPIRED',
    StoreNotFound: 'STORE_NOT_FOUND',
    StoreNotApproved: 'STORE_NOT_APPROVED',
    StoreHidden: 'STORE_HIDDEN',
    PermissionDenied: 'PERMISSION_DENIED'
} as const;

export const AGENT_STORE_FREE_PATHS: string[] = [
    URL_ENDPOINT.AGENT_PROFILE,
    URL_ENDPOINT.AGENT_STORE,
    URL_ENDPOINT.AGENT_SETTINGS,
    URL_ENDPOINT.AGENT_SETTINGS_PASSWORD,
    URL_ENDPOINT.AGENT_SETTINGS_BANK
];

let approvedToken: string | null = null;

/** Khai báo ở route.data.permission: mã quyền (chỉ cần có một) hoặc 'owner' = chỉ chủ cửa hàng. */
function hasRoutePermission(authService: AuthService, route?: ActivatedRouteSnapshot): boolean {
    const permission = route?.data['permission'] as string | string[] | undefined;
    if (!permission) return true;

    return permission === 'owner' ? authService.isStoreOwner() : authService.can(...[permission].flat());
}

/** Nhân viên không được xem Tổng quan thì vào trang đầu tiên trong menu mà vai trò được dùng. */
function firstAllowedUrl(authService: AuthService, router: Router, storeRefCode?: string): UrlTree {
    const item = AGENT_NAV.flatMap(entry => entry.children ?? []).find(x => authService.can(...x.permissions));

    if (!item) {
        return router.createUrlTree(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_SETTINGS, URL_ENDPOINT.AGENT_PROFILE]);
    }

    return item.isPos
        ? router.createUrlTree([item.path], { queryParams: { storeRefCode } })
        : router.createUrlTree(['/', URL_ENDPOINT.AGENT, item.path], { queryParams: item.queryParams });
}

export function isTokenExpired(token: string): boolean {
    try {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
    } catch {
        return true;
    }
}

export function validateAgent(requireStore: boolean, route?: ActivatedRouteSnapshot): Observable<true | UrlTree | RedirectCommand> {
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

    const checkPermission = (storeRefCode?: string): true | UrlTree | RedirectCommand => {
        if (hasRoutePermission(authService, route)) return true;

        return route?.routeConfig?.path === URL_ENDPOINT.AGENT_DASHBOARD
            ? firstAllowedUrl(authService, router, storeRefCode)
            : errorPage(URL_ENDPOINT.ERROR_403);
    };

    if (approvedToken === token && authService.currentUser()) {
        return hasRoutePermission(authService, route)
            ? of(true)
            : profileService.getMyProfile().pipe(map(res => checkPermission(res.data?.store?.refCode)));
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

            if (user.role !== 'Agent' && user.role !== 'Staff') {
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
                        return checkPermission(store?.refCode);
                    }

                    // Nhân viên không tự tạo hay sửa cửa hàng được nên không đưa về trang thông tin cửa hàng.
                    if (user.role === 'Staff' && !store?.isApproved) {
                        return errorPage(URL_ENDPOINT.ERROR_403);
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
                    return checkPermission(store.refCode);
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

export const agentStoreGuard: CanActivateChildFn = (childRoute) => validateAgent(requiresStore(childRoute), childRoute);

export const agentPosGuard: CanActivateFn = route => validateAgent(true, route);
