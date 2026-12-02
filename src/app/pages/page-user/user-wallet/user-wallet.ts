import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { AuthService } from '../../../common/services/auth.service';
import { ToastService } from '../../../common/services/toast.service';
import { WalletService } from '../../../common/services/wallet.service';
import {
    WALLET_TOPUP_STATUS_TEXT,
    WALLET_TRANSACTION_TEXT,
    WalletSummary
} from '../../../common/models/wallet.model';

const MIN_AMOUNT = 10_000;
const MAX_AMOUNT = 50_000_000;

@Component({
    selector: 'app-page-user-wallet',
    imports: [LucideAngularModule, DecimalPipe, DatePipe],
    templateUrl: './user-wallet.html'
})
export class PageUserWalletComponent {
    private readonly router = inject(Router);
    private readonly authService = inject(AuthService);
    private readonly toastService = inject(ToastService);
    private readonly walletService = inject(WalletService);

    readonly presets = [10_000, 20_000, 50_000, 100_000, 200_000, 500_000];
    readonly statusText = WALLET_TOPUP_STATUS_TEXT;
    readonly transactionText = WALLET_TRANSACTION_TEXT;
    readonly steps = [
        { icon: 'wallet', title: 'Chọn mệnh giá', desc: 'Chọn mức có sẵn hoặc tự nhập số tiền muốn nạp' },
        { icon: 'qr-code', title: 'Quét mã QR', desc: 'Chuyển khoản đúng số tiền và nội dung hiển thị' },
        { icon: 'circle-check', title: 'Chờ admin duyệt', desc: 'Tiền được cộng vào ví ngay khi admin xác nhận' }
    ];

    readonly isLoggedIn = computed(() => this.authService.isLoggedIn());
    readonly wallet = signal<WalletSummary | null>(null);
    readonly loading = signal(true);
    readonly selected = signal<number | null>(null);
    readonly customText = signal('');
    readonly submitting = signal(false);
    readonly showGuestWarning = signal(false);
    readonly historyTab = signal<'topups' | 'transactions'>('topups');

    readonly pendingAmount = computed(() =>
        (this.wallet()?.topups ?? []).filter(x => x.status === 'PENDING').reduce((sum, x) => sum + x.amount, 0));
    readonly approvedAmount = computed(() =>
        (this.wallet()?.topups ?? []).filter(x => x.status === 'APPROVED').reduce((sum, x) => sum + x.amount, 0));

    readonly amount = computed(() => {
        const custom = Number(this.customText().replace(/\D/g, ''));
        return custom > 0 ? custom : this.selected() ?? 0;
    });

    readonly amountError = computed(() => {
        const amount = this.amount();
        if (!amount) return '';
        if (amount < MIN_AMOUNT) return 'Số tiền nạp tối thiểu 10.000đ';
        if (amount > MAX_AMOUNT) return 'Số tiền nạp tối đa 50.000.000đ';
        if (amount % 1000 !== 0) return 'Số tiền phải chia hết cho 1.000đ';
        return '';
    });

    readonly canSubmit = computed(() => this.amount() > 0 && !this.amountError() && !this.submitting());

    constructor() {
        this.walletService.getMyWallet().subscribe({
            next: res => {
                this.wallet.set(res.data);
                this.loading.set(false);
            },
            error: () => this.loading.set(false)
        });
    }

    pickPreset(value: number): void {
        this.selected.set(value);
        this.customText.set('');
    }

    onCustomInput(event: Event): void {
        const input = event.target as HTMLInputElement;
        const digits = input.value.replace(/\D/g, '').slice(0, 9);
        const formatted = digits ? Number(digits).toLocaleString('vi-VN') : '';
        input.value = formatted;
        this.customText.set(formatted);
        if (digits) this.selected.set(null);
    }

    submit(): void {
        if (!this.canSubmit()) return;

        if (!this.isLoggedIn()) {
            this.showGuestWarning.set(true);
            return;
        }

        this.createTopup();
    }

    createTopup(): void {
        this.showGuestWarning.set(false);
        this.submitting.set(true);

        this.walletService.createTopup(this.amount()).subscribe({
            next: res => {
                this.submitting.set(false);
                if (!res.isSuccess || !res.data) {
                    this.toastService.error(res.message || 'Không tạo được yêu cầu nạp');
                    return;
                }
                this.openTopup(res.data.code);
            },
            error: () => {
                this.submitting.set(false);
                this.toastService.error('Không tạo được yêu cầu nạp');
            }
        });
    }

    openTopup(code: string): void {
        this.router.navigate(['/', URL_ENDPOINT.USER, 'wallet', 'topup', code]);
    }

    goLogin(): void {
        this.router.navigateByUrl(URL_ENDPOINT.LOGIN);
    }

    back(): void {
        this.router.navigate(['/', URL_ENDPOINT.USER, URL_ENDPOINT.USER_STORES]);
    }
}
