import { Location, formatDate } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { CustomerService } from '../../../common/services/customer.service';
import { StoreFinanceService } from '../../../common/services/store-finance.service';
import { ToastService } from '../../../common/services/toast.service';
import { CustomerListItem, CustomerRecentOrder } from '../../../common/models/customer.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { SearchSelectComponent, SearchSelectOption } from '../../../shared/component/search-select/search-select';

const MAX_AMOUNT = 50_000_000;

@Component({
    selector: 'app-page-agent-payment-voucher-create',
    imports: [FormsModule, LucideAngularModule, SearchSelectComponent],
    templateUrl: './agent-payment-voucher-create.html'
})
export class PageAgentPaymentVoucherCreateComponent {
    private readonly customerService = inject(CustomerService);
    private readonly storeFinanceService = inject(StoreFinanceService);
    private readonly toastService = inject(ToastService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly location = inject(Location);

    readonly customers = signal<CustomerListItem[]>([]);
    readonly orders = signal<CustomerRecentOrder[]>([]);
    readonly loadingCustomers = signal(true);
    readonly loadingOrders = signal(false);
    readonly isSubmitting = signal(false);

    readonly customerKey = signal<string | null>(null);
    readonly orderId = signal<string | null>(null);
    readonly amount = signal(0);
    readonly reason = signal('Tiền thừa của khách');

    readonly customer = computed(() => this.customers().find(x => this.keyOf(x.refCode, x.isGuest) === this.customerKey()) ?? null);

    readonly customerOptions = computed<SearchSelectOption[]>(() => this.customers().map(x => ({
        value: this.keyOf(x.refCode, x.isGuest),
        label: [
            x.customerName,
            x.phoneNumber,
            x.isGuest ? 'Vãng lai' : 'Thành viên',
            `${x.totalOrders} đơn`,
            x.lastOrderAt ? `mua gần nhất ${formatDate(x.lastOrderAt, 'dd/MM/yyyy HH:mm', 'en-US')}` : null
        ].filter(Boolean).join(' · ')
    })));

    readonly orderOptions = computed<SearchSelectOption[]>(() => [
        { value: '', label: 'Không chọn đơn' },
        ...this.orders().map(x => ({ value: String(x.id), label: `${x.orderCode} · ${this.formatCurrency(x.totalAmount)}` }))
    ]);

    readonly isValid = computed(() =>
        !!this.customer() && this.amount() > 0 && this.amount() <= MAX_AMOUNT && !!this.reason().trim());

    constructor() {
        this.customerService.searchAgentCustomers({ page: 1, pageSize: 1000, sortBy: 'lastOrderAt', asc: false, searchParams: {} }).subscribe({
            next: response => {
                this.loadingCustomers.set(false);
                this.customers.set(response.items ?? []);

                const params = this.route.snapshot.queryParamMap;
                const refCode = params.get('customer');

                if (refCode) {
                    this.selectCustomer(this.keyOf(refCode, params.get('guest') === 'true'));
                }
            },
            error: () => {
                this.loadingCustomers.set(false);
                this.toastService.error('Không tải được danh sách khách hàng');
            }
        });
    }

    selectCustomer(key: string): void {
        this.customerKey.set(key);
        this.orderId.set(null);
        this.orders.set([]);

        const customer = this.customer();

        if (!customer) {
            return;
        }

        this.loadingOrders.set(true);
        this.customerService.getAgentCustomerDetail(customer.refCode, customer.isGuest).subscribe({
            next: response => {
                if (this.customerKey() !== key) {
                    return;
                }

                this.loadingOrders.set(false);
                this.orders.set(response.data?.recentOrders ?? []);
            },
            error: () => this.loadingOrders.set(false)
        });
    }

    onAmountInput(event: Event): void {
        const input = event.target as HTMLInputElement;
        const value = Number(input.value.replace(/\D/g, '').slice(0, 9));

        this.amount.set(value);
        input.value = value ? value.toLocaleString('vi-VN') : '';
    }

    submit(): void {
        const customer = this.customer();

        if (!customer || !this.isValid() || this.isSubmitting()) {
            return;
        }

        this.isSubmitting.set(true);
        this.storeFinanceService.createPaymentVoucher({
            customerRefCode: customer.refCode,
            isGuest: customer.isGuest,
            amount: this.amount(),
            reason: this.reason().trim(),
            orderId: this.orderId() ? Number(this.orderId()) : null
        }).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Tạo phiếu chi thất bại');
                    return;
                }

                this.toastService.success(response.message || 'Đã tạo phiếu chi');
                this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_PAYMENT_VOUCHERS]);
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Tạo phiếu chi thất bại');
            }
        });
    }

    back(): void {
        this.location.back();
    }

    formatCurrency(value: number): string {
        return `${value.toLocaleString('vi-VN')}đ`;
    }

    private keyOf(refCode: string, isGuest: boolean): string {
        return `${isGuest ? 'G' : 'A'}:${refCode}`;
    }
}
