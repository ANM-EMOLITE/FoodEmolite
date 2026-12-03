import { Component, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { StoreFinanceService } from '../../../common/services/store-finance.service';
import { ToastService } from '../../../common/services/toast.service';
import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import { TableColumn, TableRow } from '../../../common/models/front-end/table/table-column.model';
import {
    STORE_BALANCE_TRANSACTION_TEXT,
    StoreBalanceSummary,
    StoreBalanceTransaction,
    StoreBalanceTransactionType
} from '../../../common/models/store-finance.model';

interface BalanceFilter {
    type: string;
}

@Component({
    selector: 'app-page-agent-store-balance',
    imports: [AppTableComponent, FilterComponent, DecimalPipe, DatePipe],
    templateUrl: './agent-store-balance.html'
})
export class PageAgentStoreBalanceComponent {
    private readonly storeFinanceService = inject(StoreFinanceService);
    private readonly toastService = inject(ToastService);

    summary = signal<StoreBalanceSummary | null>(null);
    transactions = signal<StoreBalanceTransaction[]>([]);

    loading = signal(false);
    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);
    filter = signal<BalanceFilter>({ type: '' });

    readonly filterFields: FilterField[] = [
        {
            key: 'type', label: 'Loại giao dịch', type: 'select', placeholder: 'Tất cả', options: [
                { label: STORE_BALANCE_TRANSACTION_TEXT.WALLET_ORDER, value: 'WALLET_ORDER' },
                { label: STORE_BALANCE_TRANSACTION_TEXT.WALLET_REFUND, value: 'WALLET_REFUND' },
                { label: STORE_BALANCE_TRANSACTION_TEXT.SETTLEMENT, value: 'SETTLEMENT' },
                { label: STORE_BALANCE_TRANSACTION_TEXT.COLLECTION, value: 'COLLECTION' },
                { label: STORE_BALANCE_TRANSACTION_TEXT.PAYMENT_VOUCHER, value: 'PAYMENT_VOUCHER' }
            ]
        }
    ];

    readonly columns: TableColumn[] = [
        { key: 'createdAt', label: 'Thời gian', width: '170px', type: 'date' },
        { key: 'type', label: 'Loại', width: '190px', align: 'center', type: 'badge' },
        { key: 'orderCode', label: 'Mã đơn', width: '150px' },
        { key: 'amount', label: 'Số tiền', width: '150px', align: 'right' },
        { key: 'balanceAfter', label: 'Số dư sau', width: '150px', align: 'right' },
        { key: 'note', label: 'Ghi chú', width: '280px' }
    ];

    constructor() {
        this.storeFinanceService.getBalance().subscribe({
            next: response => this.summary.set(response.data ?? null)
        });
        this.load();
    }

    rows(): TableRow[] {
        return this.transactions().map(x => ({
            id: x.id,
            createdAt: x.createdAt,
            type: { text: STORE_BALANCE_TRANSACTION_TEXT[x.type], value: x.type === 'WALLET_ORDER' ? 'PAID' : x.type === 'WALLET_REFUND' || x.type === 'PAYMENT_VOUCHER' ?'REFUNDED' : 'CONFIRMED' },
            orderCode: x.orderCode || '—',
            amount: (x.amount > 0 ? '+' : '') + this.formatCurrency(x.amount),
            balanceAfter: this.formatCurrency(x.balanceAfter),
            note: x.note || '—'
        }));
    }

    load(): void {
        this.loading.set(true);

        this.storeFinanceService.searchBalanceTransactions({
            page: this.page(),
            pageSize: this.pageSize(),
            asc: false,
            searchParams: { type: (this.filter().type || null) as StoreBalanceTransactionType | null }
        }).subscribe({
            next: response => {
                this.loading.set(false);
                this.transactions.set(response.items ?? []);
                this.totalPages.set(response.totalPages);
                this.totalRecords.set(response.totalRecords);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được lịch sử số dư');
            }
        });
    }

    onFilterChange(value: BalanceFilter): void {
        this.filter.set({ type: String(value?.type ?? '') });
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

    private formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }
}
