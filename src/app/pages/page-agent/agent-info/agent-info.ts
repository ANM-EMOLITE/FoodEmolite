import { ActivatedRoute } from '@angular/router';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { DEFAULT_AVATAR } from '../../../common/constants/mascot';
import { LucideAngularModule } from 'lucide-angular';
import { ProfileService } from '../../../common/services/profile.service';
import {
  BankAccountResponse,
  CreateAccountProfileRequest,
  CreateBankAccountRequest,
  MyProfileResponse,
  UpdateAccountProfileRequest,
  UpdateBankAccountRequest
} from '../../../common/models/profile.model';
import { VietQrService } from '../../../common/services/vietqr.service';
import { SEPAY_BANK_NAMES, SEPAY_BANKS } from '../../../common/constants/sepay-banks';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';
import { DropdownComponent, DropdownOption } from '../../../shared/component/dropdown/dropdown';
import { DatePickerComponent } from "../../../shared/component/date-picker/date-picker";

type ProfileTab = 'personal' | 'bank';
import { ImageCropperComponent } from '../../../shared/component/image-cropper/image-cropper';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { CheckboxComponent } from '../../../shared/component/checkbox/checkbox';

const toDateValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

@Component({
  selector: 'app-agent-info',
  imports: [
    CheckboxComponent,
    ConfirmPopupComponent,
    FormsModule,
    NgClass,
    DropdownComponent,
    DatePickerComponent,
    ImageCropperComponent,
    LucideAngularModule
  ],
  templateUrl: './agent-info.html'
})
export class PageAgentInfoComponent implements OnInit, HasUnsavedChanges {
  private readonly profileService = inject(ProfileService);
  private readonly route = inject(ActivatedRoute);
  private readonly vietQrService = inject(VietQrService);

  bankOptions = signal<DropdownOption[]>([]);
  activeTab = signal<ProfileTab>(this.route.snapshot.data['section'] === 'bank' ? 'bank' : 'personal');
  profile = signal<MyProfileResponse | null>(null);

  loading = signal(false);
  isSubmitting = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  avatarPreview = signal<string | null>(null);
  cropFile = signal<File | null>(null);
  personalOriginal = signal('');
  bankOriginal = signal('');
  personalAvatarChanged = signal(false);

  personalForm = signal<CreateAccountProfileRequest>({
    fullName: '',
    phoneNumber: '',
    gender: '',
    dateOfBirth: '',
    address: '',
    avatarUrl: null
  });

  bankForm = signal<CreateBankAccountRequest>({
    bankName: '',
    bankCode: '',
    accountNumber: '',
    accountHolderName: '',
    isDefault: true
  });

  bankQrUrl = signal('');
  bankFormMode = signal<'closed' | 'new' | number>('closed');
  deleteBankTarget = signal<BankAccountResponse | null>(null);
  bankAccounts = computed(() => this.profile()?.bankAccounts ?? []);
  editingDefaultBank = computed(() => {
    const mode = this.bankFormMode();
    return typeof mode === 'number' && !!this.bankAccounts().find(x => x.id === mode)?.isDefault;
  });

  readonly defaultAvatar = DEFAULT_AVATAR;

  readonly genderOptions: DropdownOption[] = [
    { label: 'Nam', value: 'Nam' },
    { label: 'Nữ', value: 'Nữ' },
    { label: 'Khác', value: 'Khác' }
  ];
  readonly today = toDateValue(new Date());
  readonly minBirthDate = '1900-01-01';
  personalSubmitted = signal(false);

  personalErrors = computed(() => {
    const form = this.personalForm();
    const errors: Partial<Record<'fullName' | 'phoneNumber' | 'dateOfBirth' | 'address', string>> = {};
    const phone = (form.phoneNumber ?? '').replace(/[\s.\-]/g, '');

    if (!form.fullName?.trim()) errors.fullName = 'Vui lòng nhập họ tên';
    else if (form.fullName.trim().length > 100) errors.fullName = 'Họ tên tối đa 100 ký tự';
    if (phone && !/^(0|\+84)\d{9,10}$/.test(phone)) errors.phoneNumber = 'Số điện thoại không hợp lệ (VD: 0901234567)';
    if (form.dateOfBirth && (form.dateOfBirth.slice(0, 10) > this.today || form.dateOfBirth.slice(0, 10) < this.minBirthDate)) errors.dateOfBirth = 'Ngày sinh không hợp lệ';
    if ((form.address ?? '').trim().length > 255) errors.address = 'Địa chỉ tối đa 255 ký tự';

    return errors;
  });

  isPersonalChanged = computed(() =>
    this.personalOriginal() !== this.serializePersonalForm() ||
    this.personalAvatarChanged()
  );

