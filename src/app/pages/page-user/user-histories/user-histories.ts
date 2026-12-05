import { LucideAngularModule } from 'lucide-angular';
import {
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    OnDestroy,
    signal,
    ViewChild
} from '@angular/core';
import { Router } from '@angular/router';
import { OrderService } from '../../../common/services/order.service';
import { ToastService } from '../../../common/services/toast.service';
import { CustomerOrderSummary, OrderResponse } from '../../../common/models/order.model';
import {
    getOrderDisplayStatus,
    getOrderDisplayStatusBadgeClass,
    ORDER_DISPLAY_STATUS_TEXT
} from '../../../common/utils/order-status';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { UserOrderPaymentPopupComponent } from './user-order-payment-popup/user-order-payment-popup';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { AuthService } from '../../../common/services/auth.service';
import { GuestService } from '../../../common/services/guest.service';
import { OrderStatus } from '../../../common/enums/order.enum';
import { RealtimeService } from '../../../common/services/realtime.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { UserNotificationService } from '../../../common/services/user-notification.service';
import { OrderReviewService } from '../../../common/services/order-review.service';
import { OrderReview } from '../../../common/models/order-review.model';
import { UserOrderReviewPopupComponent } from './user-order-review-popup/user-order-review-popup';

@Component({
    selector: 'app-page-user-order-history',
    imports: [
        UserOrderPaymentPopupComponent,
        ConfirmPopupComponent,
        UserOrderReviewPopupComponent,
        LucideAngularModule
    ],
    templateUrl: './user-histories.html'
})
export class PageUserOrderHistoryComponent implements OnDestroy {
    private readonly router = inject(Router);
    private readonly orderService = inject(OrderService);
    private readonly toastService = inject(ToastService);
    private readonly authService = inject(AuthService);
    private readonly guestService = inject(GuestService);
    private readonly realtimeService = inject(RealtimeService);
    private readonly orderReviewService = inject(OrderReviewService);

    reviews = signal<Partial<Record<number, OrderReview>>>({});
    reviewTarget = signal<OrderResponse | null>(null);

    cancelTarget = signal<OrderResponse | null>(null);
    cancelling = signal(false);

    orders = signal<OrderResponse[]>([]);
    summary = signal<CustomerOrderSummary | null>(null);
    selectedOrder = signal<OrderResponse | null>(null);

    loading = signal(false);

    page = signal(1);
    pageSize = signal(10);
    totalRecords = signal(0);

    loadingMore = signal(false);
    hasMore = computed(() => this.orders().length < this.totalRecords());

    private observer: IntersectionObserver | null = null;

    @ViewChild('loadMoreSentinel')
    set sentinel(el: ElementRef<HTMLElement> | undefined) {
        this.observer?.disconnect();
        if (!el) return;
        this.observer = new IntersectionObserver(entries => {
            if (entries.some(e => e.isIntersecting)) this.loadMore();
        }, { rootMargin: '200px' });
        this.observer.observe(el.nativeElement);
    }

    ngOnDestroy(): void {
        this.observer?.disconnect();
    }

    constructor() {
        this.loadOrders();
        const notificationService = inject(UserNotificationService);
        effect(() => {
            if (notificationService.unreadCancelledCount() > 0) notificationService.markRead('ORDER_CANCELLED');
        });

        this.realtimeService.connect();
        this.realtimeService.joinCustomerGroup(this.authService.isLoggedIn() ? null : this.guestService.guestToken());
        this.realtimeService.orderStatusChanged$
            .pipe(takeUntilDestroyed())
            .subscribe(({ orderId, orderStatus, totalAmount }) => {
                const patch = (order: OrderResponse) =>
                    order.id === orderId ? { ...order, orderStatus, totalAmount } : order;

                this.orders.update(list => list.map(patch));
                this.selectedOrder.update(order => order && patch(order));
                this.loadSummary();
            });
    }

    loadOrders(): void {
        this.loadSummary();
        this.page.set(1);
        this.loading.set(true);

        this.fetchPage(1).subscribe({
            next: response => {
                this.loading.set(false);
                this.orders.set(response.items ?? []);
                this.totalRecords.set(response.totalRecords);
                this.loadReviews(response.items ?? []);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được lịch sử đơn hàng');
            }
        });
    }

    loadSummary(): void {
        const request = this.authService.isLoggedIn()
            ? this.orderService.getMyOrderSummary()
            : this.orderService.getGuestOrderSummary(this.guestService.getGuestToken());

        request.subscribe({
            next: response => this.summary.set(response.data ?? null)
        });
    }

