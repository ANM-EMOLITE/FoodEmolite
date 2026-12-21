import { Component, computed, inject, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../common/services/auth.service';
import { StaffService } from '../../../common/services/staff.service';
import { ToastService } from '../../../common/services/toast.service';
import { PermissionGroup, SaveStoreStaffRequest, StoreRoleResponse, StoreStaffResponse } from '../../../common/models/staff.model';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { PaginationComponent } from '../../../shared/component/pagination/pagination';
import { CanDirective } from '../../../shared/directive/can.directive';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';
import { PopUpStaffDetailComponent } from './pop-up-staff-detail/pop-up-staff-detail';
import { PopUpStaffFormComponent } from './pop-up-staff-form/pop-up-staff-form';

interface StaffFilter {
  keyword: string;
  roleId: number | '';
}

@Component({
  selector: 'app-page-agent-staffs',
  imports: [
    LucideAngularModule,
    FilterComponent,
    PaginationComponent,
    ConfirmPopupComponent,
    CanDirective,
    TooltipDirective,
    PopUpStaffDetailComponent,
    PopUpStaffFormComponent
  ],
  templateUrl: './agent-staffs.html'
})
export class PageAgentStaffsComponent {
  private readonly staffService = inject(StaffService);
  private readonly toastService = inject(ToastService);
  readonly authService = inject(AuthService);

  readonly staffs = signal<StoreStaffResponse[]>([]);
  readonly roles = signal<StoreRoleResponse[]>([]);
  readonly permissionGroups = signal<PermissionGroup[]>([]);

  readonly loading = signal(false);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly totalPages = signal(1);
  readonly totalRecords = signal(0);
  readonly filter = signal<StaffFilter>({ keyword: '', roleId: '' });
  readonly isFiltered = computed(() => !!this.filter().keyword || this.filter().roleId !== '');

  readonly viewing = signal<StoreStaffResponse | null>(null);
  readonly editing = signal<StoreStaffResponse | null>(null);
  readonly isFormOpen = signal(false);
  readonly deleting = signal<StoreStaffResponse | null>(null);
  readonly isSubmitting = signal(false);

  readonly filterFields = computed<FilterField[]>(() => [
    { key: 'keyword', label: 'Tìm kiếm', type: 'text', placeholder: 'Tên, mã, SĐT, tài khoản' },
    {
      key: 'roleId', label: 'Vai trò', type: 'select', placeholder: 'Tất cả',
      options: [{ label: 'Tất cả', value: '' }, ...this.roles().map(x => ({ label: x.roleName, value: x.id }))]
    }
  ]);

  constructor() {
    this.staffService.getRoles().subscribe(response => this.roles.set(response.data ?? []));
    this.staffService.getPermissions().subscribe(response => this.permissionGroups.set(response.data ?? []));
    this.load();
  }

  load(): void {
    this.loading.set(true);
    const filter = this.filter();

    this.staffService.searchStaffs({
      page: this.page(),
      pageSize: this.pageSize(),
      asc: false,
      searchParams: { keyword: filter.keyword.trim() || null, roleId: filter.roleId || null }
    }).subscribe({
      next: response => {
        this.loading.set(false);
        this.staffs.set(response.items ?? []);
        this.totalPages.set(response.totalPages);
        this.totalRecords.set(response.totalRecords);
      },
      error: () => {
        this.loading.set(false);
        this.toastService.error('Không tải được danh sách nhân viên');
      }
    });
  }

  initial(fullName: string): string {
    return fullName.trim().split(/\s+/).pop()?.charAt(0).toUpperCase() ?? '';
  }

  canEdit(staff: StoreStaffResponse): boolean {
    return staff.canManage && this.authService.can('staff.update');
  }

  canDelete(staff: StoreStaffResponse): boolean {
    return staff.canManage && !staff.isSelf && this.authService.can('staff.delete');
  }

  onFilterChange(value: Partial<StaffFilter>): void {
    this.filter.set({ keyword: value?.keyword ?? '', roleId: value?.roleId || '' });
    this.page.set(1);
    this.load();
  }

  onPageChange(page: number): void {
    this.page.set(page);
    this.load();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
    this.load();
  }

  openForm(staff: StoreStaffResponse | null): void {
    this.viewing.set(null);
    this.editing.set(staff);
    this.isFormOpen.set(true);
  }

  save(request: SaveStoreStaffRequest): void {
    const staff = this.editing();
    this.isSubmitting.set(true);

    (staff ? this.staffService.updateStaff(staff.id, request) : this.staffService.createStaff(request)).subscribe({
      next: response => {
        this.isSubmitting.set(false);

        if (!response.isSuccess) {
          this.toastService.error(response.message || 'Lưu nhân viên thất bại');
          return;
        }

        this.toastService.success(staff ? 'Đã cập nhật nhân viên' : 'Đã thêm nhân viên');
        this.isFormOpen.set(false);
        this.load();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.toastService.error('Lưu nhân viên thất bại');
      }
    });
  }

  confirmDelete(): void {
    const staff = this.deleting();
    if (!staff) return;

    this.isSubmitting.set(true);

    this.staffService.deleteStaff(staff.id).subscribe({
      next: response => {
        this.isSubmitting.set(false);

        if (!response.isSuccess) {
          this.toastService.error(response.message || 'Xoá nhân viên thất bại');
          return;
        }

        this.toastService.success('Đã xoá nhân viên');
        this.deleting.set(null);
        if (this.staffs().length === 1 && this.page() > 1) this.page.update(page => page - 1);
        this.load();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.toastService.error('Xoá nhân viên thất bại');
      }
    });
  }
}
