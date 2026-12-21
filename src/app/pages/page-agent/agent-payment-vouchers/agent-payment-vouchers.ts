import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { StoreFinanceService } from '../../../common/services/store-finance.service';
import { ToastService } from '../../../common/services/toast.service';
import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import { TableAction, TableColumn, TableRow } from '../../../common/models/front-end/table/table-column.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import {
    PAYMENT_VOUCHER_STATUS_TEXT,
    PAYMENT_VOUCHER_TYPE_TEXT,
    PaymentVoucher,
    PaymentVoucherStatus,
    PaymentVoucherType
} from '../../../common/models/store-finance.model';
import { exportExcel, excelFileName } from '../../../common/utils/excel-export';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

interface VoucherFilter {
    keyword: string;
    type: string;
    status: string;
}

@Component({
    selector: 'app-page-agent-payment-vouchers',
    imports: [CanDirective, AppTableComponent, FilterComponent, ConfirmPopupComponent, LucideAngularModule],
    templateUrl: './agent-payment-vouchers.html'
})
export class PageAgentPaymentVouchersComponent {
    private readonly authService = inject(AuthService);
    readonly isExporting = signal(false);
    private readonly storeFinanceService = inject(StoreFinanceService);
    private readonly toastService = inject(ToastService);
    private readonly router = inject(Router);

    vouchers = signal<PaymentVoucher[]>([]);

