import { Location, formatDate } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { CustomerService } from '../../../common/services/customer.service';
import { StoreFinanceService } from '../../../common/services/store-finance.service';
import { ToastService } from '../../../common/services/toast.service';
import { CustomerListItem, CustomerRecentOrder } from '../../../common/models/customer.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { SearchSelectComponent, SearchSelectOption } from '../../../shared/component/search-select/search-select';
import { MoneyInputComponent } from '../../../shared/component/money-input/money-input';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';

const MAX_AMOUNT = 50_000_000;

@Component({
    selector: 'app-page-agent-payment-voucher-create',
    imports: [FormsModule, LucideAngularModule, SearchSelectComponent, MoneyInputComponent],
    templateUrl: './agent-payment-voucher-create.html'
})
export class PageAgentPaymentVoucherCreateComponent implements HasUnsavedChanges {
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

    readonly customer = signal<CustomerListItem | null>(null);
    readonly customerKeyword$ = new Subject<string>();

    readonly customerOptions = computed<SearchSelectOption[]>(() => {
        const selected = this.customer();
        const list = selected && !this.customers().some(x => x.refCode === selected.refCode && x.isGuest === selected.isGuest)
            ? [selected, ...this.customers()]
            : this.customers();

        return list.map(x => ({
        value: this.keyOf(x.refCode, x.isGuest),
        label: x.customerName,
        hint: x.phoneNumber,
        details: [x.isGuest ? 'Vãng lai' : 'Thành viên'],
        aside: [
            `${x.totalOrders} đơn`,
            ...(x.lastOrderAt ? [`Mua gần nhất ${formatDate(x.lastOrderAt, 'dd/MM/yyyy HH:mm', 'en-US')}`] : [])
        ]
        }));
    });

    readonly orderOptions = computed<SearchSelectOption[]>(() => [
        { value: '', label: 'Không chọn đơn' },
        ...this.orders().map(x => ({ value: String(x.id), label: x.orderCode, aside: [this.formatCurrency(x.totalAmount)] }))
    ]);

    private saved = false;
    private readonly presetCustomerKey = this.route.snapshot.queryParamMap.get('customer')
        ? this.keyOf(this.route.snapshot.queryParamMap.get('customer')!, this.route.snapshot.queryParamMap.get('guest') === 'true')
        : null;

    hasUnsavedChanges(): boolean {
        return !this.saved && (
            this.amount() > 0 ||
            !!this.orderId() ||
            this.reason() !== 'Tiền thừa của khách' ||
            (!!this.customerKey() && this.customerKey() !== this.presetCustomerKey));
    }

    readonly submitted = signal(false);
    readonly errors = computed(() => {
        const errors: { customer?: string; amount?: string; reason?: string } = {};
        if (this.amount() > MAX_AMOUNT) errors.amount = 'Tối đa 50.000.000đ mỗi phiếu';
        if (!this.submitted()) return errors;
        if (!this.customer()) errors.customer = 'Vui lòng chọn khách hàng';
        if (this.amount() <= 0) errors.amount = 'Vui lòng nhập số tiền chi';
        if (!this.reason().trim()) errors.reason = 'Vui lòng nhập lý do';
        return errors;
    });

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());

        this.customerKeyword$
            .pipe(debounceTime(300), distinctUntilChanged(), switchMap(keyword => this.searchCustomers(keyword)), takeUntilDestroyed())
            .subscribe(items => this.customers.set(items));

        this.searchCustomers('').subscribe(items => {
            this.loadingCustomers.set(false);
            this.customers.set(items);

            const params = this.route.snapshot.queryParamMap;
            const refCode = params.get('customer');
            if (!refCode) return;

            const isGuest = params.get('guest') === 'true';
            const found = items.find(x => x.refCode === refCode && x.isGuest === isGuest);
            if (found) {
                this.selectCustomer(this.keyOf(refCode, isGuest));
                return;
            }

            this.customerService.getAgentCustomerDetail(refCode, isGuest).subscribe(response => {
                const d = response.data;
                if (!d) return;
                this.customer.set({
                    refCode: d.refCode, customerName: d.customerName, phoneNumber: d.phoneNumber, email: d.email, avatarUrl: d.avatarUrl,
                    isGuest: d.isGuest, totalOrders: d.totalOrders, totalSpent: d.totalSpent, lastOrderAt: d.lastOrderAt,
                    walletBalance: 0, loyaltyPoints: d.loyaltyPoints, storeRefCode: '', storeName: ''
                });
                this.customerKey.set(this.keyOf(refCode, isGuest));
                this.orders.set(d.recentOrders ?? []);
            });
        });
    }

    private searchCustomers(keyword: string): Observable<CustomerListItem[]> {
        return this.customerService.searchAgentCustomers({ page: 1, pageSize: 20, sortBy: 'lastOrderAt', asc: false, searchParams: { keyword: keyword || null } }).pipe(
            map(response => response.items ?? []),
            catchError(() => {
                this.loadingCustomers.set(false);
                this.toastService.error('Không tải được danh sách khách hàng');
                return of([]);
            })
        );
    }

    selectCustomer(key: string): void {
        this.customerKey.set(key);
        this.orderId.set(null);
        this.orders.set([]);

        const customer = this.customers().find(x => this.keyOf(x.refCode, x.isGuest) === key) ?? null;
        this.customer.set(customer);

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



    submit(): void {
        const customer = this.customer();
        this.submitted.set(true);

        if (!customer || Object.keys(this.errors()).length || this.isSubmitting()) {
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
                this.saved = true;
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
