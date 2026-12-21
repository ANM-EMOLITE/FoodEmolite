import { Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastService } from '../../../../common/services/toast.service';
import { LucideAngularModule } from 'lucide-angular';
import { FormsModule } from '@angular/forms';
import { MoneyInputComponent } from '../../../../shared/component/money-input/money-input';
import { OrderReviewService } from '../../../../common/services/order-review.service';
import { OrderReview, REVIEW_RATING_LABELS } from '../../../../common/models/order-review.model';
import { PopUpCancelOrderComponent } from '../pop-up-cancel-order/pop-up-cancel-order';
import { OrderService } from '../../../../common/services/order.service';
import { RealtimeService } from '../../../../common/services/realtime.service';
import { OrderResponse } from '../../../../common/models/order.model';
import { getOrderDisplayStatus, ORDER_DISPLAY_STATUS_TEXT } from '../../../../common/utils/order-status';
import { URL_ENDPOINT } from '../../../../common/constants/url-endpoint';
import { ORDER_SOURCE_TEXT, OrderStatus, OrderType } from '../../../../common/enums/order.enum';
import { getFullDeliveryAddress, getGoogleMapsUrl, getMapQuery } from '../../../../common/utils/delivery-address';
import { TooltipDirective } from '../../../../shared/directive/tooltip.directive';
import { AuthService } from '../../../../common/services/auth.service';

