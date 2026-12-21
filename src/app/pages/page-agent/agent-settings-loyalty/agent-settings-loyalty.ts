import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { forkJoin } from 'rxjs';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';
import {
    describeLoyaltyReward,
    LOYALTY_REWARD_TYPE_TEXT,
    LoyaltyReward,
    LoyaltyRewardType,
    LoyaltySetting,
    SaveLoyaltyRewardRequest
} from '../../../common/models/loyalty.model';
import { LoyaltyService } from '../../../common/services/loyalty.service';
import { ProfileService } from '../../../common/services/profile.service';
import { StoreFoodService } from '../../../common/services/store-food.service';
import { ToastService } from '../../../common/services/toast.service';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { DropdownComponent, DropdownOption } from '../../../shared/component/dropdown/dropdown';
import { MoneyInputComponent } from '../../../shared/component/money-input/money-input';
import { SearchSelectComponent, SearchSelectOption } from '../../../shared/component/search-select/search-select';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

interface RewardForm {
    name: string;
    rewardType: LoyaltyRewardType;
    pointsCost: number | null;
    discountAmount: number | null;
    maxItemPrice: number | null;
    buyQuantity: number | null;
    getQuantity: number | null;
    storeFoodIds: number[];
    isActive: boolean;
}

const MAX_SETTING_POINTS = 10000;
const MAX_REWARDS = 20;

@Component({
    selector: 'app-page-agent-settings-loyalty',
    imports: [CanDirective, FormsModule, LucideAngularModule, ConfirmPopupComponent, DropdownComponent, MoneyInputComponent, SearchSelectComponent],
    templateUrl: './agent-settings-loyalty.html'
})
export class PageAgentSettingsLoyaltyComponent implements HasUnsavedChanges {
    readonly authService = inject(AuthService);
    private readonly loyaltyService = inject(LoyaltyService);
    private readonly profileService = inject(ProfileService);
    private readonly storeFoodService = inject(StoreFoodService);
    private readonly toastService = inject(ToastService);

    readonly maxRewards = MAX_REWARDS;
    readonly describe = describeLoyaltyReward;
    readonly typeText = LOYALTY_REWARD_TYPE_TEXT;
    readonly typeOptions: DropdownOption[] = (Object.keys(LOYALTY_REWARD_TYPE_TEXT) as LoyaltyRewardType[])
        .map(value => ({ value, label: LOYALTY_REWARD_TYPE_TEXT[value] }));
    readonly pointFields: { key: 'orderPoints' | 'reviewPoints' | 'reviewImagePoints'; label: string; hint: string; icon: string }[] = [
        { key: 'orderPoints', label: 'Đơn đã thanh toán', hint: 'Cộng khi đơn chuyển sang đã thanh toán, huỷ đơn sẽ trừ lại', icon: 'receipt-text' },
        { key: 'reviewPoints', label: 'Đánh giá đơn hàng', hint: 'Cộng khi khách gửi đánh giá', icon: 'star' },
        { key: 'reviewImagePoints', label: 'Đánh giá có ảnh', hint: 'Cộng thêm nếu đánh giá có ít nhất 1 ảnh', icon: 'image-plus' }
    ];

    readonly loading = signal(true);
    readonly savingSetting = signal(false);
    readonly setting = signal<LoyaltySetting>({ orderPoints: 10, reviewPoints: 10, reviewImagePoints: 10 });
    private savedSetting = JSON.stringify(this.setting());

    readonly rewards = signal<LoyaltyReward[]>([]);
    readonly foods = signal<{ id: number; name: string; price: number }[]>([]);
    readonly rewardFormMode = signal<'closed' | 'new' | number>('closed');
    readonly rewardForm = signal<RewardForm>(this.emptyForm());
    readonly savingReward = signal(false);
    readonly deleteTarget = signal<LoyaltyReward | null>(null);
    readonly deleting = signal(false);

    readonly settingDirty = computed(() => JSON.stringify(this.setting()) !== this.savedSetting);
    readonly maxSettingPoints = MAX_SETTING_POINTS;
    readonly settingPointsError = `Tối đa ${MAX_SETTING_POINTS.toLocaleString('vi-VN')} điểm`;
    readonly settingError = computed(() => {
        const s = this.setting();
        return [s.orderPoints, s.reviewPoints, s.reviewImagePoints].some(x => x < 0 || x > MAX_SETTING_POINTS);
    });

