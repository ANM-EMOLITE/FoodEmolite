import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { MoneyInputComponent } from '../../../shared/component/money-input/money-input';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { InventoryService } from '../../../common/services/inventory.service';
import { ProfileService } from '../../../common/services/profile.service';
import { StoreFoodService } from '../../../common/services/store-food.service';
import { SupplierService } from '../../../common/services/supplier.service';
import { ToastService } from '../../../common/services/toast.service';
import { StoreFoodResponse } from '../../../common/models/store-food.model';
import { SupplierResponse } from '../../../common/models/supplier.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { SearchSelectComponent, SearchSelectOption } from '../../../shared/component/search-select/search-select';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';

interface ReceiptLine {
    food: StoreFoodResponse;
    quantity: number;
    unitCost: number;
}

@Component({
    selector: 'app-page-agent-inventory-receipt-create',
    imports: [FormsModule, LucideAngularModule, SearchSelectComponent, ConfirmPopupComponent, MoneyInputComponent],
    templateUrl: './agent-inventory-receipt-create.html'
})
export class PageAgentInventoryReceiptCreateComponent implements HasUnsavedChanges {
    private readonly inventoryService = inject(InventoryService);
    private readonly profileService = inject(ProfileService);
    private readonly storeFoodService = inject(StoreFoodService);
    private readonly supplierService = inject(SupplierService);
    private readonly toastService = inject(ToastService);
    private readonly router = inject(Router);

    readonly foods = signal<StoreFoodResponse[]>([]);
    readonly suppliers = signal<SupplierResponse[]>([]);
    readonly selectedSupplier = signal<SupplierResponse | null>(null);
    readonly supplierKeyword$ = new Subject<string>();
    readonly loadingFoods = signal(true);
    readonly isSubmitting = signal(false);

    readonly supplierId = signal<string | null>(null);
    note = '';

    readonly lines = signal<ReceiptLine[]>([]);

    readonly foodOptions = computed<SearchSelectOption[]>(() => {
        const picked = new Set(this.lines().map(x => x.food.id));

        return this.foods()
            .filter(food => !picked.has(food.id))
            .map(food => ({ value: String(food.id), label: `${food.foodName} (${food.productCode})` }));
    });

    readonly supplierOptions = computed<SearchSelectOption[]>(() => [
        { value: '', label: 'Không chọn nhà cung cấp' },
        ...[
            ...(this.selectedSupplier() && !this.suppliers().some(x => x.id === this.selectedSupplier()!.id) ? [this.selectedSupplier()!] : []),
            ...this.suppliers()
        ].map(x => ({ value: String(x.id), label: `${x.supplierName} (${x.supplierCode})` }))
    ]);

    readonly totalQuantity = computed(() => this.lines().reduce((sum, x) => sum + (Number(x.quantity) || 0), 0));
    readonly totalAmount = computed(() => this.lines().reduce((sum, x) => sum + (Number(x.quantity) || 0) * (Number(x.unitCost) || 0), 0));

    readonly isValid = computed(() =>
        this.lines().length > 0 &&
        this.lines().every(x => x.quantity > 0 && x.unitCost >= 0));

    readonly costChangedLines = computed(() => this.lines()
        .filter(x => this.isCostChanged(x))
        .map(x => ({ ...x, newCostPrice: this.calcNewCostPrice(x) })));

    readonly isCostConfirmOpen = signal(false);
    readonly submitted = signal(false);

    private saved = false;

    selectSupplier(value: string): void {
        this.supplierId.set(value || null);
        this.selectedSupplier.set(this.suppliers().find(x => String(x.id) === value) ?? null);
    }

    hasUnsavedChanges(): boolean {
        return !this.saved && (this.lines().length > 0 || !!this.supplierId() || !!this.note.trim());
    }

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());

        this.supplierKeyword$.pipe(
            debounceTime(300),
            startWith(''),
            distinctUntilChanged(),
            switchMap(keyword => this.supplierService.search({ page: 1, pageSize: 20, sortBy: 'supplierName', asc: true, searchParams: { isActive: true, keyword: keyword || null } }).pipe(
                map(response => response.items ?? []),
                catchError(() => {
                    this.toastService.error('Không tải được danh sách nhà cung cấp');
                    return of([]);
                })
            )),
            takeUntilDestroyed()
        ).subscribe(items => this.suppliers.set(items));

        this.profileService.getMyProfile().subscribe(profile => {
            const refCode = profile.data?.store?.refCode;

            if (!refCode) {
                this.loadingFoods.set(false);
                this.toastService.error('Không tìm thấy cửa hàng của đại lý');
                return;
            }

            this.storeFoodService.getByStoreRefCode(refCode, null, 1, 1000).subscribe({
                next: response => {
                    this.foods.set(response.items ?? []);
                    this.loadingFoods.set(false);
                },
                error: () => {
                    this.loadingFoods.set(false);
                    this.toastService.error('Không tải được danh sách món');
                }
            });
        });
    }

    isCostChanged(line: ReceiptLine): boolean {
        return Number(line.unitCost) !== (line.food.costPrice ?? 0);
    }

    addFood(option: SearchSelectOption): void {
        const food = this.foods().find(x => String(x.id) === option.value);

        if (!food) {
            return;
        }

        this.lines.update(lines => [...lines, { food, quantity: 1, unitCost: food.costPrice ?? 0 }]);
    }

    updateLine(index: number, patch: Partial<ReceiptLine>): void {
        this.lines.update(lines => lines.map((line, i) => i === index ? { ...line, ...patch } : line));
    }

    removeLine(index: number): void {
        this.lines.update(lines => lines.filter((_, i) => i !== index));
    }

    formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    back(): void {
        this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_INVENTORY], { queryParams: { tab: 'receipts' } });
    }

    submit(): void {
        this.submitted.set(true);
        if (!this.isValid() || this.isSubmitting()) {
            return;
        }

        if (this.costChangedLines().length > 0) {
            this.isCostConfirmOpen.set(true);
            return;
        }

        this.save();
    }

    confirmCostChange(): void {
        this.isCostConfirmOpen.set(false);
        this.save();
    }

    private calcNewCostPrice(line: ReceiptLine): number {
        const stock = Math.max(line.food.quantity ?? 0, 0);
        const quantity = Number(line.quantity) || 0;
        const unitCost = Number(line.unitCost) || 0;

        if (stock === 0 || stock + quantity === 0) {
            return unitCost;
        }

        return Math.round(((stock * (line.food.costPrice ?? 0) + quantity * unitCost) / (stock + quantity)) * 100) / 100;
    }

    private save(): void {
        this.isSubmitting.set(true);

        this.inventoryService.createReceipt({
            supplierId: this.supplierId() ? Number(this.supplierId()) : null,
            note: this.note.trim() || null,
            items: this.lines().map(x => ({
                storeFoodId: x.food.id,
                quantity: Number(x.quantity),
                unitCost: Number(x.unitCost)
            }))
        }).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Nhập hàng thất bại');
                    return;
                }

                this.toastService.success(`Đã tạo phiếu nhập ${response.data}`);
                this.saved = true;
                this.back();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Nhập hàng thất bại');
            }
        });
    }
}
