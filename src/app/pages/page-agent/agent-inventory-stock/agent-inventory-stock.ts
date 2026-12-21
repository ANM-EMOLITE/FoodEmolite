import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { InventoryService } from '../../../common/services/inventory.service';
import { ProfileService } from '../../../common/services/profile.service';
import { StoreFoodCategoryService } from '../../../common/services/store-food-category.service';
import { ToastService } from '../../../common/services/toast.service';
import { InventoryStockItem, InventoryStockStatus, InventoryStockSummary } from '../../../common/models/inventory.model';
import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import { TableColumn, TableRow } from '../../../common/models/front-end/table/table-column.model';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, merge } from 'rxjs';
import { RealtimeService } from '../../../common/services/realtime.service';
import { exportExcel, excelFileName } from '../../../common/utils/excel-export';
import { CanDirective } from '../../../shared/directive/can.directive';

interface StockFilter {
    keyword: string;
    categoryId: number | '';
    stockStatus: InventoryStockStatus | '';
}

const EMPTY_FILTER: StockFilter = { keyword: '', categoryId: '', stockStatus: '' };

const STOCK_STATUS_TEXT: Record<InventoryStockStatus, string> = {
    OUT_OF_STOCK: 'Hết hàng',
    LOW_STOCK: 'Sắp hết',
    IN_STOCK: 'Còn hàng'
};

const STOCK_STATUS_TONE: Record<InventoryStockStatus, string> = {
    OUT_OF_STOCK: 'CANCELLED',
    LOW_STOCK: 'PAUSED',
    IN_STOCK: 'ACTIVE'
};

const STATUS_OPTIONS = [
    { label: 'Tất cả', value: '' },
    { label: STOCK_STATUS_TEXT.OUT_OF_STOCK, value: 'OUT_OF_STOCK' },
    { label: STOCK_STATUS_TEXT.LOW_STOCK, value: 'LOW_STOCK' },
    { label: STOCK_STATUS_TEXT.IN_STOCK, value: 'IN_STOCK' }
];

@Component({
    selector: 'app-page-agent-inventory-stock',
    imports: [CanDirective, AppTableComponent, FilterComponent, LucideAngularModule],
    templateUrl: './agent-inventory-stock.html'
})
export class PageAgentInventoryStockComponent {
    readonly isExporting = signal(false);
    private readonly realtimeService = inject(RealtimeService);
    private readonly inventoryService = inject(InventoryService);
    private readonly profileService = inject(ProfileService);
    private readonly categoryService = inject(StoreFoodCategoryService);
    private readonly toastService = inject(ToastService);
    private readonly route = inject(ActivatedRoute);