    readonly foodOptions = computed<SearchSelectOption[]>(() => {
        const selected = new Set(this.rewardForm().storeFoodIds);
        return this.foods()
            .filter(x => !selected.has(x.id))
            .map(x => ({ value: String(x.id), label: x.name, hint: `${x.price.toLocaleString('vi-VN')}đ` }));
    });

    readonly selectedFoods = computed(() => {
        const ids = this.rewardForm().storeFoodIds;
        return this.foods().filter(x => ids.includes(x.id));
    });

    readonly rewardSubmitted = signal(false);
    readonly rewardErrors = computed(() => {
        const errors: { name?: string; pointsCost?: string; discountAmount?: string; buyQuantity?: string; getQuantity?: string } = {};
        if (!this.rewardSubmitted()) return errors;
        const f = this.rewardForm();
        if (!f.name.trim()) errors.name = 'Vui lòng nhập tên quà';
        else if (f.name.trim().length > 100) errors.name = 'Tên quà tối đa 100 ký tự';
        if (!f.pointsCost || f.pointsCost <= 0 || f.pointsCost > 1_000_000) errors.pointsCost = 'Số điểm cần đổi từ 1 đến 1.000.000';
        if (f.rewardType === 'DISCOUNT' && (!f.discountAmount || f.discountAmount <= 0 || f.discountAmount > 10_000_000))
            errors.discountAmount = 'Số tiền giảm từ 1đ đến 10.000.000đ';
        if (f.rewardType === 'BUY_X_GET_Y') {
            if (!f.buyQuantity || f.buyQuantity < 1 || f.buyQuantity > 99) errors.buyQuantity = 'Từ 1 đến 99';
            if (!f.getQuantity || f.getQuantity < 1 || f.getQuantity > 99) errors.getQuantity = 'Từ 1 đến 99';
        }
        return errors;
    });

    readonly previewText = computed(() => {
        const f = this.rewardForm();
        return describeLoyaltyReward({
            id: 0,
            name: f.name,
            rewardType: f.rewardType,
            pointsCost: f.pointsCost ?? 0,
            discountAmount: f.discountAmount,
            maxItemPrice: f.maxItemPrice,
            buyQuantity: f.buyQuantity ?? 0,
            getQuantity: f.getQuantity ?? 0,
            storeFoodIds: f.storeFoodIds,
            storeFoodNames: this.selectedFoods().map(x => x.name)
        });
    });

