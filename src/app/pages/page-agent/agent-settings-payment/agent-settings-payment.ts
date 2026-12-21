import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ProfileService } from '../../../common/services/profile.service';
import { StoreService } from '../../../common/services/store.service';
import { ToastService } from '../../../common/services/toast.service';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

@Component({
    selector: 'app-page-agent-settings-payment',
    imports: [CanDirective, LucideAngularModule, RouterLink],
    templateUrl: './agent-settings-payment.html'
})
export class PageAgentSettingsPaymentComponent implements HasUnsavedChanges {
    readonly authService = inject(AuthService);
    private readonly profileService = inject(ProfileService);
    private readonly storeService = inject(StoreService);
    private readonly toastService = inject(ToastService);

    readonly bankAccountLink = `/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_SETTINGS}/${URL_ENDPOINT.AGENT_SETTINGS_BANK}`;

    readonly loading = signal(true);
    readonly isSubmitting = signal(false);
    readonly allowCash = signal(true);
    readonly allowBankTransfer = signal(true);
    readonly hasBankAccount = signal(false);

    private saved = { allowCash: true, allowBankTransfer: true };

    readonly isDirty = computed(() =>
        this.allowCash() !== this.saved.allowCash || this.allowBankTransfer() !== this.saved.allowBankTransfer);

    readonly isValid = computed(() => (this.allowCash() || this.allowBankTransfer()) && (!this.allowBankTransfer() || this.hasBankAccount()));

    hasUnsavedChanges(): boolean {
        return !this.loading() && this.isDirty();
    }

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());

        this.profileService.getMyProfile().subscribe({
            next: response => {
                const store = response.data?.store;
                this.allowCash.set(store?.allowCash ?? true);
                this.allowBankTransfer.set(store?.allowBankTransfer ?? true);
                this.saved = { allowCash: this.allowCash(), allowBankTransfer: this.allowBankTransfer() };
                this.hasBankAccount.set((response.data?.bankAccounts ?? []).some(x => x.isActive));
                this.loading.set(false);
            },
            error: () => this.loading.set(false)
        });
    }

    toggleCash(): void {
        this.allowCash.update(v => !v);
    }

    toggleBankTransfer(): void {
        if (!this.allowBankTransfer() && !this.hasBankAccount()) return;
        this.allowBankTransfer.update(v => !v);
    }

    reset(): void {
        this.allowCash.set(this.saved.allowCash);
        this.allowBankTransfer.set(this.saved.allowBankTransfer);
    }

    save(): void {
        if (!this.isValid() || this.isSubmitting()) {
            return;
        }

        this.isSubmitting.set(true);

        this.storeService.updateMyPaymentMethods({ allowCash: this.allowCash(), allowBankTransfer: this.allowBankTransfer() }).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Lưu thất bại');
                    return;
                }

                this.saved = { allowCash: this.allowCash(), allowBankTransfer: this.allowBankTransfer() };

                this.toastService.success(response.message || 'Đã lưu phương thức thanh toán');
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Lưu thất bại');
            }
        });
    }
}
