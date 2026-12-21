import { Component, computed, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { PermissionGroup, SaveStoreStaffRequest, StoreRoleResponse, StoreStaffResponse } from '../../../../common/models/staff.model';
import { isStrongPassword, STRONG_PASSWORD_MESSAGE } from '../../../../common/utils/password-rules';
import { DropdownComponent, DropdownOption } from '../../../../shared/component/dropdown/dropdown';
import { PasswordChecklistComponent } from '../../../../shared/component/password-checklist/password-checklist';

interface StaffForm {
  fullName: string;
  phoneNumber: string;
  email: string;
  username: string;
  password: string;
  roleId: number | null;
}

@Component({
  selector: 'app-pop-up-staff-form',
  imports: [FormsModule, LucideAngularModule, DropdownComponent, PasswordChecklistComponent],
  templateUrl: './pop-up-staff-form.html'
})
export class PopUpStaffFormComponent implements OnInit {
  readonly staff = input<StoreStaffResponse | null>(null);
  readonly roles = input<StoreRoleResponse[]>([]);
  readonly permissionGroups = input<PermissionGroup[]>([]);
  readonly isSubmitting = input(false);

  readonly closed = output<void>();
  readonly submitted = output<SaveStoreStaffRequest>();

  readonly inputClass = 'h-10.5 w-full rounded-lg border border-[#322a4a] bg-[#1a1628] px-3 text-sm text-white placeholder:text-gray-500 outline-none transition hover:border-violet-500/60 focus:border-violet-500 disabled:cursor-not-allowed disabled:opacity-60';

  readonly form = signal<StaffForm>({ fullName: '', phoneNumber: '', email: '', username: '', password: '', roleId: null });
  readonly showPassword = signal(false);
  readonly submittedOnce = signal(false);
  readonly isEdit = computed(() => !!this.staff());

  readonly roleOptions = computed<DropdownOption[]>(() => this.roles()
    .filter(role => role.canManage || role.id === this.staff()?.roleId)
    .map(role => ({ label: role.roleName, value: role.id })));

  readonly roleSummary = computed(() => {
    const role = this.roles().find(x => x.id === this.form().roleId);
    if (!role) return 'Chọn vai trò để xem các chức năng được dùng';

    const features = this.permissionGroups()
      .flatMap(group => group.features)
      .filter(feature => feature.permissions.some(x => role.permissions.includes(x.code)))
      .map(feature => feature.name);

    return features.length ? `Được dùng: ${features.join(', ')}` : 'Vai trò này chưa có quyền nào';
  });

  readonly errors = computed<Partial<Record<keyof StaffForm, string>>>(() => {
    const form = this.form();
    const errors: Partial<Record<keyof StaffForm, string>> = {};
    const email = form.email.trim();
    const phone = form.phoneNumber.trim();

    if (!form.fullName.trim()) errors.fullName = 'Vui lòng nhập họ tên';
    if (phone && !/^(0|\+84)\d{9,10}$/.test(phone)) errors.phoneNumber = 'Số điện thoại không đúng định dạng';
    if (!email) errors.email = 'Vui lòng nhập email';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Email không đúng định dạng';

    if (!this.isEdit()) {
      const username = form.username.trim();
      if (!username) errors.username = 'Vui lòng nhập tên đăng nhập';
      else if (!/^[a-zA-Z0-9._]{3,50}$/.test(username)) errors.username = 'Từ 3 đến 50 ký tự: chữ không dấu, số, dấu chấm hoặc gạch dưới';
      if (!form.password) errors.password = 'Vui lòng nhập mật khẩu';
    }

    if (form.password && !isStrongPassword(form.password)) errors.password = STRONG_PASSWORD_MESSAGE;
    if (!form.roleId) errors.roleId = 'Vui lòng chọn vai trò';

    return errors;
  });

  ngOnInit(): void {
    const staff = this.staff();
    if (!staff) return;

    this.form.set({
      fullName: staff.fullName,
      phoneNumber: staff.phoneNumber ?? '',
      email: staff.email,
      username: staff.username,
      password: '',
      roleId: staff.roleId
    });
  }

  patch(value: Partial<StaffForm>): void {
    this.form.update(form => ({ ...form, ...value }));
  }

  error(key: keyof StaffForm): string | undefined {
    return this.submittedOnce() ? this.errors()[key] : undefined;
  }

  submit(): void {
    this.submittedOnce.set(true);
    if (this.isSubmitting() || Object.keys(this.errors()).length) return;

    const form = this.form();

    this.submitted.emit({
      fullName: form.fullName.trim(),
      phoneNumber: form.phoneNumber.trim() || null,
      email: form.email.trim(),
      username: form.username.trim(),
      password: form.password || null,
      roleId: form.roleId!
    });
  }
}