  sePayBankWarning = computed(() => {
    const code = this.bankForm().bankCode;
    if (!code) return null;
    const bank = SEPAY_BANKS[code];
    if (!bank) return { unsupported: true, text: `SePay chưa hỗ trợ ngân hàng này. Nếu vẫn chọn, đơn chuyển khoản sẽ không được tự xác nhận và bạn phải xác nhận tay. Ngân hàng SePay hỗ trợ: ${SEPAY_BANK_NAMES}.` };
    return bank.note ? { unsupported: false, text: bank.note } : null;
  });

  isBankChanged = computed(() =>
    this.bankOriginal() !== JSON.stringify(this.bankForm())
  );

  constructor() {
    trackUnsavedChanges(() => this.hasUnsavedChanges());
  }

  hasUnsavedChanges(): boolean {
    return (!!this.personalOriginal() && (this.personalOriginal() !== this.serializePersonalForm() || this.personalAvatarChanged())) ||
      (this.bankFormMode() !== 'closed' && this.bankOriginal() !== JSON.stringify(this.bankForm()));
  }

  ngOnInit(): void {
    this.loadProfile();
    this.loadBanks();
  }

  loadBanks(): void {
    this.vietQrService.getBanks().subscribe({
      next: response => {
        this.bankOptions.set(
          response.data.map(bank => ({
            label: `${bank.shortName} - ${bank.name}`,
            value: bank.code
          }))
        );
      }
    });
  }

  patchPersonal(patch: Partial<CreateAccountProfileRequest>): void {
    this.personalForm.update(value => ({ ...value, ...patch }));
  }

  showError(key: 'fullName' | 'phoneNumber' | 'dateOfBirth' | 'address'): string | null {
    const message = this.personalErrors()[key] ?? null;
    const value = this.personalForm()[key];
    return message && (this.personalSubmitted() || !!value) ? message : null;
  }

  bankErrors = computed(() => {
    const form = this.bankForm();
    const errors: Partial<Record<'accountNumber' | 'accountHolderName', string>> = {};

    if (form.accountNumber && !/^\d{6,19}$/.test(form.accountNumber)) errors.accountNumber = 'Số tài khoản gồm 6–19 chữ số';
    if (form.accountHolderName && !/^[A-Z ]{2,100}$/.test(form.accountHolderName.trim())) errors.accountHolderName = 'Tên chủ tài khoản chỉ gồm chữ in hoa không dấu';

    return errors;
  });

  hasBankErrors = computed(() =>
    !this.bankForm().bankCode || !this.bankForm().accountNumber || !this.bankForm().accountHolderName?.trim() || Object.keys(this.bankErrors()).length > 0
  );

  bankError(key: 'accountNumber' | 'accountHolderName'): string | null {
    return this.bankErrors()[key] ?? null;
  }

  patchBank(patch: Partial<Pick<CreateBankAccountRequest, 'accountNumber' | 'accountHolderName'>>, input: HTMLInputElement): void {
    if (patch.accountNumber !== undefined) patch.accountNumber = patch.accountNumber.replace(/\D/g, '');
    if (patch.accountHolderName !== undefined) {
      patch.accountHolderName = patch.accountHolderName
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[đĐ]/g, 'D')
        .toUpperCase()
        .replace(/[^A-Z ]/g, '')
        .replace(/ {2,}/g, ' ');
    }

    const value = patch.accountNumber ?? patch.accountHolderName ?? '';
    if (input.value !== value) input.value = value;

