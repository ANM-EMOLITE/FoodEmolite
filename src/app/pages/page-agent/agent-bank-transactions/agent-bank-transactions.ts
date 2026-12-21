import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { SePayService } from '../../../common/services/sepay.service';
import { ToastService } from '../../../common/services/toast.service';
import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import { TableAction, TableColumn, TableRow } from '../../../common/models/front-end/table/table-column.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { BANK_TRANSACTION_STATUS_TEXT, BankTransaction, BankTransactionStatus, SePayStatus } from '../../../common/models/sepay.model';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';
import { RealtimeService } from '../../../common/services/realtime.service';
import { AuthService } from '../../../common/services/auth.service';

interface TransactionFilter {
    keyword: string;
    status: string;
    fromDate: string;
    toDate: string;
}

const toDateValue = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const STATUS_BADGE: Record<BankTransactionStatus, string> = { UNMATCHED: 'PENDING', MATCHED: 'ACTIVE', HANDLED: 'ENDED' };

@Component({
    selector: 'app-page-agent-bank-transactions',
    imports: [TooltipDirective, AppTableComponent, FilterComponent, ConfirmPopupComponent, RouterLink, LucideAngularModule],
    templateUrl: './agent-bank-transactions.html'
})
export class PageAgentBankTransactionsComponent {
    readonly authService = inject(AuthService);
    private readonly realtimeService = inject(RealtimeService);
    private readonly sePayService = inject(SePayService);
    private readonly toastService = inject(ToastService);
    private readonly router = inject(Router);

    readonly settingsLink = ['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_SETTINGS, URL_ENDPOINT.AGENT_SETTINGS_SEPAY];

    status = signal<SePayStatus | null>(null);
    tokenHintDismissed = signal(localStorage.getItem('bank-tx-token-hint-dismissed') === '1');

    dismissTokenHint(): void {
        localStorage.setItem('bank-tx-token-hint-dismissed', '1');
        this.tokenHintDismissed.set(true);
    }
    transactions = signal<BankTransaction[]>([]);

    loading = signal(false);
    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);
    filter = signal<TransactionFilter>({
        keyword: '',
        status: '',
        fromDate: toDateValue(new Date(Date.now() - 29 * 86400000)),
        toDate: toDateValue(new Date())
    });

    handling = signal<BankTransaction | null>(null);
    isSubmitting = signal(false);
    syncing = signal(false);

    readonly filterFields: FilterField[] = [
        { key: 'keyword', label: 'Tìm kiếm', type: 'text', placeholder: 'Nội dung, mã đơn, mã tham chiếu' },
        {
            key: 'status', label: 'Trạng thái', type: 'select', placeholder: 'Tất cả',
            options: (Object.keys(BANK_TRANSACTION_STATUS_TEXT) as BankTransactionStatus[]).map(value => ({ label: BANK_TRANSACTION_STATUS_TEXT[value], value }))
        },
        { key: 'fromDate', toKey: 'toDate', label: 'Thời gian', type: 'dateRange' }
    ];

    readonly columns: TableColumn[] = [
        { key: 'transactionDate', label: 'Thời gian', width: '170px', type: 'date' },
        { key: 'account', label: 'Tài khoản', width: '190px' },
        { key: 'amount', label: 'Số tiền', width: '140px', align: 'right' },
        { key: 'status', label: 'Trạng thái', width: '140px', align: 'center', type: 'badge' },
        { key: 'content', label: 'Nội dung', width: '280px' },
        { key: 'orderCode', label: 'Mã đơn', width: '200px' },
        { key: 'note', label: 'Ghi chú', width: '240px' },
        { key: 'actions', label: '', width: '60px', align: 'center', type: 'actions' }
    ];

    constructor() {
        this.realtimeService.bankTransactionReceived$
            .pipe(debounceTime(500), takeUntilDestroyed())
            .subscribe(() => { this.load(true); });

        this.sePayService.getStatus().subscribe({
            next: response => this.status.set(response.data)
        });
        this.load();
    }

