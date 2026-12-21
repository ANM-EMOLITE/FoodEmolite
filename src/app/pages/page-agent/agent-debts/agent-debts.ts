import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { StoreFinanceService } from '../../../common/services/store-finance.service';
import { OrderService } from '../../../common/services/order.service';
import { ToastService } from '../../../common/services/toast.service';
import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import { TableAction, TableColumn, TableRow } from '../../../common/models/front-end/table/table-column.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { OrderStatus } from '../../../common/enums/order.enum';
import {
    ORDER_DEBT_RESOLVE_TEXT,
    ORDER_DEBT_STATUS_TEXT,
    OrderDebt,
    OrderDebtStatus,
    OrderDebtSummary,
    OrderDebtType
} from '../../../common/models/store-finance.model';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, merge } from 'rxjs';
import { RealtimeService } from '../../../common/services/realtime.service';
import { exportExcel, excelFileName } from '../../../common/utils/excel-export';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

interface DebtFilter {
    keyword: string;
    status: string;
}

const EMPTY_FILTER: DebtFilter = { keyword: '', status: 'OPEN' };

@Component({
    selector: 'app-page-agent-debts',
    imports: [CanDirective, AppTableComponent, FilterComponent, ConfirmPopupComponent, DecimalPipe, FormsModule],
    templateUrl: './agent-debts.html'
})
export class PageAgentDebtsComponent {
    private readonly authService = inject(AuthService);
    readonly isExporting = signal(false);
    private readonly realtimeService = inject(RealtimeService);
    private readonly storeFinanceService = inject(StoreFinanceService);
    private readonly orderService = inject(OrderService);
    private readonly toastService = inject(ToastService);
    private readonly router = inject(Router);

    debts = signal<OrderDebt[]>([]);
    summary = signal<OrderDebtSummary | null>(null);
    type = signal<OrderDebtType>('STORE_OWES');

