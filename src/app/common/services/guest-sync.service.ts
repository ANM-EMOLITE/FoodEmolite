import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, switchMap, tap, timeout } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { URL_ENDPOINT } from '../constants/url-endpoint';
import { BaseResponse, DeviceLoginRequest, GuestSyncPreview, GuestSyncRequest, GuestSyncResult, LoginResponse } from '../models/auth.model';
import { AuthService } from './auth.service';
import { GuestService } from './guest.service';

const DEVICE_SECRET_KEY = 'device_secret';
const SKIP_DEVICE_LOGIN_KEY = 'device_login_skip';
const DEVICE_LOGIN_TIMEOUT = 8000;

@Injectable({
  providedIn: 'root'
})
export class GuestSyncService {
  private readonly apiService = inject(ApiService);
  private readonly authService = inject(AuthService);
  private readonly guestService = inject(GuestService);

  readonly preview = signal<GuestSyncPreview | null>(null);
  readonly autoLoggedIn = signal(false);

  /** Mở web lại khi chưa đăng nhập: thiết bị đã đồng bộ với tài khoản nào thì tự đăng nhập tài khoản đó. */
  autoLogin(): Observable<unknown> {
    const deviceId = this.guestService.guestToken();
    const deviceSecret = localStorage.getItem(DEVICE_SECRET_KEY);
    const path = window.location.pathname;
    const onAuthPage = path.startsWith(`/${URL_ENDPOINT.LOGIN}`) || path.startsWith(`/${URL_ENDPOINT.REGISTER}`);

    if (this.authService.isLoggedIn() || !deviceId || !deviceSecret || onAuthPage || sessionStorage.getItem(SKIP_DEVICE_LOGIN_KEY)) {
      return of(null);
    }

    return this.apiService
      .post<BaseResponse<LoginResponse>, DeviceLoginRequest>(API_ENDPOINT.AUTH.DEVICE_LOGIN, { deviceId, deviceSecret })
      .pipe(
        timeout(DEVICE_LOGIN_TIMEOUT),
        tap(response => {
          if (response.isSuccess && response.data) {
            this.authService.setToken(response.data.token);
            this.autoLoggedIn.set(true);
          } else {
            localStorage.removeItem(DEVICE_SECRET_KEY);
          }
        }),
        catchError(() => of(null))
      );
  }

  skipAutoLogin(): void {
    sessionStorage.setItem(SKIP_DEVICE_LOGIN_KEY, '1');
  }

  needsSync(): Observable<boolean> {
    const deviceId = this.guestService.guestToken();

    this.preview.set(null);

    if (!deviceId) {
      return of(false);
    }

    const user$ = this.authService.currentUser()
      ? of(this.authService.currentUser())
      : this.authService.verify().pipe(map(response => response.data));

    return user$.pipe(
      switchMap(user => {
        if (user) localStorage.removeItem(this.dismissedKey(user.id, deviceId));

        if (user?.role !== 'User' || sessionStorage.getItem(this.dismissedKey(user.id, deviceId))) {
          return of(false);
        }

        return this.apiService
          .post<BaseResponse<GuestSyncPreview>, GuestSyncRequest>(API_ENDPOINT.AUTH.GUEST_SYNC_PREVIEW, { deviceId })
          .pipe(
            map(response => {
              this.preview.set(response.data);
              return !!response.data?.needsSync;
            })
          );
      }),
      catchError(() => of(false))
    );
  }

  sync(): Observable<BaseResponse<GuestSyncResult>> {
    return this.apiService
      .post<BaseResponse<GuestSyncResult>, GuestSyncRequest>(API_ENDPOINT.AUTH.GUEST_SYNC, { deviceId: this.guestService.getGuestToken() })
      .pipe(
        tap(response => {
          if (response.isSuccess && response.data) {
            localStorage.setItem(DEVICE_SECRET_KEY, response.data.deviceSecret);
            this.guestService.customerName.set('');
          }
        })
      );
  }

  dismiss(): void {
    const user = this.authService.currentUser();

    if (user) {
      sessionStorage.setItem(this.dismissedKey(user.id, this.guestService.getGuestToken()), '1');
    }
  }

  private dismissedKey(accountId: number, deviceId: string): string {
    return `guest_sync_dismissed:${accountId}:${deviceId}`;
  }
}
