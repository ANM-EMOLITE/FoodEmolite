import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../common/services/auth.service';
import { GuestSyncService } from '../../../common/services/guest-sync.service';
import { ToastService } from '../../../common/services/toast.service';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';

@Component({
  selector: 'app-page-sync-guest',
  imports: [DecimalPipe, LucideAngularModule],
  templateUrl: './sync-guest.html'
})
export class PageSyncGuestComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly guestSyncService = inject(GuestSyncService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  readonly preview = this.guestSyncService.preview;
  readonly currentUser = this.authService.currentUser;
  readonly isSubmitting = signal(false);

  ngOnInit(): void {
    if (!this.authService.isLoggedIn()) {
      this.router.navigateByUrl(`/${URL_ENDPOINT.LOGIN}`, { replaceUrl: true });
      return;
    }

    if (this.preview()?.needsSync) {
      return;
    }

    this.guestSyncService.needsSync().subscribe(needsSync => {
      if (!needsSync) {
        this.goHome();
      }
    });
  }

  sync(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.isSubmitting.set(true);

    this.guestSyncService.sync().subscribe({
      next: response => {
        this.isSubmitting.set(false);

        if (!response.isSuccess) {
          this.toastService.error(response.message || 'Đồng bộ thất bại');
          return;
        }

        this.toastService.success(response.message);
        this.goHome();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.toastService.error('Đồng bộ thất bại, vui lòng thử lại');
      }
    });
  }

  cancel(): void {
    this.guestSyncService.dismiss();
    this.goHome();
  }

  private goHome(): void {
    this.guestSyncService.preview.set(null);
    this.router.navigateByUrl(`/${URL_ENDPOINT.USER}`, { replaceUrl: true });
  }
}
