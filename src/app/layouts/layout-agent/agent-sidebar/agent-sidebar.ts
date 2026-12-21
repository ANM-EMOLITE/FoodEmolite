import { Component, computed, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { AGENT_NAV, AgentNavEntry } from './agent-sidebar.config';
import { StoreNotificationService } from '../../../common/services/store-notification.service';
import { SidebarStateService } from '../../../common/services/sidebar-state.service';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';
import { AuthService } from '../../../common/services/auth.service';
import { ProfileService } from '../../../common/services/profile.service';

@Component({
  selector: 'app-agent-sidebar',
  imports: [
    NgClass,
    RouterLink,
    RouterLinkActive,
    LucideAngularModule,
    TooltipDirective
  ],
  templateUrl: './agent-sidebar.html'
})
export class AgentSidebarComponent {
  private readonly authService = inject(AuthService);

  /** Menu chỉ gồm những mục người đang đăng nhập được dùng. */
  readonly navEntries = computed<AgentNavEntry[]>(() => AGENT_NAV
    .filter(entry => !entry.permissions || this.authService.can(...entry.permissions))
    .map(entry => entry.children ? { ...entry, children: entry.children.filter(x => this.authService.can(...x.permissions)) } : entry)
    .filter(entry => !entry.children || entry.children.length > 0));

  readonly openGroups = signal<Set<string>>(new Set());
  readonly notificationsPath = URL_ENDPOINT.AGENT_NOTIFICATIONS;

  readonly sidebarState = inject(SidebarStateService);
  readonly collapsed = computed(() => !this.sidebarState.isMobile() && this.sidebarState.collapsed());

  private readonly router = inject(Router);

  /** Số thông báo chưa đọc — topbar (chuông) cập nhật, sidebar hiện badge ở mục "Thông Báo". */
  readonly unreadCount = inject(StoreNotificationService).unreadCount;

  readonly posQueryParams = signal<{ storeRefCode: string } | null>(null);

  constructor() {
    inject(ProfileService).getMyProfile().subscribe(res => {
      const refCode = res.data?.store?.refCode;
      if (res.isSuccess && refCode) this.posQueryParams.set({ storeRefCode: refCode });
    });

    this.openActiveGroup();
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => {
        this.openActiveGroup();
        this.sidebarState.mobileOpen.set(false);
      });
  }

  onGroupClick(key: string): void {
    if (this.collapsed()) {
      this.sidebarState.setCollapsed(false);
      this.openGroups.set(new Set([...this.openGroups(), key]));
      return;
    }

    this.toggleGroup(key);
  }

  toggleGroup(key: string): void {
    const next = new Set(this.openGroups());
    if (next.has(key)) next.delete(key); else next.add(key);
    this.openGroups.set(next);
  }

  isGroupActive(entry: AgentNavEntry): boolean {
    return !!entry.children?.some(c => this.isPathActive(c.path));
  }

  private isPathActive(path: string): boolean {
    const url = this.router.url.split('?')[0];
    const full = path.startsWith('/') ? path : `/${URL_ENDPOINT.AGENT}/${path}`;
    return url === full || url.startsWith(full + '/');
  }

  private openActiveGroup(): void {
    const active = this.navEntries().find(e => this.isGroupActive(e));
    if (active && !this.openGroups().has(active.key)) {
      this.openGroups.set(new Set([...this.openGroups(), active.key]));
    }
  }
}
