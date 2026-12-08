import { LucideAngularModule } from 'lucide-angular';
import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../common/services/auth.service';
import { GuestService } from '../../../common/services/guest.service';
import { ProfileService } from '../../../common/services/profile.service';
import { ToastService } from '../../../common/services/toast.service';
import { DeliveryInfoService } from '../../../common/services/delivery-info.service';
import { DeliveryAddressValue } from '../../../common/models/address.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { DEFAULT_AVATAR } from '../../../common/constants/mascot';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';
import { getFullDeliveryAddress } from '../../../common/utils/delivery-address';
import {
    DeliveryAddressFormComponent,
    validateDeliveryAddress
} from '../../../shared/component/delivery-address-form/delivery-address-form';
import { DropdownComponent, DropdownOption } from '../../../shared/component/dropdown/dropdown';
import { DatePickerComponent } from '../../../shared/component/date-picker/date-picker';

interface ProfileForm {
    fullName: string;
    gender: string;
    dateOfBirth: string;
    avatarFile: File | null;
}

/**
 * Trang "Thông tin nhận hàng" (mở khi bấm avatar trên topbar user): tên khách vãng lai, SĐT, địa chỉ, ghim bản đồ.
 * User đã đăng nhập thì gộp luôn hồ sơ cá nhân (ảnh, họ tên, giới tính, ngày sinh) — SĐT/địa chỉ dùng chung.
 */
import { ImageCropperComponent } from '../../../shared/component/image-cropper/image-cropper';

@Component({
    selector: 'app-page-user-delivery-info',
    imports: [DeliveryAddressFormComponent, DropdownComponent, DatePickerComponent, ImageCropperComponent, LucideAngularModule],
    templateUrl: './user-delivery-info.html'
})
export class PageUserDeliveryInfoComponent implements HasUnsavedChanges {
    private readonly router = inject(Router);
    private readonly authService = inject(AuthService);
    private readonly guestService = inject(GuestService);
    private readonly profileService = inject(ProfileService);
    private readonly toastService = inject(ToastService);
    private readonly deliveryInfoService = inject(DeliveryInfoService);

    readonly isLoggedIn = computed(() => this.authService.isLoggedIn());

    /** Bản nháp — chỉ lưu vào DeliveryInfoService khi bấm "Lưu". */
    readonly draft = signal<DeliveryAddressValue>({ ...this.deliveryInfoService.info() });

    readonly guestName = computed(() => this.guestService.customerName());
    readonly isEditingName = signal(false);
    readonly nameEdit = signal('');
    readonly nameError = signal('');
    readonly submitted = signal(false);
    readonly phoneError = computed(() => this.submitted() ? validateDeliveryAddress(this.draft()) : null);
    readonly fullNameError = computed(() =>
        this.submitted() && this.isLoggedIn() && !this.profile().fullName.trim() ? 'Vui lòng nhập họ tên' : null);
    readonly savingName = signal(false);

    readonly defaultAvatar = DEFAULT_AVATAR;
    readonly genderOptions: DropdownOption[] = [
        { label: 'Nam', value: 'Nam' },
        { label: 'Nữ', value: 'Nữ' }
    ];
    readonly profile = signal<ProfileForm>({ fullName: '', gender: '', dateOfBirth: '', avatarFile: null });
    readonly avatarPreview = signal('');
    cropFile = signal<File | null>(null);
    readonly hasProfile = signal(false);
    readonly saving = signal(false);

    private saved = false;
    private snapshot = this.serializeState();

    hasUnsavedChanges(): boolean {
        return !this.saved && (
            this.serializeState() !== this.snapshot ||
            (this.isEditingName() && this.nameEdit().trim() !== this.guestName()));
    }

    private serializeState(): string {
        return JSON.stringify([this.draft(), { ...this.profile(), avatarFile: !!this.profile().avatarFile }]);
    }

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());

        if (!this.isLoggedIn()) return;

        this.profileService.getMyProfile().subscribe({
            next: res => {
                const profile = res.data?.profile;

                if (!profile) return;

                this.hasProfile.set(true);
                this.profile.set({
                    fullName: profile.fullName || '',
                    gender: profile.gender || '',
                    dateOfBirth: profile.dateOfBirth || '',
                    avatarFile: null
                });
                this.avatarPreview.set(profile.avatarUrl || '');

                // Chưa có SĐT nhận hàng thì điền sẵn từ hồ sơ
                const phone = profile.phoneNumber?.trim();

                if (phone && !this.draft().phone) {
                    this.draft.update(v => ({ ...v, phone }));
                }

                this.snapshot = this.serializeState();
            }
        });
    }

    patchProfile(patch: Partial<ProfileForm>): void {
        this.profile.update(p => ({ ...p, ...patch }));
    }

    onAvatarChange(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        input.value = '';

        if (file) this.cropFile.set(file);
    }

    onAvatarCropped(file: File): void {
        this.cropFile.set(null);
        this.patchProfile({ avatarFile: file });
        this.avatarPreview.set(URL.createObjectURL(file));
    }

    startEditName(): void {
        this.nameEdit.set(this.guestName());
        this.isEditingName.set(true);
    }

    cancelEditName(): void {
        this.isEditingName.set(false);
    }

    saveName(): void {
        const deviceId = this.guestService.getGuestToken();
        const name = this.nameEdit().trim();

        if (!name) {
            this.nameError.set('Vui lòng nhập tên khách hàng');
            return;
        }

        if (!deviceId || this.savingName()) return;

        this.savingName.set(true);

        this.profileService.updateGuestProfile(deviceId, name).subscribe({
            next: () => {
                this.guestService.customerName.set(name);
                this.isEditingName.set(false);
                this.savingName.set(false);
            },
            error: () => {
                this.savingName.set(false);
                this.toastService.error('Không lưu được tên khách hàng');
            }
        });
    }

    save(): void {
        this.submitted.set(true);
        if (this.phoneError() || this.fullNameError()) return;

        if (!this.isLoggedIn()) {
            this.deliveryInfoService.save(this.draft());
            this.toastService.success('Đã lưu thông tin nhận hàng');
            this.saved = true;
            this.back();
            return;
        }

        const profile = this.profile();

        if (this.saving()) return;

        const draft = this.draft();
        const request = {
            fullName: profile.fullName.trim(),
            gender: profile.gender || null,
            dateOfBirth: profile.dateOfBirth || null,
            avatarUrl: profile.avatarFile,
            phoneNumber: draft.phone.replace(/[\s.-]/g, '') || null,
            address: getFullDeliveryAddress({
                deliveryStreet: draft.street,
                deliveryWardName: draft.wardName,
                deliveryProvinceName: draft.provinceName
            }) || null
        };

        this.saving.set(true);

        const request$ = this.hasProfile()
            ? this.profileService.updateAccountProfile(request)
            : this.profileService.createAccountProfile(request);

        request$.subscribe({
            next: () => {
                this.saving.set(false);
                this.deliveryInfoService.save(draft);
                this.profileService.profileChanged.next();
                this.toastService.success('Đã lưu thông tin');
                this.saved = true;
                this.back();
            },
            error: () => {
                this.saving.set(false);
                this.toastService.error('Không lưu được hồ sơ');
            }
        });
    }

    back(): void {
        this.router.navigate(['/', URL_ENDPOINT.USER, URL_ENDPOINT.USER_STORES]);
    }
}
