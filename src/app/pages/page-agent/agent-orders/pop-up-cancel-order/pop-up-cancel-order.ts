import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { OrderService } from '../../../../common/services/order.service';
import { ToastService } from '../../../../common/services/toast.service';
import { CancelOrderImpact } from '../../../../common/models/order.model';
import { CheckboxComponent } from '../../../../shared/component/checkbox/checkbox';
import { DropdownComponent, DropdownOption } from '../../../../shared/component/dropdown/dropdown';
import { FormsModule } from '@angular/forms';

const OTHER_REASON = 'OTHER';

@Component({
    selector: 'app-pop-up-cancel-order',
    imports: [LucideAngularModule, CheckboxComponent, DropdownComponent, FormsModule],
    templateUrl: './pop-up-cancel-order.html'
})
export class PopUpCancelOrderComponent implements OnInit {
    private readonly orderService = inject(OrderService);
    private readonly toastService = inject(ToastService);

    orderId = input.required<number>();

    cancelled = output<void>();
    closed = output<void>();

    readonly loading = signal(true);
    readonly isSubmitting = signal(false);
    readonly impact = signal<CancelOrderImpact | null>(null);
    readonly acknowledged = signal(false);
    readonly step = signal<'impact' | 'refund'>('impact');
    readonly refundToWallet = signal(true);
    readonly otherReason = OTHER_REASON;
    readonly reasonOptions: DropdownOption[] = [
        { label: 'Hết món / hết nguyên liệu', value: 'Hết món / hết nguyên liệu' },
        { label: 'Khách yêu cầu huỷ', value: 'Khách yêu cầu huỷ' },
        { label: 'Không liên hệ được khách', value: 'Không liên hệ được khách' },
        { label: 'Đơn trùng / đặt nhầm', value: 'Đơn trùng / đặt nhầm' },
        { label: 'Cửa hàng quá tải, không kịp làm', value: 'Cửa hàng quá tải, không kịp làm' },
        { label: 'Ngoài khu vực giao hàng', value: 'Ngoài khu vực giao hàng' },
        { label: 'Lý do khác', value: OTHER_REASON }
    ];
    readonly reasonChoice = signal<string | null>(null);
    readonly reasonText = signal('');
    readonly reason = computed(() =>
        this.reasonChoice() === OTHER_REASON ? this.reasonText().trim() : (this.reasonChoice() ?? ''));

    readonly warnings = computed(() => {
        const impact = this.impact();

        if (!impact?.isPaid) {
            return [];
        }

        const money = (value: number) => this.formatCurrency(value);
        const orderDate = new Date(impact.orderDate).toLocaleDateString('vi-VN');
        const list: { icon: string; tone: string; text: string }[] = [
            {
                icon: 'trending-down',
                tone: 'text-red-400',
                text: `Doanh thu giảm ${money(impact.totalAmount)} (tính vào ngày ${orderDate}) — báo cáo Tổng quan, Thống kê, Doanh thu sản phẩm đã xem trước đó sẽ thay đổi.`
            },
            {
                icon: 'coins',
                tone: impact.profitAmount >= 0 ? 'text-red-400' : 'text-emerald-400',
                text: impact.profitAmount >= 0
                    ? `Lợi nhuận giảm ${money(impact.profitAmount)} (giá vốn ${money(impact.costAmount)}).`
                    : `Đơn này đang lỗ ${money(-impact.profitAmount)}, huỷ đơn sẽ làm lợi nhuận tăng tương ứng.`
            }
        ];

        if (impact.restockQuantity > 0) {
            list.push({
                icon: 'package-plus',
                tone: 'text-amber-400',
                text: `Hoàn ${impact.restockQuantity} sản phẩm (${impact.restockFoodCount} món) về kho — tồn kho tăng và ghi nhận giao dịch "Huỷ đơn trả hàng".`
            });
        }

        if (impact.canRefundToWallet) {
            list.push({
                icon: 'wallet',
                tone: 'text-violet-300',
                text: `Khách đã thanh toán ${money(impact.totalAmount)}${impact.paymentMethod === 'WALLET' ? ' bằng ví cá nhân' : ''}. Bước tiếp theo bạn chọn hoàn vào ví của khách hoặc tự hoàn tiền.`
            });
        } else {
            const paidBy = impact.paymentMethod === 'CASH' ? ' tiền mặt' : impact.paymentMethod === 'BANK_TRANSFER' ? ' qua chuyển khoản' : '';
            list.push({
                icon: impact.paymentMethod === 'BANK_TRANSFER' ? 'landmark' : 'banknote',
                tone: 'text-amber-400',
                text: `Khách đã thanh toán ${money(impact.totalAmount)}${paidBy}. Hệ thống KHÔNG tự hoàn tiền — bạn cần tự hoàn lại cho khách.`
            });
        }

        if (impact.refundToWalletBlockedReason) {
            list.push({ icon: 'wallet', tone: 'text-red-400', text: impact.refundToWalletBlockedReason });
        }

        if (impact.customerName) {
            list.push({
                icon: 'user-round',
                tone: 'text-gray-400',
                text: `Tổng chi tiêu và số đơn đã thanh toán của khách "${impact.customerName}" sẽ giảm.`
            });
        }

        if (impact.promotionNames.length) {
            list.push({
                icon: 'ticket-percent',
                tone: 'text-gray-400',
                text: `Doanh thu khuyến mãi của ${impact.promotionNames.map(x => `"${x}"`).join(', ')} giảm; lượt khách đã dùng khuyến mãi vẫn được giữ.`
            });
        }

        list.push({
            icon: 'circle-x',
            tone: 'text-red-400',
            text: 'Đơn chuyển sang "Đã huỷ – Chưa thanh toán" và không thể khôi phục.'
        });

        return list;
    });

    ngOnInit(): void {
        this.orderService.getCancelImpact(this.orderId()).subscribe({
            next: response => {
                this.loading.set(false);

                if (!response.isSuccess || !response.data) {
                    this.toastService.error(response.message || 'Không tải được thông tin đơn hàng');
                    this.closed.emit();
                    return;
                }

                this.impact.set(response.data);
                this.refundToWallet.set(response.data.refundToWalletDefault);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được thông tin đơn hàng');
                this.closed.emit();
            }
        });
    }

    confirm(): void {
        const impact = this.impact();

        if (!impact || this.isSubmitting() || !this.reason() || (impact.isPaid && !this.acknowledged())) {
            return;
        }

        if (impact.canRefundToWallet && this.step() === 'impact') {
            this.step.set('refund');
            return;
        }

        this.isSubmitting.set(true);

        this.orderService.cancelOrder(this.orderId(), impact.canRefundToWallet && this.refundToWallet(), this.reason()).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Huỷ đơn hàng thất bại');
                    return;
                }

                this.toastService.success(response.message);
                this.cancelled.emit();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Huỷ đơn hàng thất bại');
            }
        });
    }

    formatCurrency(value: number): string {
        return `${new Intl.NumberFormat('vi-VN').format(value)}đ`;
    }
}
