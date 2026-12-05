import { Component, HostListener, inject, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../common/services/auth.service';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { DEFAULT_AVATAR } from '../../../common/constants/mascot';
import { ProfileService } from '../../../common/services/profile.service';
import { GuestService } from '../../../common/services/guest.service';
import { GuestSyncService } from '../../../common/services/guest-sync.service';
import { DeliveryInfoService } from '../../../common/services/delivery-info.service';
import { UserNotificationService } from '../../../common/services/user-notification.service';
import { UserNotificationBellComponent } from '../user-notification-bell/user-notification-bell';

@Component({
  selector: 'app-user-topbar',
  imports: [LucideAngularModule, UserNotificationBellComponent],
  templateUrl: './user-topbar.html'
})
export class UserTopbarComponent {
  readonly authService = inject(AuthService);
  readonly urlEndpoint = URL_ENDPOINT;

  private readonly router = inject(Router);
  private readonly profileService = inject(ProfileService);
  private readonly guestService = inject(GuestService)
  private readonly guestSyncService = inject(GuestSyncService);
  readonly deliveryInfoService = inject(DeliveryInfoService);
  readonly notificationService = inject(UserNotificationService);

  menuOpen = signal(false);
  profileName = signal('');
  profileAvatar = signal('');
  guestName = signal('');
  readonly defaultAvatar = DEFAULT_AVATAR;

  constructor() {
    if (this.authService.isLoggedIn()) {
      this.loadProfile();
    } else {
      this.loadGuestProfile();
    }

    this.router.events
      .pipe(filter(event => event instanceof NavigationStart), takeUntilDestroyed())
      .subscribe(() => this.menuOpen.set(false));

    this.profileService.profileChanged
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.loadProfile());
  }

  @HostListener('document:keydown.escape')
  closeMenu(): void {
    this.menuOpen.set(false);
  }

  loadProfile(): void {
    if (!this.authService.isLoggedIn()) return;

    this.profileService.getMyProfile().subscribe({
      next: res => {
        const profile = res.data?.profile;

        this.profileName.set(
          profile?.fullName ||
          this.authService.currentUser()?.username ||
          'User'
        );

        this.profileAvatar.set(profile?.avatarUrl || '');
      }
    });
  }

  get guestDisplayName(): string {
    return this.guestService.customerName() || this.guestName();
  }
  loadGuestProfile(): void {
    const deviceId = this.guestService.getGuestToken();

    if (!deviceId) return;

    this.profileService.getGuestProfile(deviceId).subscribe({
      next: res => {
        const name = res.data?.customerName;

        if (name) {
          this.guestName.set(name);
        }
      }
    });
  }

  get displayName(): string {
    return this.profileName() || this.authService.currentUser()?.username || 'User';
  }

  goLogin(): void {
    this.router.navigateByUrl(URL_ENDPOINT.LOGIN);
  }

  goStores(): void {
    this.router.navigate([
      '/',
      URL_ENDPOINT.USER,
      URL_ENDPOINT.USER_STORES
    ]);
  }

  goDeliveryInfo(): void {
    this.router.navigate([
      '/',
      URL_ENDPOINT.USER,
      URL_ENDPOINT.USER_DELIVERY_INFO
    ]);
  }

  goHistory(): void {
    this.router.navigate([
      '/',
      URL_ENDPOINT.USER,
      URL_ENDPOINT.USER_HISTORY
    ]);
  }

  goWallet(): void {
    this.router.navigate(['/', URL_ENDPOINT.USER, URL_ENDPOINT.USER_WALLET]);
  }

  logout(): void {
    this.authService.logout();
    this.guestSyncService.skipAutoLogin();
    this.router.navigateByUrl(URL_ENDPOINT.LOGIN);
  }
}