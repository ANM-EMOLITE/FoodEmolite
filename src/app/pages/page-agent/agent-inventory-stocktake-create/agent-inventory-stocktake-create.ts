import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { InventoryService } from '../../../common/services/inventory.service';
import { ProfileService } from '../../../common/services/profile.service';
import { StoreFoodService } from '../../../common/services/store-food.service';
import { ToastService } from '../../../common/services/toast.service';
import { StoreFoodResponse } from '../../../common/models/store-food.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { normalizeVnText } from '../../../common/utils/vn-text';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';

interface StocktakeLine {
    food: StoreFoodResponse;
    actualQuantity: number;
    note: string;
}
import { CheckboxComponent } from '../../../shared/component/checkbox/checkbox';

@Component({
    selector: 'app-page-agent-inventory-stocktake-create',
    imports: [CheckboxComponent, FormsModule, LucideAngularModule],
    templateUrl: './agent-inventory-stocktake-create.html'
})
export class PageAgentInventoryStocktakeCreateComponent implements HasUnsavedChanges {
    private readonly inventoryService = inject(InventoryService);
    private readonly profileService = inject(ProfileService);
    private readonly storeFoodService = inject(StoreFoodService);
    private readonly toastService = inject(ToastService);
    private readonly router = inject(Router);

    readonly loadingFoods = signal(true);
    readonly isSubmitting = signal(false);

    note = '';

    readonly keyword = signal('');
    readonly onlyDifferent = signal(false);
    readonly lines = signal<StocktakeLine[]>([]);

    readonly visibleLines = computed(() => {
        const q = normalizeVnText(this.keyword());

        return this.lines()
            .map((line, index) => ({ line, index }))
            .filter(({ line }) => !this.onlyDifferent() || this.difference(line) !== 0)
            .filter(({ line }) => !q || normalizeVnText(`${line.food.foodName} ${line.food.productCode}`).includes(q));
    });

    readonly changedLines = computed(() => this.lines().filter(line => this.difference(line) !== 0));
    readonly totalDifference = computed(() => this.changedLines().reduce((sum, line) => sum + this.difference(line), 0));
    readonly differenceValue = computed(() =>
        this.changedLines().reduce((sum, line) => sum + this.difference(line) * (line.food.costPrice ?? 0), 0));

    readonly isValid = computed(() =>
        this.lines().length > 0 &&
        this.lines().every(line => this.isValidQuantity(line.actualQuantity)));

    isValidQuantity(value: unknown): boolean {
        return value !== null && value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0;
    }

    readonly submitted = signal(false);
    private saved = false;

    hasUnsavedChanges(): boolean {
        return !this.saved && (this.changedLines().length > 0 || !!this.note.trim() || this.lines().some(line => !!line.note.trim()));
    }

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());

        this.profileService.getMyProfile().subscribe(profile => {
            const refCode = profile.data?.store?.refCode;

            if (!refCode) {
                this.loadingFoods.set(false);
                this.toastService.error('Không tìm thấy cửa hàng của đại lý');
                return;
            }

            this.storeFoodService.getByStoreRefCode(refCode, null, 1, 1000).subscribe({
                next: response => {
                    this.lines.set((response.items ?? []).map(food => ({ food, actualQuantity: food.quantity, note: '' })));
                    this.loadingFoods.set(false);
                },
                error: () => {
                    this.loadingFoods.set(false);
                    this.toastService.error('Không tải được danh sách món');
                }
            });
        });
    }

    difference(line: StocktakeLine): number {
        return Number(line.actualQuantity || 0) - line.food.quantity;
    }

    updateLine(index: number, patch: Partial<StocktakeLine>): void {
        this.lines.update(lines => lines.map((line, i) => i === index ? { ...line, ...patch } : line));
    }

    formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    formatDifference(value: number): string {
        return value > 0 ? `+${value}` : `${value}`;
    }

    back(): void {
        this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_INVENTORY], { queryParams: { tab: 'stocktakes' } });
    }

    submit(): void {
        this.submitted.set(true);
        if (!this.isValid() || this.isSubmitting()) {
            return;
        }

        this.isSubmitting.set(true);

        this.inventoryService.createStocktake({
            note: this.note.trim() || null,
            items: this.lines().map(line => ({
                storeFoodId: line.food.id,
                actualQuantity: Number(line.actualQuantity),
                note: line.note.trim() || null
            }))
        }).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Kiểm kho thất bại');
                    return;
                }

                this.toastService.success(`Đã hoàn tất kiểm kho ${response.data}`);
                this.saved = true;
                this.back();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Kiểm kho thất bại');
            }
        });
    }
}
