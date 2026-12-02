import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { ToastService } from '../../../common/services/toast.service';
import { WalletService } from '../../../common/services/wallet.service';
import { WALLET_TOPUP_STATUS_TEXT, WalletTopup } from '../../../common/models/wallet.model';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';

@Component({
    selector: 'app-page-user-wallet-topup',
    imports: [LucideAngularModule, DecimalPipe, ConfirmPopupComponent],
    templateUrl: './user-wallet-topup.html'
})
export class PageUserWalletTopupComponent {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly toastService = inject(ToastService);
    private readonly walletService = inject(WalletService);

    readonly statusText = WALLET_TOPUP_STATUS_TEXT;
    readonly topup = signal<WalletTopup | null>(null);
    readonly loading = signal(true);
    readonly notFound = signal(false);
    readonly cancelling = signal(false);
    readonly confirmCancel = signal(false);

    readonly qrUrl = computed(() => {
        const topup = this.topup();
        return topup?.bankCode && topup.accountNumber ? this.walletService.buildQrUrl(topup) : '';
    });

    readonly rows = computed((): { label: string; value: string; copy: boolean; raw?: string; highlight?: boolean }[] => {
        const topup = this.topup();
        if (!topup) return [];
        return [
            { label: 'Ngân hàng', value: topup.bankName || topup.bankCode || '', copy: false },
            { label: 'Số tài khoản', value: topup.accountNumber ?? '', copy: true },
            { label: 'Chủ tài khoản', value: topup.accountName ?? '', copy: false },
            { label: 'Số tiền', value: topup.amount.toLocaleString('vi-VN') + 'đ', copy: true, raw: String(topup.amount) },
            { label: 'Nội dung', value: topup.code, copy: true, highlight: true }
        ];
    });

    private readonly code = this.route.snapshot.paramMap.get('code') ?? '';
    private timer: ReturnType<typeof setInterval> | null = null;

    constructor() {
        this.load();
        this.timer = setInterval(() => {
            if (this.topup()?.status === 'PENDING') this.load();
        }, 5000);
        inject(DestroyRef).onDestroy(() => {
            if (this.timer) clearInterval(this.timer);
        });
    }

    private load(): void {
        this.walletService.getTopup(this.code).subscribe({
            next: res => {
                this.loading.set(false);
                if (!res.isSuccess || !res.data) {
                    this.notFound.set(true);
                    return;
                }
                const previous = this.topup()?.status;
                this.topup.set(res.data);
                if (previous === 'PENDING' && res.data.status === 'APPROVED') {
                    this.toastService.success('Nạp ví thành công, số dư đã được cộng');
                }
            },
            error: () => this.loading.set(false)
        });
    }

    copy(value: string): void {
        navigator.clipboard.writeText(value).then(
            () => this.toastService.success('Đã sao chép'),
            () => this.toastService.error('Không sao chép được')
        );
    }

    cancel(): void {
        this.cancelling.set(true);
        this.walletService.cancelTopup(this.code).subscribe({
            next: res => {
                this.cancelling.set(false);
                this.confirmCancel.set(false);
                if (!res.isSuccess) {
                    this.toastService.error(res.message || 'Không huỷ được yêu cầu');
                    return;
                }
                this.toastService.success('Đã huỷ yêu cầu nạp');
                this.load();
            },
            error: () => {
                this.cancelling.set(false);
                this.toastService.error('Không huỷ được yêu cầu');
            }
        });
    }

    goWallet(): void {
        this.router.navigate(['/', URL_ENDPOINT.USER, URL_ENDPOINT.USER_WALLET]);
    }
}
