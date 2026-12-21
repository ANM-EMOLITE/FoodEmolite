import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { forkJoin } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../../common/services/auth.service';
import { StaffService } from '../../../../common/services/staff.service';
import { ToastService } from '../../../../common/services/toast.service';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../../common/guard/unsaved-changes.guard';
import { PermissionGroup, PermissionItem, StoreRoleResponse } from '../../../../common/models/staff.model';
import { URL_ENDPOINT } from '../../../../common/constants/url-endpoint';
import { normalizeVnText } from '../../../../common/utils/vn-text';
import { DropdownComponent, DropdownOption } from '../../../../shared/component/dropdown/dropdown';
import { TooltipDirective } from '../../../../shared/directive/tooltip.directive';

type CheckState = 'true' | 'false' | 'mixed';

@Component({
  selector: 'app-page-agent-role-form',
  imports: [FormsModule, NgTemplateOutlet, RouterLink, LucideAngularModule, DropdownComponent, TooltipDirective],
  templateUrl: './agent-role-form.html',
  styleUrl: './agent-role-form.css'
})
export class PageAgentRoleFormComponent implements HasUnsavedChanges {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly staffService = inject(StaffService);
  private readonly toastService = inject(ToastService);

  readonly rolesUrl = `/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_ROLES}`;
  readonly roleId = Number(this.route.snapshot.paramMap.get('id')) || null;
  readonly inputClass = 'h-10.5 w-full rounded-lg border border-[#322a4a] bg-[#1a1628] px-3 text-sm text-white placeholder:text-gray-500 outline-none transition hover:border-violet-500/60 focus:border-violet-500 disabled:cursor-not-allowed disabled:opacity-60';

  readonly loading = signal(true);
  readonly isSubmitting = signal(false);
  readonly submittedOnce = signal(false);

  readonly groups = signal<PermissionGroup[]>([]);
  readonly roles = signal<StoreRoleResponse[]>([]);
  readonly role = computed(() => this.roles().find(x => x.id === this.roleId) ?? null);
  readonly isReadonly = computed(() => !!this.roleId && !(this.role()?.canManage && this.authService.can('role.update')));
  readonly subtitle = signal('');

  readonly name = signal('');
  readonly description = signal('');
  readonly selected = signal<ReadonlySet<string>>(new Set());

  readonly keyword = signal('');
  readonly onlySelected = signal(false);
  readonly openGroups = signal<ReadonlySet<string>>(new Set());
  readonly copyFrom = signal<number | null>(null);

  private readonly permissions = computed(() => this.groups().flatMap(g => g.features.flatMap(f => f.permissions)));
  private readonly requires = computed(() => new Map(this.permissions().map(x => [x.code, x.requires])));
  private readonly initialState = signal('');
  private saved = false;

  readonly total = computed(() => this.permissions().length);
  /** Nhân viên chỉ cấp được những quyền chính mình đang có; chủ cửa hàng cấp được tất cả. */
  private readonly grantable = computed(() => this.permissions().map(x => x.code).filter(code => this.authService.can(code)));
  readonly grantableCount = computed(() => this.grantable().length);

  readonly isDirty = computed(() => !this.loading() && this.serialize() !== this.initialState());

  readonly nameError = computed(() => {
    const name = this.name().trim();
    if (!name) return 'Vui lòng nhập tên vai trò';

    return this.roles().some(x => x.id !== this.roleId && x.roleName.toLowerCase() === name.toLowerCase()) ? 'Tên vai trò đã tồn tại' : '';
  });

  readonly copyOptions = computed<DropdownOption[]>(() => this.roles()
    .filter(x => x.id !== this.roleId)
    .map(x => ({ label: x.roleName, value: x.id })));

  /** Cây quyền sau khi tìm kiếm / lọc: nhóm → chức năng → quyền. Chức năng chỉ có một quyền thì hiện luôn quyền đó. */
  readonly tree = computed(() => {
    const keyword = normalizeVnText(this.keyword());
    const isFiltering = !!keyword || this.onlySelected();

    return this.groups()
      .map(group => ({
        name: group.name,
        codes: group.features.flatMap(f => f.permissions.map(x => x.code)),
        isOpen: isFiltering || this.openGroups().has(group.name),
        features: group.features
          .map(feature => ({
            name: feature.name,
            codes: feature.permissions.map(x => x.code),
            isSingle: feature.permissions.length === 1,
            permissions: feature.permissions.filter(x => this.matches([group.name, feature.name, x.name], x, keyword))
          }))
          .filter(feature => feature.permissions.length > 0)
      }))
      .filter(group => group.features.length > 0);
  });

