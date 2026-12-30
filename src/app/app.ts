import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { URL_ENDPOINT } from './common/constants/url-endpoint';
import { AuthService } from './common/services/auth.service';
import { GuestSyncService } from './common/services/guest-sync.service';

import { ToastComponent } from './shared/component/toast/toast';
import { ConfirmPopupComponent } from './shared/component/confirm-popup/confirm-popup';
import { UnsavedChangesService } from './common/guard/unsaved-changes.guard';
import { ServerWakeService } from './common/services/server-wake.service';
import { GuestService } from './common/services/guest.service';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    ToastComponent,
    ConfirmPopupComponent
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  protected readonly title = signal('food-emolite');

  private readonly authService = inject(AuthService);
  private readonly guestService = inject(GuestService);
  private readonly guestSyncService = inject(GuestSyncService);
  private readonly router = inject(Router);
  protected readonly serverWake = inject(ServerWakeService);
  protected readonly unsavedChanges = inject(UnsavedChangesService);

  ngOnInit(): void {
    this.authService.verifyOnRefresh().subscribe();
    this.guestService.initialize().subscribe();

    if (this.guestSyncService.autoLoggedIn()) {
      this.guestSyncService.needsSync().subscribe(needsSync => {
        if (needsSync) {
          this.router.navigateByUrl(`/${URL_ENDPOINT.SYNC_GUEST}`);
        }
      });
    }
  }
}