    loading = signal(false);
    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);
    filter = signal<DebtFilter>({ ...EMPTY_FILTER });

    resolvingDebt = signal<OrderDebt | null>(null);
    resolveToWallet = signal(true);
    resolveNote = signal('');
    confirmingPaidDebt = signal<OrderDebt | null>(null);
    isSubmitting = signal(false);

    readonly filterFields: FilterField[] = [
        { key: 'keyword', label: 'Tìm kiếm', type: 'text', placeholder: 'Mã đơn, tên khách' },
        {
            key: 'status', label: 'Trạng thái', type: 'select', placeholder: 'Tất cả', options: [
                { label: ORDER_DEBT_STATUS_TEXT.OPEN, value: 'OPEN' },
                { label: ORDER_DEBT_STATUS_TEXT.RESOLVED, value: 'RESOLVED' },
                { label: ORDER_DEBT_STATUS_TEXT.VOIDED, value: 'VOIDED' }
            ]
        }
    ];

    readonly columns: TableColumn[] = [
        { key: 'orderCode', label: 'Mã đơn', width: '150px' },
        { key: 'customerName', label: 'Khách hàng', width: '200px' },
        { key: 'amount', label: 'Số tiền', width: '140px', align: 'right' },
        { key: 'paymentMethod', label: 'Thanh toán', width: '140px' },
        { key: 'status', label: 'Trạng thái', width: '140px', align: 'center', type: 'badge' },
        { key: 'result', label: 'Cách xử lý', width: '180px' },
        { key: 'note', label: 'Ghi chú', width: '240px' },
        { key: 'createdAt', label: 'Ngày ghi nợ', width: '170px', type: 'date' },
        { key: 'actions', label: '', width: '60px', align: 'center', type: 'actions' }
    ];

    readonly emptyText = computed(() => this.type() === 'STORE_OWES'
        ? 'Không có khoản nào cần trả khách'
        : 'Không có khoản nào khách còn nợ');

    constructor() {
        merge(this.realtimeService.storeOrderStatusChanged$, this.realtimeService.orderPaid$)
            .pipe(debounceTime(500), takeUntilDestroyed())
            .subscribe(() => { this.load(true); this.loadSummary(); });

        this.load();
        this.loadSummary();
    }

    rows(): TableRow[] {
        return this.debts().map(x => ({
            id: x.id,
            orderCode: x.orderCode,
            customerName: x.customerName,
            amount: this.formatCurrency(x.amount),
            paymentMethod: this.paymentMethodText(x.paymentMethod),
            status: { text: ORDER_DEBT_STATUS_TEXT[x.status], value: this.statusBadge(x.status) },
            result: x.resolveMethod ? ORDER_DEBT_RESOLVE_TEXT[x.resolveMethod] : '—',
            note: x.note || '—',
            createdAt: x.createdAt
        }));
    }

    readonly rowActions = (row: TableRow): TableAction[] => {
        const debt = this.debts().find(x => x.id === Number(row['id']));
        if (!debt) {
            return [];
        }

        const actions: TableAction[] = !this.authService.can('order.detail') ? [] : [
            {
                key: 'ORDER',
                label: 'Xem đơn hàng',
                icon: [
                    'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
                    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
                ]
            }
        ];

        if (debt.status === 'OPEN' && this.authService.can('debt.resolve')) {
            actions.push(debt.type === 'STORE_OWES'
                ? { key: 'RESOLVE', label: 'Xử lý khoản nợ', tone: 'success', icon: ['M20 6 9 17l-5-5'] }
                : { key: 'PAID', label: 'Xác nhận khách đã trả', tone: 'success', icon: ['M20 6 9 17l-5-5'] });
        }

        return actions;
    };

    selectType(type: OrderDebtType): void {
        if (this.type() === type) {
            return;
        }

        this.type.set(type);
        this.page.set(1);
        this.load();
    }

    load(silent = false): void {
        if (!silent) this.loading.set(true);
        const filter = this.filter();

        this.storeFinanceService.searchDebts({
            page: this.page(),
            pageSize: this.pageSize(),
            asc: false,
            searchParams: {
                type: this.type(),
                status: (filter.status || null) as OrderDebtStatus | null,
                keyword: filter.keyword || null
            }
        }).subscribe({
            next: response => {
                this.loading.set(false);
                this.debts.set(response.items ?? []);
                this.totalPages.set(response.totalPages);
                this.totalRecords.set(response.totalRecords);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được danh sách ghi nợ');
            }
        });
    }

    loadSummary(): void {
        this.storeFinanceService.getDebtSummary().subscribe({
            next: response => this.summary.set(response.data ?? null)
        });
    }

    onFilterChange(value: DebtFilter): void {
        this.filter.set({ keyword: value?.keyword ?? '', status: String(value?.status ?? '') });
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
        const debt = this.debts().find(x => x.id === Number(event.row['id']));
        if (!debt) {
            return;
        }

        if (event.action === 'ORDER') {
            this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_ORDERS, debt.orderId]);
        } else if (event.action === 'RESOLVE') {
            this.resolveToWallet.set(debt.canRefundToWallet);
            this.resolveNote.set('');
            this.resolvingDebt.set(debt);
        } else if (event.action === 'PAID') {
            this.confirmingPaidDebt.set(debt);
        }
    }

    submitResolve(): void {
        const debt = this.resolvingDebt();
        if (!debt) {
            return;
        }

        this.isSubmitting.set(true);
        this.storeFinanceService.resolveStoreDebt(debt.id, {
            refundToWallet: this.resolveToWallet(),
            note: this.resolveNote().trim() || null
        }).subscribe({
            next: response => {
                this.isSubmitting.set(false);
                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Xử lý ghi nợ thất bại');
                    return;
                }

                this.toastService.success(response.message || 'Đã xử lý ghi nợ');
                this.resolvingDebt.set(null);
                this.reload();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Xử lý ghi nợ thất bại');
            }
        });
    }

    submitPaid(): void {
        const debt = this.confirmingPaidDebt();
        if (!debt) {
            return;
        }

        this.isSubmitting.set(true);
        this.orderService.updatePaymentStatus(debt.orderId, {
            newStatus: OrderStatus.Paid,
            changedNote: 'Xác nhận thanh toán từ danh sách ghi nợ'
        }).subscribe({
            next: response => {
                this.isSubmitting.set(false);
                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Xác nhận thanh toán thất bại');
                    return;
                }

                this.toastService.success(`Đã xác nhận thanh toán đơn ${debt.orderCode}`);
                this.confirmingPaidDebt.set(null);
                this.reload();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Xác nhận thanh toán thất bại');
            }
        });
    }

    private reload(): void {
        this.load();
        this.loadSummary();
    }

    private statusBadge(status: OrderDebtStatus): string {
        return status === 'OPEN' ? 'PENDING' : status === 'RESOLVED' ? 'PAID' : 'DRAFT';
    }

    private paymentMethodText(method: string | null): string {
        switch (method) {
            case 'CASH': return 'Tiền mặt';
            case 'BANK_TRANSFER': return 'Chuyển khoản';
            case 'WALLET': return 'Ví cá nhân';
            default: return '—';
        }
    }

    private formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    exportToExcel(): void {
        this.isExporting.set(true);
        this.storeFinanceService.searchDebts({
            page: 1, pageSize: 5000, asc: false,
            searchParams: {
                type: this.type(),
                status: (this.filter().status || null) as OrderDebtStatus | null,
                keyword: this.filter().keyword || null
            }
        }).subscribe({
            next: response => {
                const items: OrderDebt[] = response.items ?? [];
                if (!items.length) {
                    this.isExporting.set(false);
                    this.toastService.error('Không có dữ liệu để xuất');
                    return;
                }
                exportExcel<OrderDebt>('Ghi nợ', excelFileName('GhiNo', items.length), [
                    { header: 'Mã đơn', width: 22, value: x => x.orderCode },
                    { header: 'Khách hàng', width: 24, value: x => x.customerName },
                    { header: 'Số tiền', width: 14, value: x => x.amount, format: 'money' },
                    { header: 'Thanh toán', width: 16, value: x => this.paymentMethodText(x.paymentMethod) },
                    { header: 'Trạng thái', width: 16, value: x => ORDER_DEBT_STATUS_TEXT[x.status], align: 'center' },
                    { header: 'Kết quả', width: 18, value: x => x.resolveMethod ? ORDER_DEBT_RESOLVE_TEXT[x.resolveMethod] : '' },
                    { header: 'Ghi chú', width: 30, value: x => x.note },
                    { header: 'Thời gian', width: 18, value: x => x.createdAt, format: 'datetime' }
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
