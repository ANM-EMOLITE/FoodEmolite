import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InventoryService } from '../../../common/services/inventory.service';
import { ProfileService } from '../../../common/services/profile.service';
import { ToastService } from '../../../common/services/toast.service';
import {
    InventoryReceiptResponse,
    InventoryStocktakeResponse
} from '../../../common/models/inventory.model';
import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import { TableColumn, TableRow } from '../../../common/models/front-end/table/table-column.model';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

type InventoryTab = 'receipts' | 'stocktakes';

const INVENTORY_TABS: InventoryTab[] = ['receipts', 'stocktakes'];

interface InventoryFilter {
    keyword: string;
    fromDate: string;
    toDate: string;
}

const EMPTY_FILTER: InventoryFilter = { keyword: '', fromDate: '', toDate: '' };

@Component({
    selector: 'app-page-agent-inventory',
    imports: [
        CanDirective,
        AppTableComponent,
        FilterComponent
    ],
    templateUrl: './agent-inventory.html'
})
export class PageAgentInventoryComponent {
    readonly authService = inject(AuthService);
    private readonly inventoryService = inject(InventoryService);
    private readonly profileService = inject(ProfileService);
    private readonly toastService = inject(ToastService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);

    readonly tabs: { key: InventoryTab; label: string }[] = [
        { key: 'receipts', label: 'Phiếu nhập' },
        { key: 'stocktakes', label: 'Phiếu kiểm kho' }
    ];

    activeTab = signal<InventoryTab>('receipts');

    storeRefCode = signal<string | null>(null);

