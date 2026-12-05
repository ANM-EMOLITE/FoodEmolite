import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse } from '../models/base-response.model';
import { CustomerNotification, CustomerNotificationList, CustomerNotificationType } from '../models/customer-notification.model';
import { AuthService } from './auth.service';
import { GuestService } from './guest.service';
import { RealtimeService } from './realtime.service';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class UserNotificationService {
    private readonly apiService = inject(ApiService);
    private readonly authService = inject(AuthService);
    private readonly guestService = inject(GuestService);
    private readonly realtimeService = inject(RealtimeService);
    private readonly toastService = inject(ToastService);

    readonly items = signal<CustomerNotification[]>([]);
    readonly unreadCount = signal(0);
    readonly unreadCancelledCount = signal(0);
    readonly loading = signal(false);

    /** Gọi một lần ở layout người dùng: giữ kết nối realtime và tải thông báo theo tài khoản / thiết bị hiện tại. */
    start(destroyRef: DestroyRef): void {
        this.realtimeService.connect();

        this.realtimeService.customerNotification$
            .pipe(takeUntilDestroyed(destroyRef))
            .subscribe(notification => {
                this.items.update(list => [notification, ...list.filter(x => x.id !== notification.id)].slice(0, 30));
                this.unreadCount.update(x => x + 1);

                if (notification.type === 'ORDER_CANCELLED') {
                    this.unreadCancelledCount.update(x => x + 1);
                    this.toastService.error(`Đơn ${notification.orderCode} đã bị ${notification.storeName || 'cửa hàng'} huỷ`);
                }
            });

        const watcher = effect(() => {
            const loggedIn = this.authService.isLoggedIn();
            const deviceId = this.guestService.guestToken();

            untracked(() => {
                this.realtimeService.joinCustomerGroup(loggedIn ? null : deviceId);
                this.load();
            });
        });

        destroyRef.onDestroy(() => {
            watcher.destroy();
            this.realtimeService.disconnect();
        });
    }

    load(): void {
        const request = this.request<BaseResponse<CustomerNotificationList>>(API_ENDPOINT.CUSTOMER_NOTIFICATION.MY, API_ENDPOINT.CUSTOMER_NOTIFICATION.GUEST, 'get');

        if (!request) {
            this.clear();
            return;
        }

        this.loading.set(true);
        request.subscribe({
            next: response => {
                this.loading.set(false);
                if (!response.isSuccess || !response.data) return;
                this.items.set(response.data.items);
                this.unreadCount.set(response.data.unreadCount);
                this.unreadCancelledCount.set(response.data.unreadCancelledCount);
            },
            error: () => this.loading.set(false)
        });
    }

    markRead(type: CustomerNotificationType | null = null): void {
        if (type === 'ORDER_CANCELLED' ? !this.unreadCancelledCount() : !this.unreadCount()) return;

        const request = this.request<BaseResponse<string>>(API_ENDPOINT.CUSTOMER_NOTIFICATION.MY_READ, API_ENDPOINT.CUSTOMER_NOTIFICATION.GUEST_READ, 'put', type);
        if (!request) return;

        const readCount = this.items().filter(x => !x.isRead && (!type || x.type === type)).length;
        this.items.update(list => list.map(x => !type || x.type === type ? { ...x, isRead: true } : x));
        this.unreadCount.update(x => type ? Math.max(0, x - readCount) : 0);
        this.unreadCancelledCount.set(0);

        request.subscribe();
    }

    private request<T>(myEndpoint: string, guestEndpoint: string, method: 'get' | 'put', type: string | null = null): Observable<T> | null {
        const query = type ? `type=${type}` : '';

        if (this.authService.isLoggedIn()) {
            return method === 'get'
                ? this.apiService.get<T>(myEndpoint, { pageSize: 30 })
                : this.apiService.put<T, object>(`${myEndpoint}${query ? '?' + query : ''}`, {});
        }

        const deviceId = this.guestService.guestToken();
        if (!deviceId) return null;

        const deviceQuery = `deviceId=${encodeURIComponent(deviceId)}`;
        return method === 'get'
            ? this.apiService.get<T>(guestEndpoint, { deviceId, pageSize: 30 })
            : this.apiService.put<T, object>(`${guestEndpoint}?${deviceQuery}${query ? '&' + query : ''}`, {});
    }

    private clear(): void {
        this.items.set([]);
        this.unreadCount.set(0);
        this.unreadCancelledCount.set(0);
    }
}
