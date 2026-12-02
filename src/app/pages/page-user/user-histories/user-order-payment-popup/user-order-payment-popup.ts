import { LucideAngularModule } from 'lucide-angular';
import {
    Component,
    computed,
    effect,
    inject,
    OnDestroy,
    input,
    output,
    signal
} from '@angular/core';
import { OrderStatus } from '../../../../common/enums/order.enum';
import { OrderItemResponse, OrderResponse } from '../../../../common/models/order.model';
import { StorePaymentInfoResponse } from '../../../../common/models/profile.model';
import { ProfileService } from '../../../../common/services/profile.service';
import { ToastService } from '../../../../common/services/toast.service';
import { OrderService } from '../../../../common/services/order.service';

@Component({
    selector: 'app-user-order-payment-popup',
    imports: [LucideAngularModule],
    templateUrl: './user-order-payment-popup.html'
})
export class UserOrderPaymentPopupComponent implements OnDestroy {
    private readonly profileService = inject(ProfileService);
    private readonly toastService = inject(ToastService);

    order = input.required<OrderResponse>();
    canCancel = input(false);
    closed = output<void>();
    cancelRequested = output<OrderResponse>();
    paid = output<OrderResponse>();

    private readonly orderService = inject(OrderService);
    private pollTimer: ReturnType<typeof setInterval> | null = null;

    paymentInfo = signal<StorePaymentInfoResponse | null>(null);
    loading = signal(false);

    constructor() {
        effect(() => {
            const order = this.order();

            if (!order) return;

            this.loadPaymentInfo();
            this.startPolling();
        });
    }

    isCancelled = computed(() => this.order().orderStatus === OrderStatus.Cancelled || this.order().orderStatus === OrderStatus.Refunded);
    isPaid = computed(() => this.order().orderStatus === OrderStatus.Paid);
    isCash = computed(() => this.order().paymentMethod === 'CASH');

    /** Chỉ đơn chuyển khoản, chưa thanh toán và chưa bị hủy mới cần hiện mã QR. */
    showQr = computed(() => this.order().orderStatus === OrderStatus.Unpaid && !this.isCash());

    loadPaymentInfo(): void {
        this.paymentInfo.set(null);

        // Đơn hủy / tiền mặt không có thông tin chuyển khoản để hiện (BE cũng từ chối).
        if (this.isCancelled() || this.isCash()) {
            this.loading.set(false);
            return;
        }

        this.loading.set(true);

        this.profileService.getStorePaymentInfo(
            this.order().orderCode
        ).subscribe({
            next: response => {
                this.loading.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.paymentInfo.set(response.data);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được thông tin thanh toán');
            }
        });
    }

    getItemOptionsText(item: OrderItemResponse): string {
        if (!item.options || item.options.length === 0) {
            return '';
        }

        return item.options
            .map(option => `${option.optionGroupName}: ${option.optionName}`)
            .join(', ');
    }

    getBaseUnitPrice(item: OrderItemResponse): number {
        const optionAmount = (item.options ?? []).reduce(
            (sum, option) => sum + option.additionalPrice,
            0
        );

        return item.unitPrice - optionAmount;
    }

    private startPolling(): void {
        this.stopPolling();

        if (!this.showQr()) return;

        const order = this.order();

        this.pollTimer = setInterval(() => {
            this.orderService.getPaymentStatus(order.orderCode).subscribe(res => {
                if (res.isSuccess && res.data === 'PAID') {
                    this.stopPolling();
                    this.toastService.success('Thanh toán thành công');
                    this.paid.emit(order);
                }
            });
        }, 3000);
    }

    private stopPolling(): void {
        if (this.pollTimer) {
            clearInterval(this.pollTimer);
            this.pollTimer = null;
        }
    }

    ngOnDestroy(): void {
        this.stopPolling();
    }

    close(): void {
        this.closed.emit();
    }

    formatCurrency(value: number): string {
        return `${value.toLocaleString('vi-VN')}đ`;
    }
}