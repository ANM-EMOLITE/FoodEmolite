import { Component, inject, signal } from '@angular/core';
import { DatePipe, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { InventoryService } from '../../../common/services/inventory.service';
import { ToastService } from '../../../common/services/toast.service';
import { InventoryReceiptResponse, InventoryStocktakeResponse } from '../../../common/models/inventory.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';

type DocumentType = 'receipt' | 'stocktake';

@Component({
    selector: 'app-page-agent-inventory-document',
    imports: [DatePipe, LucideAngularModule],
    templateUrl: './agent-inventory-document.html'
})
export class PageAgentInventoryDocumentComponent {
    private readonly inventoryService = inject(InventoryService);
    private readonly toastService = inject(ToastService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly location = inject(Location);

    readonly type: DocumentType = this.route.snapshot.data['docType'] === 'stocktake' ? 'stocktake' : 'receipt';
    readonly loading = signal(true);
    readonly receipt = signal<InventoryReceiptResponse | null>(null);
    readonly stocktake = signal<InventoryStocktakeResponse | null>(null);

    constructor() {
        const id = Number(this.route.snapshot.paramMap.get('id'));

        if (this.type === 'receipt') {
            this.inventoryService.getReceipt(id).subscribe({
                next: response => {
                    this.loading.set(false);
                    if (response.isSuccess && response.data) {
                        this.receipt.set(response.data);
                    } else {
                        this.toastService.error(response.message || 'Không tải được phiếu nhập');
                    }
                },
                error: () => this.loading.set(false)
            });
        } else {
            this.inventoryService.getStocktake(id).subscribe({
                next: response => {
                    this.loading.set(false);
                    if (response.isSuccess && response.data) {
                        this.stocktake.set(response.data);
                    } else {
                        this.toastService.error(response.message || 'Không tải được phiếu kiểm kho');
                    }
                },
                error: () => this.loading.set(false)
            });
        }
    }

    back(): void {
        if (window.history.length > 1) {
            this.location.back();
            return;
        }

        this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_INVENTORY], {
            queryParams: { tab: this.type === 'receipt' ? 'receipts' : 'stocktakes' }
        });
    }

    formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    formatDifference(value: number): string {
        return value > 0 ? `+${value}` : `${value}`;
    }
}
