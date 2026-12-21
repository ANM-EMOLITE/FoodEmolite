import { Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { StoreStaffResponse } from '../../../../common/models/staff.model';

@Component({
  selector: 'app-pop-up-staff-detail',
  imports: [LucideAngularModule],
  templateUrl: './pop-up-staff-detail.html',
  host: { '(document:keydown.escape)': 'closed.emit()' }
})
export class PopUpStaffDetailComponent {
  readonly staff = input.required<StoreStaffResponse>();
  readonly canEdit = input(false);

  readonly closed = output<void>();
  readonly edit = output<void>();

  readonly rows = computed(() => [
    { label: 'Họ và tên', value: this.staff().fullName },
    { label: 'Số điện thoại', value: this.staff().phoneNumber },
    { label: 'Email', value: this.staff().email },
    { label: 'Tên đăng nhập', value: this.staff().username },
    { label: 'Vai trò', value: this.staff().roleName }
  ]);
}
