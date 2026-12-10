import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { environment } from '../../../../environment/environment';
import { BANK_TRANSACTION_STATUS_TEXT, BankTransaction, SEPAY_REFERRAL_URL, SePayStatus } from '../../../common/models/sepay.model';
import { SePayService } from '../../../common/services/sepay.service';
import { SEPAY_BANK_NAMES } from '../../../common/constants/sepay-banks';
import { ToastService } from '../../../common/services/toast.service';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';

@Component({
    selector: 'app-page-agent-settings-sepay',
    imports: [TooltipDirective, FormsModule, DatePipe, DecimalPipe, RouterLink, LucideAngularModule, ConfirmPopupComponent],
    templateUrl: './agent-settings-sepay.html'
})
export class PageAgentSettingsSePayComponent implements HasUnsavedChanges {
    private readonly sePayService = inject(SePayService);
    private readonly toastService = inject(ToastService);

    readonly referralUrl = SEPAY_REFERRAL_URL;
    readonly sePayBankNames = SEPAY_BANK_NAMES;
    readonly webhookUrl = `${environment.apiUrl.replace(/\/$/, '')}/payments/sepay/webhook`;
    readonly transactionsLink = ['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_BANK_TRANSACTIONS];
    readonly transactionStatusText = BANK_TRANSACTION_STATUS_TEXT;
    readonly lastTransaction = signal<BankTransaction | null>(null);
    readonly bankLink = ['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_SETTINGS, URL_ENDPOINT.AGENT_SETTINGS_BANK];

    readonly status = signal<SePayStatus | null>(null);
    readonly loading = signal(true);
    readonly isSubmitting = signal(false);
    readonly apiToken = signal('');
    readonly confirming = signal<'regenerate' | 'disconnect' | null>(null);

    readonly isConnected = computed(() => !!this.status()?.lastReceivedAt);

    hasUnsavedChanges(): boolean {
        return !this.isSubmitting() && !!this.apiToken().trim();
    }

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());
        this.load();
    }

    load(): void {
        this.sePayService.getStatus().subscribe({
            next: response => {
                this.loading.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.status.set(response.data);

                if (response.data?.lastReceivedAt) {
                    this.sePayService.searchTransactions({ page: 1, pageSize: 1, asc: false, searchParams: null }).subscribe(res =>
                        this.lastTransaction.set(res.data?.items?.[0] ?? null));
                }
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được trạng thái SePay');
            }
        });
    }

    generateKey(): void {
        this.confirming.set(null);
        this.isSubmitting.set(true);
        this.sePayService.generateKey().subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.status.set(response.data);
                this.toastService.success('Đã tạo khoá, dán vào webhook trên SePay');
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Không tạo được khoá');
            }
        });
    }

    disconnect(): void {
        this.isSubmitting.set(true);
        this.sePayService.disconnect().subscribe({
            next: response => {
                this.isSubmitting.set(false);
                this.confirming.set(null);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.toastService.success(response.message);
                this.load();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Không ngắt được kết nối');
            }
        });
    }

    saveApiToken(remove = false): void {
        const token = remove ? null : this.apiToken().trim();

        if (!remove && !token) {
            return;
        }

        this.isSubmitting.set(true);
        this.sePayService.saveApiToken(token).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.apiToken.set('');
                this.toastService.success(response.message);
                this.load();
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Không lưu được API Token');
            }
        });
    }

    copy(value: string, label: string): void {
        navigator.clipboard.writeText(value).then(
            () => this.toastService.success(`Đã sao chép ${label}`),
            () => this.toastService.error('Không sao chép được')
        );
    }
}
