import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../common/services/auth.service';
import { ToastService } from '../../../common/services/toast.service';
import { GuestSyncService } from '../../../common/services/guest-sync.service';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';

@Component({
  selector: 'app-page-login',
  imports: [
    FormsModule,
    RouterLink
  ],
  templateUrl: './login.html'
})
export class PageLoginComponent {
  private readonly authService = inject(AuthService);
  private readonly guestSyncService = inject(GuestSyncService);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);

  input = signal('');
  password = signal('');
  errors = signal<{ input?: string; password?: string }>({});
  isLoading = signal(false);
  showPassword = signal(false);

  togglePassword(): void {
    this.showPassword.set(!this.showPassword());
  }

  clearError(key: 'input' | 'password'): void {
    this.errors.update(e => ({ ...e, [key]: undefined }));
  }

  login(): void {
    if (this.isLoading()) {
      return;
    }

    const errors = {
      input: this.input().trim() ? undefined : 'Vui lòng nhập email hoặc username',
      password: this.password() ? undefined : 'Vui lòng nhập mật khẩu'
    };
    this.errors.set(errors);
    if (errors.input || errors.password) {
      return;
    }

    this.isLoading.set(true);

    this.authService.login({
      input: this.input().trim(),
      password: this.password()
    }).subscribe({
      next: response => {
        if (!response.isSuccess) {
          this.isLoading.set(false);
          this.toastService.error(response.message || 'Đăng nhập thất bại');
          return;
        }

        this.authService.verify().subscribe({
          next: verifyResponse => {
            this.isLoading.set(false);

            if (!verifyResponse.isSuccess || !verifyResponse.data) {
              this.toastService.error('Không lấy được thông tin tài khoản');
              return;
            }

            const role = verifyResponse.data.role;

            switch (role) {
              case 'Agent':
              case 'Staff':
                this.router.navigateByUrl(URL_ENDPOINT.AGENT);
                break;

              default:
                this.isLoading.set(true);
                this.guestSyncService.needsSync().subscribe(needsSync => {
                  this.isLoading.set(false);
                  this.router.navigateByUrl(needsSync ? URL_ENDPOINT.SYNC_GUEST : URL_ENDPOINT.USER);
                });
                break;
            }
          },
          error: () => {
            this.isLoading.set(false);
            this.toastService.error('Không lấy được thông tin tài khoản');
          }
        });
      },
      error: () => {
        this.isLoading.set(false);
        this.toastService.error('Đăng nhập thất bại');
      }
    });
  }
}