    hasUnsavedChanges(): boolean {
        return !this.loading() && (this.settingDirty() || this.rewardFormMode() !== 'closed');
    }

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());

        forkJoin({
            setting: this.loyaltyService.getSetting(),
            rewards: this.loyaltyService.getRewards()
        }).subscribe({
            next: ({ setting, rewards }) => {
                if (setting.data) {
                    this.setting.set(setting.data);
                    this.savedSetting = JSON.stringify(setting.data);
                }
                this.rewards.set(rewards.data ?? []);
                this.loading.set(false);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được cài đặt tích điểm');
            }
        });

        this.profileService.getMyProfile().subscribe(response => {
            const refCode = response.data?.store?.refCode;
            if (!refCode) return;
            this.storeFoodService.getByStoreRefCode(refCode, null, 1, 500).subscribe({
                next: foods => this.foods.set(foods.items
                    .filter(x => x.price > 0 && !x.isPayLater)
                    .map(x => ({ id: x.id, name: x.foodName, price: x.price }))),
                error: () => this.toastService.error('Không tải được danh sách món')
            });
        });
    }

    setPoints(key: 'orderPoints' | 'reviewPoints' | 'reviewImagePoints', value: string): void {
        const digits = value.replace(/[^0-9]/g, '').slice(0, 6);
        this.setting.update(s => ({ ...s, [key]: digits ? Number(digits) : 0 }));
    }

    resetSetting(): void {
        this.setting.set(JSON.parse(this.savedSetting));
    }

    saveSetting(): void {
        if (this.settingError() || this.savingSetting()) return;

        this.savingSetting.set(true);
        this.loyaltyService.updateSetting(this.setting()).subscribe({
            next: response => {
                this.savingSetting.set(false);
                if (!response.isSuccess || !response.data) {
                    this.toastService.error(response.message || 'Lưu thất bại');
                    return;
                }
                this.setting.set(response.data);
                this.savedSetting = JSON.stringify(response.data);
                this.toastService.success(response.message || 'Đã lưu cài đặt tích điểm');
            },
            error: () => {
                this.savingSetting.set(false);
                this.toastService.error('Lưu thất bại');
            }
        });
    }

    openRewardForm(reward: LoyaltyReward | null): void {
        this.rewardSubmitted.set(false);
        this.rewardFormMode.set(reward ? reward.id : 'new');
        this.rewardForm.set(reward ? {
            name: reward.name,
            rewardType: reward.rewardType,
            pointsCost: reward.pointsCost,
            discountAmount: reward.discountAmount ?? null,
            maxItemPrice: reward.maxItemPrice ?? null,
            buyQuantity: reward.buyQuantity ?? 1,
            getQuantity: reward.getQuantity ?? 1,
            storeFoodIds: [...reward.storeFoodIds],
            isActive: reward.isActive
        } : this.emptyForm());
    }

    closeRewardForm(): void {
        this.rewardFormMode.set('closed');
    }

    patchForm(patch: Partial<RewardForm>): void {
        this.rewardForm.update(f => ({ ...f, ...patch }));
    }

    setFormNumber(key: 'pointsCost' | 'buyQuantity' | 'getQuantity', value: string, maxLength: number): void {
        const digits = value.replace(/[^0-9]/g, '').slice(0, maxLength);
        this.patchForm({ [key]: digits ? Number(digits) : null });
    }

    addFood(option: SearchSelectOption): void {
        this.patchForm({ storeFoodIds: [...this.rewardForm().storeFoodIds, Number(option.value)] });
    }

    removeFood(id: number): void {
        this.patchForm({ storeFoodIds: this.rewardForm().storeFoodIds.filter(x => x !== id) });
    }

    saveReward(): void {
        if (this.savingReward()) return;
        this.rewardSubmitted.set(true);
        if (Object.keys(this.rewardErrors()).length) return;

        const f = this.rewardForm();
        const mode = this.rewardFormMode();
        const request: SaveLoyaltyRewardRequest = {
            name: f.name.trim(),
            rewardType: f.rewardType,
            pointsCost: f.pointsCost!,
            discountAmount: f.discountAmount,
            maxItemPrice: f.maxItemPrice || null,
            buyQuantity: f.buyQuantity,
            getQuantity: f.getQuantity,
            storeFoodIds: f.rewardType === 'DISCOUNT' ? [] : f.storeFoodIds,
            isActive: f.isActive
        };

        this.savingReward.set(true);
        this.loyaltyService.saveReward(typeof mode === 'number' ? mode : null, request).subscribe({
            next: response => {
                this.savingReward.set(false);
                if (!response.isSuccess || !response.data) {
                    this.toastService.error(response.message || 'Lưu quà thất bại');
                    return;
                }
                const saved = response.data;
                this.rewards.update(list => (list.some(x => x.id === saved.id)
                    ? list.map(x => x.id === saved.id ? saved : x)
                    : [...list, saved]).sort((a, b) => a.pointsCost - b.pointsCost));
                this.rewardFormMode.set('closed');
                this.toastService.success(response.message || 'Đã lưu quà đổi điểm');
            },
            error: () => {
                this.savingReward.set(false);
                this.toastService.error('Lưu quà thất bại');
            }
        });
    }

    confirmDelete(): void {
        const target = this.deleteTarget();
        if (!target || this.deleting()) return;

        this.deleting.set(true);
        this.loyaltyService.deleteReward(target.id).subscribe({
            next: response => {
                this.deleting.set(false);
                this.deleteTarget.set(null);
                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Xoá thất bại');
                    return;
                }
                this.rewards.update(list => list.filter(x => x.id !== target.id));
                if (this.rewardFormMode() === target.id) this.rewardFormMode.set('closed');
                this.toastService.success(response.data || 'Đã xoá quà');
            },
            error: () => {
                this.deleting.set(false);
                this.toastService.error('Xoá thất bại');
            }
        });
    }

    private emptyForm(): RewardForm {
        return {
            name: '',
            rewardType: 'FREE_ITEM',
            pointsCost: null,
            discountAmount: null,
            maxItemPrice: null,
            buyQuantity: 1,
            getQuantity: 1,
            storeFoodIds: [],
            isActive: true
        };
    }
}
