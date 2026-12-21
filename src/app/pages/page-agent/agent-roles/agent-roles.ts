import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../common/services/auth.service';
import { StaffService } from '../../../common/services/staff.service';
import { ToastService } from '../../../common/services/toast.service';
import { StoreRoleResponse } from '../../../common/models/staff.model';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { CanDirective } from '../../../shared/directive/can.directive';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';

@Component({
  selector: 'app-page-agent-roles',
  imports: [RouterLink, LucideAngularModule, ConfirmPopupComponent, CanDirective, TooltipDirective],
  templateUrl: './agent-roles.html'
})
export class PageAgentRolesComponent {
  private readonly staffService = inject(StaffService);
  private readonly toastService = inject(ToastService);
  readonly authService = inject(AuthService);

  readonly roles = signal<StoreRoleResponse[]>([]);
  readonly loading = signal(false);
  readonly deleting = signal<StoreRoleResponse | null>(null);
  readonly isSubmitting = signal(false);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);

    this.staffService.getRoles().subscribe({
      next: response => {
        this.loading.set(false);
        this.roles.set(response.data ?? []);
      },
      error: () => {
        this.loading.set(false);
        this.toastService.error('Không tải được danh sách vai trò');
      }
    });
  }

  canEdit(role: StoreRoleResponse): boolean {
    return role.canManage && this.authService.can('role.update');
  }

  canDelete(role: StoreRoleResponse): boolean {
    return role.canManage && !role.isFixed && this.authService.can('role.delete');
  }

  requestDelete(role: StoreRoleResponse): void {
    if (role.staffCount > 0) {
      this.toastService.error(`Còn ${role.staffCount} nhân viên giữ vai trò ${role.roleName}. Hãy đổi vai trò cho các nhân viên này trước.`);
      return;
    }

    this.deleting.set(role);
  }

  confirmDelete(): void {
    const role = this.deleting();
    if (!role) return;

    this.isSubmitting.set(true);

    this.staffService.deleteRole(role.id).subscribe({
      next: response => {
        this.isSubmitting.set(false);
        this.deleting.set(null);

        if (!response.isSuccess) {
          this.toastService.error(response.message || 'Xoá vai trò thất bại');
        } else {
          this.toastService.success('Đã xoá vai trò');
        }

        this.load();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.toastService.error('Xoá vai trò thất bại');
      }
    });
  }
}