    loading = signal(false);
    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);
    filter = signal<VoucherFilter>({ keyword: '', type: '', status: '' });

    cancellingVoucher = signal<PaymentVoucher | null>(null);
    isSubmitting = signal(false);

    readonly filterFields: FilterField[] = [
        { key: 'keyword', label: 'Tìm kiếm', type: 'text', placeholder: 'Mã phiếu, mã đơn, tên khách' },
        {
            key: 'type', label: 'Loại phiếu', type: 'select', placeholder: 'Tất cả', options: [
                { label: PAYMENT_VOUCHER_TYPE_TEXT.PAYMENT, value: 'PAYMENT' },
                { label: PAYMENT_VOUCHER_TYPE_TEXT.RECEIPT, value: 'RECEIPT' }
            ]
        },
        {
            key: 'status', label: 'Trạng thái', type: 'select', placeholder: 'Tất cả', options: [
                { label: PAYMENT_VOUCHER_STATUS_TEXT.COMPLETED, value: 'COMPLETED' },
                { label: PAYMENT_VOUCHER_STATUS_TEXT.CANCELLED, value: 'CANCELLED' }
            ]
        }
    ];

    readonly columns: TableColumn[] = [
        { key: 'code', label: 'Mã phiếu', width: '190px' },
        { key: 'createdAt', label: 'Thời gian', width: '170px', type: 'date' },
        { key: 'type', label: 'Loại phiếu', width: '160px', align: 'center', type: 'badge' },
        { key: 'customerName', label: 'Khách hàng', width: '180px' },
        { key: 'amount', label: 'Số tiền', width: '140px', align: 'right' },
        { key: 'orderCode', label: 'Mã đơn', width: '190px' },
        { key: 'reason', label: 'Lý do', width: '240px' },
        { key: 'status', label: 'Trạng thái', width: '140px', align: 'center', type: 'badge' },
        { key: 'actions', label: '', width: '60px', align: 'center', type: 'actions' }
    ];

    constructor() {
        this.load();
    }

    rows(): TableRow[] {
        return this.vouchers().map(x => ({
            id: x.id,
            code: x.code,
            createdAt: x.createdAt,
            type: { text: PAYMENT_VOUCHER_TYPE_TEXT[x.type], value: x.type === 'RECEIPT' ? 'PAID' : 'REFUNDED' },
            customerName: x.customerName,
            amount: (x.type === 'RECEIPT' ? '+' : '-') + this.formatCurrency(x.amount),
            orderCode: x.orderCode || '—',
            reason: x.reason,
            status: { text: PAYMENT_VOUCHER_STATUS_TEXT[x.status], value: x.status === 'COMPLETED' ? 'ACTIVE' : 'ENDED' }
        }));
    }

    readonly rowActions = (row: TableRow): TableAction[] => {
        const voucher = this.vouchers().find(x => x.id === Number(row['id']));
        const actions: TableAction[] = [];

        if (voucher?.orderId && this.authService.can('order.detail')) {
            actions.push({
                key: 'ORDER',
                label: 'Xem đơn hàng',
                icon: [
                    'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
                    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
                ]
            });
        }

        if (voucher?.type === 'PAYMENT' && voucher.status === 'COMPLETED' && this.authService.can('voucher.cancel')) {
            actions.push({ key: 'CANCEL', label: 'Huỷ phiếu chi', tone: 'danger', icon: ['M18 6 6 18', 'm6 6 12 12'] });
        }

        return actions;
    };

    load(): void {
        this.loading.set(true);
        const filter = this.filter();

        this.storeFinanceService.searchPaymentVouchers({
            page: this.page(),
            pageSize: this.pageSize(),
            asc: false,
            searchParams: {
                type: (filter.type || null) as PaymentVoucherType | null,
                status: (filter.status || null) as PaymentVoucherStatus | null,
                keyword: filter.keyword || null
            }
        }).subscribe({
            next: response => {
                this.loading.set(false);
                this.vouchers.set(response.items ?? []);
                this.totalPages.set(response.totalPages);
                this.totalRecords.set(response.totalRecords);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được danh sách phiếu thu chi');
            }
        });
    }

    create(): void {
        this.router.navigate(['/', URL_ENDPOINT.AGENT, ...URL_ENDPOINT.AGENT_PAYMENT_VOUCHER_CREATE.split('/')]);
    }

    onFilterChange(value: VoucherFilter): void {
        this.filter.set({ keyword: value?.keyword ?? '', type: String(value?.type ?? ''), status: String(value?.status ?? '') });
        this.page.set(1);
        this.load();
    }

    onPageChange(page: number): void {
        this.page.set(page);
        this.load();
    }

    onPageSizeChange(size: number): void {
        this.pageSize.set(size);
        this.page.set(1);
        this.load();
    }

    onRowAction(event: { row: TableRow; action: string }): void {
        const voucher = this.vouchers().find(x => x.id === Number(event.row['id']));

        if (!voucher) {
            return;
        }

        if (event.action === 'ORDER') {
            this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_ORDERS, voucher.orderId]);
        } else if (event.action === 'CANCEL') {
            this.cancellingVoucher.set(voucher);
        }
    }

    submitCancel(): void {
        const voucher = this.cancellingVoucher();

        if (!voucher) {
            return;
        }

        this.isSubmitting.set(true);
        this.storeFinanceService.cancelPaymentVoucher(voucher.id).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Huỷ phiếu chi thất bại');
                    return;
                }

                this.toastService.success(response.message || 'Đã huỷ phiếu chi');
                this.cancellingVoucher.set(null);
                this.load();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Huỷ phiếu chi thất bại');
            }
        });
    }

    formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    exportToExcel(): void {
        this.isExporting.set(true);
        this.storeFinanceService.searchPaymentVouchers({
            page: 1, pageSize: 5000, asc: false,
            searchParams: {
                type: (this.filter().type || null) as PaymentVoucherType | null,
                status: (this.filter().status || null) as PaymentVoucherStatus | null,
                keyword: this.filter().keyword || null
            }
        }).subscribe({
            next: response => {
                const items: PaymentVoucher[] = response.items ?? [];
                if (!items.length) {
                    this.isExporting.set(false);
                    this.toastService.error('Không có dữ liệu để xuất');
                    return;
                }
                exportExcel<PaymentVoucher>('Phiếu thu chi', excelFileName('PhieuThuChi', items.length), [
                    { header: 'Mã phiếu', width: 18, value: x => x.code },
                    { header: 'Thời gian', width: 18, value: x => x.createdAt, format: 'datetime' },
                    { header: 'Loại', width: 12, value: x => PAYMENT_VOUCHER_TYPE_TEXT[x.type], align: 'center' },
                    { header: 'Khách hàng', width: 24, value: x => x.customerName },
                    { header: 'Số tiền', width: 14, value: x => x.type === 'RECEIPT' ? x.amount : -x.amount, format: 'money' },
                    { header: 'Mã đơn', width: 22, value: x => x.orderCode },
                    { header: 'Lý do', width: 30, value: x => x.reason },
                    { header: 'Trạng thái', width: 14, value: x => PAYMENT_VOUCHER_STATUS_TEXT[x.status], align: 'center' }
                ], items)
                    .catch(() => this.toastService.error('Không xuất được file Excel'))
                    .finally(() => this.isExporting.set(false));
            },
            error: () => {
                this.isExporting.set(false);
                this.toastService.error('Không tải được dữ liệu để xuất Excel');
            }
        });
    }
}