  constructor() {
    trackUnsavedChanges(() => this.hasUnsavedChanges());

    forkJoin([this.staffService.getPermissions(), this.staffService.getRoles()]).subscribe({
      next: ([permissions, roles]) => {
        this.groups.set(permissions.data ?? []);
        this.roles.set(roles.data ?? []);
        this.fill();
      },
      error: () => {
        this.toastService.error('Không tải được danh sách quyền');
        this.leave();
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return !this.saved && !this.isReadonly() && this.isDirty();
  }

  private fill(): void {
    const role = this.role();

    if (this.roleId && !role) {
      this.toastService.error('Không tìm thấy vai trò');
      this.leave();
      return;
    }

    if (role) {
      this.name.set(role.roleName);
      this.description.set(role.description ?? '');
      this.selected.set(new Set(role.permissions));
      this.subtitle.set(`${role.staffCount} nhân viên đang giữ vai trò này`);
    } else {
      const source = this.roles().find(x => x.id === Number(this.route.snapshot.queryParamMap.get('from')));
      this.selected.set(this.onlyGrantable(source?.permissions ?? []));
      this.subtitle.set(source ? `Đã sao chép sẵn quyền từ ${source.roleName}` : 'Tạo vai trò mới và chọn các quyền được cấp');
    }

    this.initialState.set(this.serialize());
    this.loading.set(false);
  }

  private serialize(): string {
    return JSON.stringify([this.name().trim(), this.description().trim(), [...this.selected()].sort()]);
  }

  private matches(texts: string[], permission: PermissionItem, keyword: string): boolean {
    return (!this.onlySelected() || this.selected().has(permission.code))
      && (!keyword || texts.some(text => normalizeVnText(text).includes(keyword)));
  }

  state(codes: string[]): CheckState {
    const count = this.countSelected(codes);
    return count === 0 ? 'false' : count === codes.length ? 'true' : 'mixed';
  }

  countSelected(codes: string[]): number {
    return codes.filter(code => this.selected().has(code)).length;
  }

  isLocked(codes: string[]): boolean {
    return this.isReadonly() || !codes.some(code => this.authService.can(code));
  }

  toggleGroup(name: string): void {
    this.openGroups.update(open => {
      const next = new Set(open);
      if (!next.delete(name)) next.add(name);
      return next;
    });
  }

  /** Tick thì tự tick các quyền phải có trước; bỏ tick thì bỏ luôn các quyền đang cần nó. */
  toggle(codes: string[]): void {
    const allowed = codes.filter(code => this.authService.can(code));
    const next = new Set(this.selected());

    const add = (code: string): void => {
      next.add(code);
      this.requires().get(code)?.filter(x => !next.has(x)).forEach(add);
    };
    const remove = (code: string): void => {
      next.delete(code);
      [...next].filter(x => this.requires().get(x)?.includes(code)).forEach(remove);
    };

    allowed.forEach(allowed.every(code => next.has(code)) ? remove : add);
    this.selected.set(next);
  }

  selectAll(): void {
    this.selected.set(new Set(this.grantable()));
  }

  clearAll(): void {
    this.selected.set(new Set());
  }

  copyPermissions(): void {
    const role = this.roles().find(x => x.id === this.copyFrom());
    if (!role) return;

    this.selected.set(this.onlyGrantable(role.permissions));
    this.toastService.success(`Đã sao chép quyền từ ${role.roleName}`);
  }

  private onlyGrantable(codes: string[]): Set<string> {
    return new Set(codes.filter(code => this.authService.can(code)));
  }

  save(): void {
    this.submittedOnce.set(true);

    if (this.isSubmitting()) return;

    if (this.nameError() || this.selected().size === 0) {
      setTimeout(() => document.querySelector('[data-role-error]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }

    const request = {
      roleName: this.name().trim(),
      description: this.description().trim() || null,
      permissions: [...this.selected()]
    };

    this.isSubmitting.set(true);

    (this.roleId ? this.staffService.updateRole(this.roleId, request) : this.staffService.createRole(request)).subscribe({
      next: response => {
        this.isSubmitting.set(false);

        if (!response.isSuccess) {
          this.toastService.error(response.message || 'Lưu vai trò thất bại');
          return;
        }

        this.toastService.success(`${this.roleId ? 'Đã lưu' : 'Đã thêm'} vai trò ${request.roleName}`);
        this.leave();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.toastService.error('Lưu vai trò thất bại');
      }
    });
  }

  private leave(): void {
    this.saved = true;
    this.router.navigateByUrl(this.rolesUrl);
  }
}
