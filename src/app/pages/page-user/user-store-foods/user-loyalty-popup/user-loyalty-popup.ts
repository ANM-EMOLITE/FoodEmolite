import { Component, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';
import { CustomerLoyalty, describeLoyaltyReward, LoyaltyReward } from '../../../../common/models/loyalty.model';
import { LoyaltyService } from '../../../../common/services/loyalty.service';
import { ToastService } from '../../../../common/services/toast.service';

@Component({
    selector: 'app-user-loyalty-popup',
    imports: [DatePipe, LucideAngularModule],
    templateUrl: './user-loyalty-popup.html'
})
export class UserLoyaltyPopupComponent {
    private readonly loyaltyService = inject(LoyaltyService);
    private readonly toastService = inject(ToastService);

    loyalty = input.required<CustomerLoyalty>();
    storeRefCode = input.required<string>();
    deviceId = input<string | null>(null);
    closed = output<void>();
    changed = output<void>();

    readonly describe = describeLoyaltyReward;
    readonly tab = signal<'rewards' | 'vouchers' | 'history'>('rewards');
    readonly redeemTarget = signal<LoyaltyReward | null>(null);
    readonly redeeming = signal(false);

    confirmRedeem(): void {
        const reward = this.redeemTarget();
        if (!reward || this.redeeming()) return;

        this.redeeming.set(true);
        this.loyaltyService.redeem(this.storeRefCode(), reward.id, this.deviceId()).subscribe({
            next: response => {
                this.redeeming.set(false);
                this.redeemTarget.set(null);
                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Đổi quà thất bại');
                    return;
                }
                this.toastService.success(response.data || 'Đổi quà thành công');
                this.tab.set('vouchers');
                this.changed.emit();
            },
            error: () => {
                this.redeeming.set(false);
                this.toastService.error('Đổi quà thất bại');
            }
        });
    }
}