@Component({
    selector: 'app-page-agent-order-detail',
    imports: [TooltipDirective, PopUpCancelOrderComponent, LucideAngularModule, FormsModule, MoneyInputComponent],
    templateUrl: './agent-order-detail.html'
})
export class PageAgentOrderDetailComponent {
    private readonly authService = inject(AuthService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly orderService = inject(OrderService);
    private readonly toastService = inject(ToastService);
    private readonly sanitizer = inject(DomSanitizer);
    private readonly orderReviewService = inject(OrderReviewService);
    private readonly realtimeService = inject(RealtimeService);

    readonly review = signal<OrderReview | null>(null);
    readonly reviewStars = [1, 2, 3, 4, 5];
    readonly ratingLabels = REVIEW_RATING_LABELS;

    readonly order = signal<OrderResponse | null>(null);
    readonly loading = signal(false);
    readonly isSubmitting = signal(false);

    readonly orderSourceText = computed(() => {
        const order = this.order();

        return order ? ORDER_SOURCE_TEXT[order.orderSource] ?? order.orderSource : '';
    });

    readonly isDelivery = computed(() => this.order()?.orderType === OrderType.Delivery);

    readonly fullDeliveryAddress = computed(() => {
        const order = this.order();

        return order ? getFullDeliveryAddress(order) : '';
    });

    readonly googleMapsUrl = computed(() => {
        const order = this.order();

        return order ? getGoogleMapsUrl(order) : null;
    });

    /** Bản đồ xem trước ngay trong trang (dạng nhúng không cần API key). */
    readonly mapEmbedUrl = computed<SafeResourceUrl | null>(() => {
        const order = this.order();

        const query = order ? getMapQuery(order) : '';

        return query
            ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed`)
            : null;
    });

    copyDeliveryAddress(): void {
        const order = this.order();

        if (!order) return;

        const text = [this.fullDeliveryAddress(), order.deliveryPhone].filter(Boolean).join(' - ');

        navigator.clipboard?.writeText(text).then(
            () => this.toastService.success('Đã sao chép địa chỉ'),
            () => this.toastService.error('Không sao chép được')
        );
    }

    readonly statusText = computed(() => {
        const order = this.order();

        return order ? ORDER_DISPLAY_STATUS_TEXT[getOrderDisplayStatus(order)] : '';
    });

    /** Tổng tiền đã giảm nhờ khuyến mãi = tổng (đơn giá gốc - đơn giá thực) x số lượng của từng món. */
    readonly totalDiscount = computed(() => {
        const order = this.order();

        if (!order) return 0;

        return order.items.reduce((sum, item) => sum + (item.originalUnitPrice - item.unitPrice) * item.quantity, 0);
    });

    readonly statusBadgeClass = computed(() => {
        const order = this.order();

        if (!order) return '';

        switch (getOrderDisplayStatus(order)) {
            case 'PAID':
                return 'bg-emerald-500/15 text-emerald-300';
            case 'CANCELLED':
                return 'bg-red-500/15 text-red-300';
            case 'REFUNDED':
                return 'bg-violet-500/15 text-violet-300';
            default:
                return 'bg-orange-500/15 text-orange-300';
        }
    });

    /** Chưa thanh toán hoặc đã thanh toán thì huỷ được (đã thanh toán → "Đã hoàn", popup sẽ cảnh báo ảnh hưởng). */
    readonly canCancel = computed(() => {
        const status = this.order()?.orderStatus;

        return this.authService.can('order.cancel') && (status === OrderStatus.Unpaid || status === OrderStatus.Paid);
    });

    readonly isCancelPopupOpen = signal(false);

    readonly canConfirmPayment = computed(() => this.authService.can('order.confirm-payment') && this.order()?.orderStatus === OrderStatus.Unpaid);

    readonly payLaterPrices = signal<Partial<Record<number, number>>>({});

    readonly canEditPayLaterPrice = computed(() =>
        this.authService.can('order.price') && this.order()?.orderStatus === OrderStatus.Unpaid && (this.order()?.items ?? []).some(item => item.isPayLater)
    );

    setPayLaterPrice(orderItemId: number, value: number): void {
        this.payLaterPrices.update(prices => ({ ...prices, [orderItemId]: Number.isFinite(value) ? value : 0 }));
    }

    savePayLaterPrices(): void {
        const order = this.order();

        if (!order || !this.canEditPayLaterPrice()) return;

        const prices = this.payLaterPrices();

        const items = order.items
            .filter(item => item.isPayLater)
            .map(item => ({ orderItemId: item.id, unitPrice: prices[item.id] ?? item.unitPrice }));

        if (items.some(item => item.unitPrice < 0)) return;

        this.isSubmitting.set(true);

        this.orderService.updatePayLaterPrice(order.id, { items }).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.toastService.success(response.message);
                this.payLaterPrices.set({});
                this.loadOrder(order.id);
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Cập nhật giá thất bại');
            }
        });
    }

    constructor() {
        this.route.paramMap
            .pipe(takeUntilDestroyed())
            .subscribe(params => {
                const id = Number(params.get('id'));

                if (id) {
                    this.loadOrder(id);
                    this.review.set(null);
                    this.orderReviewService.getByOrderForAgent(id).subscribe({
                        next: response => this.review.set(response.data ?? null)
                    });
                }
            });

        this.realtimeService.storeOrderStatusChanged$
            .pipe(takeUntilDestroyed())
            .subscribe(notification => {
                if (notification.orderId === this.order()?.id) this.loadOrder(notification.orderId, true);
            });
    }

    private loadOrder(id: number, silent = false): void {
        if (!silent) this.loading.set(true);

        this.orderService.getStoreDetail(id).subscribe({
            next: response => {
                this.loading.set(false);

                if (!response.isSuccess || !response.data) {
                    this.toastService.error(response.message || 'Không tìm thấy đơn hàng');
                    return;
                }

                this.order.set(response.data);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được thông tin đơn hàng');
            }
        });
    }

    cancelOrder(): void {
        const order = this.order();

        if (!order || !this.canCancel()) return;

        this.isCancelPopupOpen.set(true);
    }

    onOrderCancelled(): void {
        this.isCancelPopupOpen.set(false);

        const order = this.order();

        if (order) {
            this.loadOrder(order.id);
        }
    }

    confirmPayment(): void {
        const order = this.order();

        if (!order || !this.canConfirmPayment()) return;

        this.isSubmitting.set(true);

        this.orderService.updatePaymentStatus(order.id, {
            newStatus: OrderStatus.Paid,
            changedNote: 'Đại lý xác nhận đã thanh toán'
        }).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.toastService.success(response.message);
                this.loadOrder(order.id);
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Xác nhận thanh toán thất bại');
            }
        });
    }

    goBack(): void {
        this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_ORDERS]);
    }

    formatCurrency(value: number): string {
        return `${value.toLocaleString('vi-VN')}đ`;
    }

    formatDate(value: string): string {
        return new Date(value).toLocaleString('vi-VN');
    }
}
