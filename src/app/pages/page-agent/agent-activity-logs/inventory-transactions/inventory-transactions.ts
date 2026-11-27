import { Component, inject, signal } from '@angular/core';
import { InventoryService } from '../../../../common/services/inventory.service';
import { ToastService } from '../../../../common/services/toast.service';
import { InventoryTransactionResponse } from '../../../../common/models/inventory.model';
import {
    INVENTORY_TRANSACTION_TYPE_OPTIONS,
    INVENTORY_TRANSACTION_TYPE_TEXT,
    InventoryTransactionType
} from '../../../../common/enums/inventory.enum';
import { AppTableComponent } from '../../../../shared/component/table/table';
import { FilterComponent } from '../../../../shared/component/filter/filter';
import { FilterField } from '../../../../common/models/front-end/filter/filter-field.model';
import { TableColumn, TableRow } from '../../../../common/models/front-end/table/table-column.model';

interface InventoryTransactionFilter {
    keyword: string;
    type: InventoryTransactionType | '';
    fromDate: string;
    toDate: string;
}

const EMPTY_FILTER: InventoryTransactionFilter = { keyword: '', type: '', fromDate: '', toDate: '' };

const TYPE_TONE: Record<InventoryTransactionType, string> = {
    [InventoryTransactionType.Initial]: 'DRAFT',
    [InventoryTransactionType.Import]: 'ACTIVE',
    [InventoryTransactionType.Sale]: 'SCHEDULED',
    [InventoryTransactionType.CancelReturn]: 'PAUSED',
    [InventoryTransactionType.Adjust]: 'DRAFT',
    [InventoryTransactionType.Stocktake]: 'PROMO'
};

@Component({
    selector: 'app-inventory-transactions',
    imports: [AppTableComponent, FilterComponent],
    templateUrl: './inventory-transactions.html'
})
export class InventoryTransactionsComponent {
    private readonly inventoryService = inject(InventoryService);
    private readonly toastService = inject(ToastService);

    loading = signal(false);
    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);
    asc = signal(false);
    filter = signal<InventoryTransactionFilter>({ ...EMPTY_FILTER });
    transactions = signal<InventoryTransactionResponse[]>([]);

    readonly filterFields: FilterField[] = [
        { key: 'keyword', label: 'Tìm kiếm', type: 'text', placeholder: 'Tên món, mã món, mã phiếu/đơn' },
        { key: 'type', label: 'Loại', type: 'select', placeholder: 'Tất cả', options: INVENTORY_TRANSACTION_TYPE_OPTIONS },
        { key: 'fromDate', label: 'Từ ngày', type: 'date', placeholder: 'Từ ngày' },
        { key: 'toDate', label: 'Đến ngày', type: 'date', placeholder: 'Đến ngày' }
    ];

    readonly columns: TableColumn[] = [
        { key: 'createdAt', label: 'Thời gian', width: '170px', type: 'date', sortable: true },
        { key: 'food', label: 'Món', width: '240px', type: 'product' },
        { key: 'type', label: 'Loại', width: '160px', align: 'center', type: 'badge' },
        { key: 'quantityChange', label: 'Thay đổi', width: '100px', align: 'right' },
        { key: 'quantityAfter', label: 'Tồn sau', width: '100px', align: 'right' },
        { key: 'referenceCode', label: 'Chứng từ', width: '140px' },
        { key: 'actorName', label: 'Người thực hiện', width: '170px' },
        { key: 'note', label: 'Ghi chú' }
    ];

    constructor() {
        this.load();
    }

    rows(): TableRow[] {
        return this.transactions().map(x => ({
            id: x.id,
            createdAt: x.createdAt,
            food: { text: x.foodName, sub: x.productCode, image: x.thumbnailUrl },
            type: { text: INVENTORY_TRANSACTION_TYPE_TEXT[x.type] ?? x.type, value: TYPE_TONE[x.type] ?? 'DRAFT' },
            quantityChange: x.quantityChange > 0 ? `+${x.quantityChange}` : `${x.quantityChange}`,
            quantityAfter: x.quantityAfter,
            referenceCode: x.referenceCode || '—',
            actorName: x.actorName || '—',
            note: x.note || ''
        }));
    }

    load(): void {
        this.loading.set(true);
        const filter = this.filter();

        this.inventoryService.searchTransactions({
            page: this.page(),
            pageSize: this.pageSize(),
            sortBy: 'createdAt',
            asc: this.asc(),
            searchParams: {
                keyword: filter.keyword || null,
                fromDate: filter.fromDate || null,
                toDate: filter.toDate || null,
                type: filter.type || null
            }
        }).subscribe({
            next: response => {
                this.loading.set(false);
                this.transactions.set(response.items ?? []);
                this.totalPages.set(response.totalPages);
                this.totalRecords.set(response.totalRecords);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được biến động kho');
            }
        });
    }

    onFilterChange(value: InventoryTransactionFilter): void {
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
}
