import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../common/services/auth.service';
import { MyProfileResponse } from '../../../common/models/profile.model';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { RealtimeService } from '../../../common/services/realtime.service';
import { NotificationSoundService } from '../../../common/services/notification-sound.service';
import { ProfileService } from '../../../common/services/profile.service';
import { PosSearchService } from '../../../common/services/pos-search.service';
import { StoreNotificationService } from '../../../common/services/store-notification.service';
import { StoreNotificationGroup, StoreNotificationResponse } from '../../../common/models/store-notification.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { SidebarStateService } from '../../../common/services/sidebar-state.service';
import { CanDirective } from '../../../shared/directive/can.directive';

const NOTIFICATION_PAGE_SIZE = 20;

@Component({
  selector: 'app-agent-topbar',
  imports: [CanDirective, LucideAngularModule, ConfirmPopupComponent, TooltipDirective],
  templateUrl: './agent-topbar.html'
})
export class AgentTopbarComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtimeService = inject(RealtimeService);
  private readonly notificationSoundService = inject(NotificationSoundService);

  private readonly profileService = inject(ProfileService);
  readonly posSearchService = inject(PosSearchService);
  private readonly storeNotificationService = inject(StoreNotificationService);

  readonly authService = inject(AuthService);
  readonly sidebarState = inject(SidebarStateService);

  title = signal('');
  profile = signal<MyProfileResponse | null>(null);
  isAccountMenuOpen = signal(false);
  isLogoutConfirmOpen = signal(false);

  /** Dùng chung với sidebar (badge mục "Thông Báo") qua StoreNotificationService. */
  unreadCount = this.storeNotificationService.unreadCount;
  isNotificationsOpen = signal(false);

  readonly notificationTabs: { key: StoreNotificationGroup; label: string; icon: string }[] = [
    { key: 'order', label: 'Đơn hàng', icon: 'receipt-text' },
    { key: 'stock', label: 'Tồn kho', icon: 'package' }
  ];

  notificationTab = signal<StoreNotificationGroup>('order');
  notifications = signal<StoreNotificationResponse[]>([]);
  stockNotifications = signal<StoreNotificationResponse[]>([]);
  orderUnread = signal(0);
  stockUnread = signal(0);
  private openedBadges = signal<Record<StoreNotificationGroup, number>>({ order: 0, stock: 0 });
  private tempId = -1;

  storeRefCode = signal<string | null>(null);
  storeName = signal('');
  isPosMode = signal(this.isPosUrl(this.router.url));

  constructor() {
    queueMicrotask(() => this.setHeader());

    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(event => {
        this.isPosMode.set(this.isPosUrl((event as NavigationEnd).urlAfterRedirects));

        if (!this.isPosMode()) {
          this.posSearchService.keyword.set('');
        }

        this.setHeader();
      });

    this.profileService.getMyProfile().subscribe({
      next: response => {
        const store = response.data?.store;

        if (response.isSuccess && response.data) {
          this.profile.set(response.data);
        }

        if (response.isSuccess && store) {
          this.storeRefCode.set(store.refCode);
          this.storeName.set(store.storeName);
        }
      }
    });

    if (this.authService.can('notification.view')) {
      this.listenNotifications();
    }
  }

  private listenNotifications(): void {
    this.loadNotifications('order');
    this.loadNotifications('stock');

    this.storeNotificationService.changed$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadNotifications('order');
        this.loadNotifications('stock');
      });

    this.realtimeService.newOrder$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(notification => {
      if (this.notifications().some(n => n.id === notification.notificationId)) {
        return;
      }

      const item: StoreNotificationResponse = {
        id: notification.notificationId,
        type: 'NEW_ORDER',
        orderId: notification.orderId,
        orderCode: notification.orderCode,
        storeRefCode: notification.storeRefCode,
        customerName: notification.customerName,
        totalAmount: notification.totalAmount,
        isRead: false,
        createdAt: notification.createdAt
      };

      this.notifications.update(list => [item, ...list].slice(0, NOTIFICATION_PAGE_SIZE));
      this.orderUnread.update(count => count + 1);
      this.syncUnread();
      this.notificationSoundService.playNewOrder();

      if (this.isNotificationsOpen() && this.notificationTab() === 'order') {
        this.markGroupRead('order');
      }
    });

    this.realtimeService.stockAlert$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(alert => {
      const item: StoreNotificationResponse = {
        id: this.tempId--,
        type: alert.type,
        orderId: null,
        orderCode: null,
        storeRefCode: alert.storeRefCode,
        customerName: null,
        totalAmount: null,
        storeFoodId: alert.storeFoodId,
        foodName: alert.foodName,
        quantity: alert.quantity,
        isRead: false,
        createdAt: alert.createdAt
      };

      this.stockNotifications.update(list => [item, ...list].slice(0, NOTIFICATION_PAGE_SIZE));
      this.stockUnread.update(count => count + 1);
      this.syncUnread();

      if (this.isNotificationsOpen() && this.notificationTab() === 'stock') {
        this.markGroupRead('stock');
      }
    });
  }

  private loadNotifications(group: StoreNotificationGroup): void {
    this.storeNotificationService.getMyStoreByGroup(group, 1, NOTIFICATION_PAGE_SIZE).subscribe({
      next: response => {
        if (!response.isSuccess || !response.data) {
          return;
        }

        if (group === 'order') {
          this.notifications.set(response.data.items);
        } else {
          this.stockNotifications.set(response.data.items);
        }

        this.orderUnread.set(response.data.orderUnreadCount ?? 0);
        this.stockUnread.set(response.data.stockUnreadCount ?? 0);
        this.syncUnread();
      }
    });
  }

  private syncUnread(): void {
    this.unreadCount.set(this.orderUnread() + this.stockUnread());
  }

  private markGroupRead(group: StoreNotificationGroup): void {
    const unread = group === 'order' ? this.orderUnread : this.stockUnread;
    const list = group === 'order' ? this.notifications : this.stockNotifications;

    if (unread() === 0) {
      return;
    }

    list.update(items => items.map(n => ({ ...n, isRead: true })));
    unread.set(0);
    this.syncUnread();
    this.storeNotificationService.markGroupRead(group).subscribe();
  }

  selectNotificationTab(tab: StoreNotificationGroup): void {
    this.notificationTab.set(tab);
    this.markGroupRead(tab);
  }

  tabBadge(tab: StoreNotificationGroup): number {
    return this.openedBadges()[tab];
  }

  viewAllNotifications(): void {
    this.isNotificationsOpen.set(false);
    this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_NOTIFICATIONS]);
  }

  openNotification(notification: StoreNotificationResponse): void {
    this.isNotificationsOpen.set(false);

    if (notification.type === 'LOW_STOCK' || notification.type === 'OUT_OF_STOCK') {
      this.openStockPage(notification.type);
      return;
    }

    if (!notification.orderId || !this.authService.can('order.detail')) {
      return;
    }

    this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_ORDERS, notification.orderId]);
  }

  openStockPage(status?: string): void {
    this.isNotificationsOpen.set(false);
    if (!this.authService.can('stock.view')) return;
    this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_INVENTORY_STOCK], status ? { queryParams: { status } } : {});
  }

  @HostListener('document:mousedown', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (this.isAccountMenuOpen() && !target.closest('[data-account-menu]')) {
      this.isAccountMenuOpen.set(false);
    }
    if (this.isNotificationsOpen() && !target.closest('[data-notification-menu]')) {
      this.isNotificationsOpen.set(false);
    }
  }

  toggleAccountMenu(): void {
    this.isAccountMenuOpen.update(v => !v);
    this.isNotificationsOpen.set(false);
  }

  goToAccountPage(path: string): void {
    this.isAccountMenuOpen.set(false);
    this.router.navigateByUrl(`/${URL_ENDPOINT.AGENT}/${URL_ENDPOINT.AGENT_SETTINGS}/${path}`);
  }

  openLogoutConfirm(): void {
    this.isAccountMenuOpen.set(false);
    this.isLogoutConfirmOpen.set(true);
  }

  logout(): void {
    this.isLogoutConfirmOpen.set(false);
    this.authService.logout();
    this.router.navigateByUrl(URL_ENDPOINT.LOGIN);
  }

  readonly profilePath = URL_ENDPOINT.AGENT_PROFILE;
  readonly storePath = URL_ENDPOINT.AGENT_STORE;
  readonly passwordPath = URL_ENDPOINT.AGENT_SETTINGS_PASSWORD;

  togglePosMode(): void {
    if (this.isPosMode()) {
      this.router.navigate(['/', URL_ENDPOINT.AGENT]);
      return;
    }

    const refCode = this.storeRefCode();

    if (!refCode) {
      return;
    }

    this.router.navigate(['/', URL_ENDPOINT.POS], { queryParams: { storeRefCode: refCode } });
  }

  private isPosUrl(url: string): boolean {
    return url.split('?')[0].split('#')[0] === `/${URL_ENDPOINT.POS}`;
  }

  toggleNotifications(): void {
    this.isAccountMenuOpen.set(false);

    if (this.isNotificationsOpen()) {
      this.isNotificationsOpen.set(false);
      return;
    }

    this.openedBadges.set({ order: this.orderUnread(), stock: this.stockUnread() });
    const tab: StoreNotificationGroup = this.orderUnread() > 0 || this.stockUnread() === 0 ? 'order' : 'stock';
    this.isNotificationsOpen.set(true);
    this.selectNotificationTab(tab);
  }

  formatCurrency(value: number | null): string {
    return `${(value ?? 0).toLocaleString('vi-VN')}đ`;
  }

  /** Hôm nay chỉ hiện giờ, ngày khác hiện kèm ngày — vì thông báo giờ được lưu lại lâu dài. */
  formatTime(value: string): string {
    const date = new Date(value);
    const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    if (date.toDateString() === new Date().toDateString()) {
      return time;
    }

    return `${time} ${date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}`;
  }

  private setHeader(): void {
    let route = this.router.routerState.root;

    while (route.firstChild) {
      route = route.firstChild;
    }

    this.title.set(route.snapshot.data?.['title'] ?? '');
  }
}