    this.bankForm.update(form => ({ ...form, ...patch }));
    this.updateQr();
  }

  setBankDefault(isDefault: boolean): void {
    this.bankForm.update(value => ({ ...value, isDefault }));
  }

  onBankChanged(option: DropdownOption | null): void {
    if (!option) return;

    const bankCode = String(option.value);
    const bankName = option.label.split(' - ')[0];

    this.bankForm.update(value => ({
      ...value,
      bankCode,
      bankName
    }));

    this.updateQr();
  }

  setTab(tab: ProfileTab): void {
    this.activeTab.set(tab);
    this.clearMessage();
  }

  loadProfile(): void {
    this.loading.set(true);

    this.profileService.getMyProfile().subscribe({
      next: response => {
        this.loading.set(false);

        if (!response.isSuccess || !response.data) {
          this.errorMessage.set(response.message);
          return;
        }

        this.profile.set(response.data);
        this.patchPersonalForm(response.data);
        this.openBankForm(null);
        if (response.data.bankAccounts?.length) this.bankFormMode.set('closed');
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('Không lấy được thông tin đại lý');
      }
    });
  }

  onAvatarChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (file) this.cropFile.set(file);
  }

  onAvatarCropped(file: File): void {
    this.cropFile.set(null);
    this.personalForm.update(value => ({
      ...value,
      avatarUrl: file
    }));

    this.personalAvatarChanged.set(true);
    this.avatarPreview.set(URL.createObjectURL(file));
  }

  savePersonalInfo(): void {
    if (!this.isPersonalChanged() || this.isSubmitting()) return;

    this.personalSubmitted.set(true);
    if (Object.keys(this.personalErrors()).length) return;

    const request = this.personalForm();
    const hasProfile = !!this.profile()?.profile;

    this.isSubmitting.set(true);
    this.clearMessage();

    const action = hasProfile
      ? this.profileService.updateAccountProfile(request as UpdateAccountProfileRequest)
      : this.profileService.createAccountProfile(request);

    action.subscribe({
      next: response => {
        this.isSubmitting.set(false);

        if (!response.isSuccess) {
          this.errorMessage.set(response.message);
          return;
        }

        this.successMessage.set('Lưu thông tin cá nhân thành công');
        this.loadProfile();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.errorMessage.set('Lưu thông tin cá nhân thất bại');
      }
    });
  }

  saveBankAccount(): void {
    if (!this.isBankChanged() || this.isSubmitting() || this.hasBankErrors()) return;

    const request = { ...this.bankForm(), accountHolderName: this.bankForm().accountHolderName.trim() };
    const mode = this.bankFormMode();

    this.isSubmitting.set(true);
    this.clearMessage();

    const action = typeof mode === 'number'
      ? this.profileService.updateBankAccount({ ...request, id: mode } as UpdateBankAccountRequest)
      : this.profileService.createBankAccount(request);

    action.subscribe({
      next: response => {
        this.isSubmitting.set(false);

        if (!response.isSuccess) {
          this.errorMessage.set(response.message);
          return;
        }

        this.successMessage.set('Lưu tài khoản ngân hàng thành công');
        this.loadProfile();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.errorMessage.set('Lưu tài khoản ngân hàng thất bại');
      }
    });
  }

  openBankForm(bank: BankAccountResponse | null): void {
    this.clearMessage();
    this.bankForm.set({
      bankName: bank?.bankName ?? '',
      bankCode: bank?.bankCode ?? '',
      accountNumber: bank?.accountNumber ?? '',
      accountHolderName: bank?.accountHolderName ?? '',
      isDefault: bank ? bank.isDefault : this.bankAccounts().length === 0
    });
    this.bankOriginal.set(JSON.stringify(this.bankForm()));
    this.bankFormMode.set(bank ? bank.id : 'new');
    this.updateQr();
  }

  closeBankForm(): void {
    this.bankFormMode.set('closed');
    this.bankOriginal.set(JSON.stringify(this.bankForm()));
  }

  setDefaultBank(bank: BankAccountResponse): void {
    if (bank.isDefault || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.clearMessage();
    this.profileService.updateBankAccount({
      id: bank.id,
      bankName: bank.bankName,
      bankCode: bank.bankCode,
      accountNumber: bank.accountNumber,
      accountHolderName: bank.accountHolderName,
      isDefault: true
    }).subscribe({
      next: response => {
        this.isSubmitting.set(false);
        if (!response.isSuccess) {
          this.errorMessage.set(response.message);
          return;
        }
        this.successMessage.set('Đã đổi tài khoản nhận tiền');
        this.loadProfile();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.errorMessage.set('Đổi tài khoản nhận tiền thất bại');
      }
    });
  }

  confirmDeleteBank(): void {
    const bank = this.deleteBankTarget();
    if (!bank || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.clearMessage();
    this.profileService.deleteBankAccount(bank.id).subscribe({
      next: response => {
        this.isSubmitting.set(false);
        this.deleteBankTarget.set(null);
        if (!response.isSuccess) {
          this.errorMessage.set(response.message);
          return;
        }
        this.successMessage.set('Đã xoá tài khoản ngân hàng');
        this.loadProfile();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.deleteBankTarget.set(null);
        this.errorMessage.set('Xoá tài khoản ngân hàng thất bại');
      }
    });
  }

  updateQr(): void {
    this.bankQrUrl.set(
      this.bankErrors().accountNumber ? '' : this.profileService.generateVietQrUrl(this.bankForm())
    );
  }

  private patchPersonalForm(data: MyProfileResponse): void {
    const profile = data.profile;

    if (!profile) {
      this.personalOriginal.set(this.serializePersonalForm());
      return;
    }

    this.personalForm.set({
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber ?? '',
      gender: profile.gender ?? '',
      dateOfBirth: profile.dateOfBirth ?? '',
      address: profile.address ?? '',
      avatarUrl: null
    });

    this.avatarPreview.set(profile.avatarUrl ?? null);
    this.personalAvatarChanged.set(false);
    this.personalOriginal.set(this.serializePersonalForm());
  }

  private serializePersonalForm(): string {
    const value = this.personalForm();

    return JSON.stringify({
      fullName: value.fullName,
      phoneNumber: value.phoneNumber ?? '',
      gender: value.gender ?? '',
      dateOfBirth: value.dateOfBirth ?? '',
      address: value.address ?? '',
      avatarUrl: null
    });
  }

  private clearMessage(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
  }
}