    rows(): TableRow[] {
        return this.transactions().map(x => ({
            id: x.transactionId,
            transactionDate: x.transactionDate,
            account: [x.gateway, x.accountNumber].filter(Boolean).join(' '),
            amount: (x.amount < 0 ? '-' : '+') + this.formatCurrency(Math.abs(x.amount)),
            status: x.status
                ? { text: BANK_TRANSACTION_STATUS_TEXT[x.status], value: STATUS_BADGE[x.status] }
                : { text: x.amount < 0 ? 'Tiền ra' : 'Chưa báo về', value: 'ENDED' },
            content: x.content || '—',
            orderCode: x.orderCode || '—',
            note: x.note || '—'
        }));
    }

    readonly rowActions = (row: TableRow): TableAction[] => {
        const item = this.find(row);
        const actions: TableAction[] = [];

        if (item?.orderId && this.authService.can('order.detail')) {
            actions.push({
                key: 'ORDER',
                label: 'Xem đơn hàng',
                icon: [
                    'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
                    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
                ]
            });
        }

        if (item?.id && item.status === 'UNMATCHED' && this.authService.can('bank.handle')) {
            actions.push({ key: 'HANDLED', label: 'Đánh dấu đã xử lý', icon: ['M20 6 9 17l-5-5'] });
        }

        return actions;
    };

    load(silent = false): void {
        if (!silent) this.loading.set(true);
        const filter = this.filter();

        this.sePayService.searchTransactions({
            page: this.page(),
            pageSize: this.pageSize(),
            asc: false,
            searchParams: {
                status: (filter.status || null) as BankTransactionStatus | null,
                keyword: filter.keyword || null,
                fromDate: filter.fromDate || null,
                toDate: filter.toDate || null
            }
        }).subscribe({
            next: response => {
                this.loading.set(false);

                if (!response.isSuccess || !response.data) {
                    this.transactions.set([]);
                    this.toastService.error(response.message || 'Không tải được giao dịch ngân hàng');
                    return;
                }

                this.transactions.set(response.data.items ?? []);
                this.totalRecords.set(response.data.totalRecords);
                this.totalPages.set(Math.max(1, Math.ceil(response.data.totalRecords / this.pageSize())));
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được giao dịch ngân hàng');
            }
        });
    }

    onFilterChange(value: TransactionFilter): void {
        this.filter.set({
            keyword: value?.keyword ?? '',
            status: String(value?.status ?? ''),
            fromDate: value?.fromDate ?? '',
            toDate: value?.toDate ?? ''
        });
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
        const item = this.find(event.row);

        if (!item) {
            return;
        }

        if (event.action === 'ORDER') {
            this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_ORDERS, item.orderId]);
        } else if (event.action === 'HANDLED') {
            this.handling.set(item);
        }
    }

    submitHandled(): void {
        const item = this.handling();

        if (!item?.id) {
            return;
        }

        this.isSubmitting.set(true);
        this.sePayService.markHandled(item.id).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Không cập nhật được giao dịch');
                    return;
                }

                this.toastService.success(response.message);
                this.handling.set(null);
                this.load();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Không cập nhật được giao dịch');
            }
        });
    }

    sync(): void {
        const filter = this.filter();

        this.syncing.set(true);
        this.sePayService.syncTransactions(filter.fromDate || null, filter.toDate || null).subscribe({
            next: response => {
                this.syncing.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Không đồng bộ được giao dịch');
                    return;
                }

                this.toastService.success(response.message);
                this.load();
            },
            error: () => {
                this.syncing.set(false);
                this.toastService.error('Không đồng bộ được giao dịch');
            }
        });
    }

    formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    private find(row: TableRow): BankTransaction | undefined {
        return this.transactions().find(x => x.transactionId === row['id']);
    }
}