    loading = signal(false);
    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);
    asc = signal(false);
    filter = signal<InventoryFilter>({ ...EMPTY_FILTER });

    receipts = signal<InventoryReceiptResponse[]>([]);
    stocktakes = signal<InventoryStocktakeResponse[]>([]);

    readonly documentFilterFields: FilterField[] = [
        { key: 'keyword', label: 'Tìm kiếm', type: 'text', placeholder: 'Mã phiếu, nhà cung cấp, ghi chú' },
        { key: 'fromDate', toKey: 'toDate', label: 'Thời gian', type: 'dateRange', placeholder: 'Tất cả thời gian' }
    ];

    readonly receiptColumns: TableColumn[] = [
        { key: 'createdAt', label: 'Thời gian', width: '170px', type: 'date', sortable: true },
        { key: 'receiptCode', label: 'Mã phiếu', width: '130px' },
        { key: 'supplierName', label: 'Nhà cung cấp', width: '200px' },
        { key: 'totalItems', label: 'Số món', width: '100px', align: 'right' },
        { key: 'totalQuantity', label: 'Số lượng', width: '110px', align: 'right' },
        { key: 'totalAmount', label: 'Tổng tiền', width: '150px', align: 'right' },
        { key: 'actorName', label: 'Người nhập', width: '170px' },
        { key: 'note', label: 'Ghi chú' }
    ];

    readonly stocktakeColumns: TableColumn[] = [
        { key: 'createdAt', label: 'Thời gian', width: '170px', type: 'date', sortable: true },
        { key: 'stocktakeCode', label: 'Mã phiếu', width: '130px' },
        { key: 'totalItems', label: 'Số món', width: '100px', align: 'right' },
        { key: 'totalDifference', label: 'Chênh lệch', width: '120px', align: 'right' },
        { key: 'differenceValue', label: 'Giá trị lệch', width: '150px', align: 'right' },
        { key: 'actorName', label: 'Người kiểm', width: '170px' },
        { key: 'note', label: 'Ghi chú' }
    ];

    constructor() {
        this.activeTab.set(this.parseTab(this.route.snapshot.queryParamMap.get('tab')));

        const keyword = this.route.snapshot.queryParamMap.get('keyword');
        if (keyword) {
            this.filter.set({ ...EMPTY_FILTER, keyword });
        }

        this.route.queryParamMap
            .pipe(takeUntilDestroyed())
            .subscribe(params => this.applyTab(this.parseTab(params.get('tab'))));

        this.loadStore();
        this.load();
    }

    columns(): TableColumn[] {
        switch (this.activeTab()) {
            case 'stocktakes':
                return this.stocktakeColumns;
            default:
                return this.receiptColumns;
        }
    }

    rows(): TableRow[] {
        switch (this.activeTab()) {
            case 'receipts':
                return this.receipts().map(x => ({
                    id: x.id,
                    createdAt: x.createdAt,
                    receiptCode: x.receiptCode,
                    supplierName: x.supplierName || '—',
                    totalItems: x.totalItems,
                    totalQuantity: x.totalQuantity,
                    totalAmount: this.formatCurrency(x.totalAmount),
                    actorName: x.actorName || '—',
                    note: x.note || ''
                }));
            case 'stocktakes':
                return this.stocktakes().map(x => ({
                    id: x.id,
                    createdAt: x.createdAt,
                    stocktakeCode: x.stocktakeCode,
                    totalItems: x.totalItems,
                    totalDifference: this.formatDifference(x.totalDifference),
                    differenceValue: this.formatCurrency(x.differenceValue),
                    actorName: x.actorName || '—',
                    note: x.note || ''
                }));
            default:
                return [];
        }
    }

    currentTabLabel(): string {
        return this.tabs.find(t => t.key === this.activeTab())?.label ?? 'Kho Hàng';
    }

    currentTabDescription(): string {
        return this.activeTab() === 'stocktakes'
            ? 'Kiểm đếm tồn kho thực tế và điều chỉnh chênh lệch'
            : 'Tạo và theo dõi các phiếu nhập hàng vào kho';
    }

    emptyText(): string {
        return this.activeTab() === 'stocktakes' ? 'Chưa có phiếu kiểm kho nào' : 'Chưa có phiếu nhập nào';
    }

    switchTab(tab: InventoryTab): void {
        if (tab === this.activeTab()) {
            return;
        }

        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { tab },
            queryParamsHandling: 'merge'
        });
    }

    private parseTab(value: string | null): InventoryTab {
        if (!this.authService.can('receipt.view')) return 'stocktakes';
        if (!this.authService.can('stocktake.view')) return 'receipts';
        return INVENTORY_TABS.includes(value as InventoryTab) ? value as InventoryTab : 'receipts';
    }

    private applyTab(tab: InventoryTab): void {
        if (tab === this.activeTab()) {
            return;
        }

        this.activeTab.set(tab);
        this.filter.set({ ...EMPTY_FILTER });
        this.page.set(1);
        this.asc.set(false);
        this.load();
    }

    load(): void {
        this.loading.set(true);

        const filter = this.filter();
        const base = {
            page: this.page(),
            pageSize: this.pageSize(),
            sortBy: 'createdAt',
            asc: this.asc()
        };
        const dateRange = {
            keyword: filter.keyword || null,
            fromDate: filter.fromDate || null,
            toDate: filter.toDate || null
        };

        const done = (response: { totalPages: number; totalRecords: number }) => {
            this.loading.set(false);
            this.totalPages.set(response.totalPages);
            this.totalRecords.set(response.totalRecords);
        };
        const fail = () => {
            this.loading.set(false);
            this.toastService.error('Không tải được dữ liệu kho');
        };

        switch (this.activeTab()) {
            case 'receipts':
                this.inventoryService.searchReceipts({ ...base, searchParams: dateRange }).subscribe({
                    next: response => {
                        this.receipts.set(response.items ?? []);
                        done(response);
                    },
                    error: fail
                });
                break;
            case 'stocktakes':
                this.inventoryService.searchStocktakes({ ...base, searchParams: dateRange }).subscribe({
                    next: response => {
                        this.stocktakes.set(response.items ?? []);
                        done(response);
                    },
                    error: fail
                });
                break;
        }
    }

    onFilterChange(value: InventoryFilter): void {
        this.filter.set({ ...EMPTY_FILTER, ...value });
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

    onSortChange(): void {
        this.asc.set(!this.asc());
        this.page.set(1);
        this.load();
    }

    onRowClick(row: TableRow): void {
        const segment = this.activeTab() === 'stocktakes' ? 'stocktakes' : 'receipts';
        this.router.navigateByUrl(`/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_INVENTORY}/${segment}/${row.id}`);
    }

    openReceipt(): void {
        this.router.navigateByUrl(`/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_INVENTORY_RECEIPT_CREATE}`);
    }

    openStocktake(): void {
        this.router.navigateByUrl(`/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_INVENTORY_STOCKTAKE_CREATE}`);
    }

    private loadStore(): void {
        this.profileService.getMyProfile().subscribe({
            next: response => this.storeRefCode.set(response.data?.store?.refCode ?? null)
        });
    }

    private formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    private formatDifference(value: number): string {
        return value > 0 ? `+${value}` : `${value}`;
    }
}