    loading = signal(false);
    items = signal<InventoryStockItem[]>([]);
    summary = signal<InventoryStockSummary | null>(null);

    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);
    sortBy = signal('');
    asc = signal(true);
    filter = signal<StockFilter>({ ...EMPTY_FILTER });

    filterFields: FilterField[] = this.buildFilterFields([{ label: 'Tất cả danh mục', value: '' }]);

    readonly columns: TableColumn[] = [
        { key: 'food', label: 'Món', width: '260px', type: 'product' },
        { key: 'category', label: 'Danh mục', width: '160px' },
        { key: 'quantity', label: 'Tồn kho', width: '110px', align: 'right', sortable: true },
        { key: 'costPrice', label: 'Giá vốn', width: '130px', align: 'right' },
        { key: 'price', label: 'Giá bán', width: '130px', align: 'right' },
        { key: 'stockValue', label: 'Giá trị tồn', width: '150px', align: 'right', sortable: true },
        { key: 'status', label: 'Trạng thái', width: '130px', align: 'center', type: 'badge' }
    ];

    constructor() {
        merge(this.realtimeService.foodQuantityChanged$, this.realtimeService.stockAlert$)
            .pipe(debounceTime(500), takeUntilDestroyed())
            .subscribe(() => { this.load(true); this.loadSummary(); });

        const status = this.route.snapshot.queryParamMap.get('status');
        if (status && status in STOCK_STATUS_TEXT) {
            this.filter.set({ ...EMPTY_FILTER, stockStatus: status as InventoryStockStatus });
        }

        this.loadCategories();
        this.loadSummary();
        this.load();
    }

    rows(): TableRow[] {
        return this.items().map(x => ({
            id: x.storeFoodId,
            food: { text: x.foodName, sub: x.productCode, image: x.thumbnailUrl },
            category: x.categoryName || '—',
            quantity: x.quantity,
            costPrice: this.formatCurrency(x.costPrice),
            price: this.formatCurrency(x.price),
            stockValue: this.formatCurrency(x.stockValue),
            status: { text: STOCK_STATUS_TEXT[x.stockStatus], value: STOCK_STATUS_TONE[x.stockStatus] }
        }));
    }

    load(silent = false): void {
        if (!silent) this.loading.set(true);
        const filter = this.filter();

        this.inventoryService.searchStock({
            page: this.page(),
            pageSize: this.pageSize(),
            sortBy: this.sortBy() || null,
            asc: this.asc(),
            searchParams: {
                keyword: filter.keyword || null,
                storeFoodCategoryId: filter.categoryId === '' ? null : Number(filter.categoryId),
                stockStatus: filter.stockStatus || null
            }
        }).subscribe({
            next: response => {
                this.loading.set(false);
                this.items.set(response.items ?? []);
                this.totalPages.set(response.totalPages);
                this.totalRecords.set(response.totalRecords);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được tồn kho');
            }
        });
    }

    filterByStatus(status: InventoryStockStatus | ''): void {
        this.filter.set({ ...this.filter(), stockStatus: status });
        this.page.set(1);
        this.load();
    }

    onFilterChange(value: StockFilter): void {
        this.filter.set({ ...EMPTY_FILTER, ...value });
        this.page.set(1);
        this.load();
    }

    onSortChange(key: string): void {
        if (this.sortBy() === key) {
            this.asc.set(!this.asc());
        } else {
            this.sortBy.set(key);
            this.asc.set(false);
        }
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

    formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    formatNumber(value: number): string {
        return new Intl.NumberFormat('vi-VN').format(value);
    }

    private loadSummary(): void {
        this.inventoryService.getStockSummary().subscribe({
            next: response => this.summary.set(response.isSuccess ? response.data ?? null : null)
        });
    }

    private loadCategories(): void {
        this.profileService.getMyProfile().subscribe(profile => {
            const refCode = profile.data?.store?.refCode;
            if (!refCode) return;

            this.categoryService.getByStoreRefCode(refCode).subscribe({
                next: response => {
                    if (!response.isSuccess || !response.data) return;
                    this.filterFields = this.buildFilterFields([
                        { label: 'Tất cả danh mục', value: '' },
                        ...response.data.map(x => ({ label: x.categoryName, value: x.id }))
                    ]);
                },
                error: () => this.toastService.error('Không tải được danh mục món')
            });
        });
    }

    private buildFilterFields(categoryOptions: { label: string; value: string | number }[]): FilterField[] {
        return [
            { key: 'keyword', label: 'Tìm kiếm', type: 'text', placeholder: 'Tên món hoặc mã món' },
            { key: 'categoryId', label: 'Danh mục', type: 'select', placeholder: 'Tất cả danh mục', options: categoryOptions },
            { key: 'stockStatus', label: 'Trạng thái', type: 'select', placeholder: 'Tất cả', options: STATUS_OPTIONS }
        ];
    }

    exportToExcel(): void {
        this.isExporting.set(true);
        this.inventoryService.searchStock({
            page: 1, pageSize: 5000, sortBy: this.sortBy() || null, asc: this.asc(),
            searchParams: {
                keyword: this.filter().keyword || null,
                storeFoodCategoryId: this.filter().categoryId === '' ? null : Number(this.filter().categoryId),
                stockStatus: this.filter().stockStatus || null
            }
        }).subscribe({
            next: response => {
                const items: InventoryStockItem[] = response.items ?? [];
                if (!items.length) {
                    this.isExporting.set(false);
                    this.toastService.error('Không có dữ liệu để xuất');
                    return;
                }
                exportExcel<InventoryStockItem>('Tồn kho', excelFileName('TonKho', items.length), [
                    { header: 'Mã món', width: 14, value: x => x.productCode },
                    { header: 'Tên món', width: 28, value: x => x.foodName },
                    { header: 'Danh mục', width: 18, value: x => x.categoryName },
                    { header: 'Tồn kho', width: 10, value: x => x.quantity, format: 'number' },
                    { header: 'Giá vốn', width: 14, value: x => x.costPrice, format: 'money' },
                    { header: 'Giá bán', width: 14, value: x => x.price, format: 'money' },
                    { header: 'Giá trị tồn', width: 16, value: x => x.stockValue, format: 'money' },
                    { header: 'Trạng thái', width: 14, value: x => STOCK_STATUS_TEXT[x.stockStatus], align: 'center' }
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
