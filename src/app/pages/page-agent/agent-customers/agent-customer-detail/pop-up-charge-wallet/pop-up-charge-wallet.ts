import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { EMPTY, Subject, catchError, debounceTime, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CustomerService } from '../../../../../common/services/customer.service';
import { ToastService } from '../../../../../common/services/toast.service';
import { WalletChargeInfo, WalletChargeOrder } from '../../../../../common/models/customer.model';

@Component({
    selector: 'app-pop-up-charge-wallet',
    imports: [DatePipe, FormsModule, LucideAngularModule],
    templateUrl: './pop-up-charge-wallet.html'
})
export class PopUpChargeWalletComponent implements OnInit {
    private readonly customerService = inject(CustomerService);
    private readonly toastService = inject(ToastService);

    refCode = input.required<string>();
    isGuest = input.required<boolean>();
    customerName = input.required<string>();

    charged = output<void>();
    closed = output<void>();

    readonly loading = signal(true);
    readonly isSubmitting = signal(false);
    readonly info = signal<WalletChargeInfo | null>(null);
    readonly keyword = signal('');
    readonly selectedId = signal<number | null>(null);

    readonly selected = computed(() => this.info()?.orders.find(x => x.id === this.selectedId()) ?? null);

    private readonly search$ = new Subject<string>();

    constructor() {
        this.search$.pipe(
            debounceTime(300),
            switchMap(keyword => this.customerService.getWalletChargeInfo(this.refCode(), this.isGuest(), keyword).pipe(
                catchError(() => {
                    this.toastService.error('Không tìm được đơn của khách');
                    return EMPTY;
                })
            )),
            takeUntilDestroyed()
        ).subscribe(response => {
            if (response.isSuccess && response.data) {
                this.info.set(response.data);
            }
        });
    }

    ngOnInit(): void {
        this.customerService.getWalletChargeInfo(this.refCode(), this.isGuest(), '').subscribe({
            next: response => {
                this.loading.set(false);

                if (!response.isSuccess || !response.data) {
                    this.toastService.error(response.message || 'Không tải được ví khách');
                    this.closed.emit();
                    return;
                }

                this.info.set(response.data);
            },
            error: () => {
                this.toastService.error('Không tải được ví khách');
                this.closed.emit();
            }
        });
    }

    onKeywordChange(value: string): void {
        this.keyword.set(value);
        this.selectedId.set(null);
        this.search$.next(value);
    }

    canCharge(order: WalletChargeOrder): boolean {
        return order.totalAmount <= (this.info()?.maxAmount ?? 0);
    }

    confirm(): void {
        const order = this.selected();

        if (!order || this.isSubmitting()) {
            return;
        }

        this.isSubmitting.set(true);

        this.customerService.chargeWallet(this.refCode(), this.isGuest(), order.id).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Không trừ được ví khách');
                    return;
                }

                this.toastService.success(response.message || 'Đã trừ ví khách');
                this.charged.emit();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Không trừ được ví khách');
            }
        });
    }

    formatCurrency(value: number): string {
        return `${value.toLocaleString('vi-VN')}đ`;
    }
}