    loadMore(): void {
        if (this.loading() || this.loadingMore() || !this.hasMore()) return;

        const nextPage = this.page() + 1;
        this.loadingMore.set(true);

        this.fetchPage(nextPage).subscribe({
            next: response => {
                this.loadingMore.set(false);
                this.page.set(nextPage);
                const existing = new Set(this.orders().map(x => x.id));
                const added = (response.items ?? []).filter(x => !existing.has(x.id));
                this.orders.update(list => [...list, ...added]);
                this.totalRecords.set(response.totalRecords);
                this.loadReviews(added);
            },
            error: () => this.loadingMore.set(false)
        });
    }

    loadReviews(orders: OrderResponse[]): void {
        const ids = orders.filter(x => x.orderStatus === OrderStatus.Paid).map(x => x.id);
        if (ids.length === 0) return;

        this.orderReviewService.getByOrders(ids, this.reviewDeviceId()).subscribe({
            next: response => {
                const found = response.data ?? [];
                if (found.length) this.reviews.update(map => ({ ...map, ...Object.fromEntries(found.map(x => [x.orderId, x])) }));
            }
        });
    }

    reviewDeviceId(): string | null {
        return this.authService.isLoggedIn() ? null : this.guestService.getGuestToken();
    }

    canReview(order: OrderResponse): boolean {
        return order.orderStatus === OrderStatus.Paid;
    }

    openReview(order: OrderResponse, event: Event): void {
        event.stopPropagation();
        this.reviewTarget.set(order);
    }

    onReviewSubmitted(review: OrderReview): void {
        this.reviews.update(map => ({ ...map, [review.orderId]: review }));
        this.reviewTarget.set(null);
    }

    private fetchPage(page: number) {
        return this.authService.isLoggedIn()
            ? this.orderService.getMyOrders(page, this.pageSize())
            : this.orderService.getGuestOrders(this.guestService.getGuestToken(), page, this.pageSize());
    }

    getItemSummary(order: OrderResponse): string {
        const items = order.items ?? [];
        if (items.length === 0) return 'Không có món';
        const names = items.slice(0, 2).map(x => `${x.quantity} × ${x.foodName}`).join(', ');
        return items.length > 2 ? `${names} và ${items.length - 2} món khác` : names;
    }

    canCancel(order: OrderResponse): boolean {
        return order.orderStatus === OrderStatus.Unpaid;
    }

    askCancel(order: OrderResponse): void {
        this.cancelTarget.set(order);
    }

    needsTransfer(order: OrderResponse): boolean {
        return order.paymentMethod !== 'CASH' && this.canCancel(order);
    }

    payNow(order: OrderResponse, event: Event): void {
        event.stopPropagation();
        this.openPayment(order);
    }

    confirmCancel(): void {
        const order = this.cancelTarget();
        if (!order || this.cancelling()) return;

        this.cancelling.set(true);

        const cancel$ = this.authService.isLoggedIn()
            ? this.orderService.cancelByCustomer(order.id)
            : this.orderService.cancelByGuest(order.id, this.guestService.getGuestToken());

        cancel$.subscribe({
            next: response => {
                this.cancelling.set(false);
                this.cancelTarget.set(null);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.toastService.success(response.data || 'Đã huỷ đơn hàng');
                if (this.selectedOrder()?.id === order.id) {
                    this.selectedOrder.set(null);
                }
                this.loadOrders();
            },
            error: () => {
                this.cancelling.set(false);
                this.toastService.error('Huỷ đơn hàng thất bại');
            }
        });
    }

    openPayment(order: OrderResponse): void {
        this.selectedOrder.set(order);
    }

    closePayment(): void {
        this.selectedOrder.set(null);
    }


    back(): void {
        this.router.navigate([
            '/',
            URL_ENDPOINT.USER,
            URL_ENDPOINT.USER_STORES
        ]);
    }

    formatCurrency(value: number): string {
        return `${value.toLocaleString('vi-VN')}đ`;
    }

    formatDate(value: string): string {
        return new Date(value).toLocaleString('vi-VN');
    }

    getStatusText(order: OrderResponse): string {
        return ORDER_DISPLAY_STATUS_TEXT[getOrderDisplayStatus(order)];
    }

    getStatusBadgeClass(order: OrderResponse): string {
        return getOrderDisplayStatusBadgeClass(getOrderDisplayStatus(order));
    }
}
