import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../common/services/auth.service';
import { ToastService } from '../../../common/services/toast.service';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { isStrongPassword, STRONG_PASSWORD_MESSAGE } from '../../../common/utils/password-rules';
import { PasswordChecklistComponent } from '../../../shared/component/password-checklist/password-checklist';

@Component({
  selector: 'app-page-register',
  imports: [
    FormsModule,
    RouterLink,
    PasswordChecklistComponent
  ],
  templateUrl: './register.html'
})
export class PageRegisterComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);

  username = signal('');
  email = signal('');
  password = signal('');
  errors = signal<{ username?: string; email?: string; password?: string; confirmPassword?: string }>({});
  isLoading = signal(false);
  isCheckingEmail = signal(false);
  confirmPassword = signal('');

  clearError(key: 'username' | 'email' | 'password' | 'confirmPassword'): void {
    this.errors.update(e => ({ ...e, [key]: undefined }));
  }

  checkEmail(): void {
    if (!this.email()) {
      return;
    }

    if (!this.isEmailValid()) {
      this.errors.update(e => ({ ...e, email: 'Email không đúng định dạng' }));
      return;
    }

    this.isCheckingEmail.set(true);

    this.authService.checkEmail(this.email()).subscribe({
      next: response => {
        this.isCheckingEmail.set(false);

        if (response.data) {
          this.errors.update(e => ({ ...e, email: 'Email đã tồn tại' }));
        }
      },
      error: () => {
        this.isCheckingEmail.set(false);
      }
    });
  }

  onEmailChange(value: string): void {
    this.email.set(value.trim());
    this.clearError('email');
  }

  isEmailValid(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email());
  }

  register(): void {
    if (this.isLoading()) {
      return;
    }

    const errors = {
      username: this.username().trim() ? undefined : 'Vui lòng nhập username',
      email: !this.email() ? 'Vui lòng nhập email'
        : !this.isEmailValid() ? 'Email không đúng định dạng'
        : this.errors().email,
      password: !this.password() ? 'Vui lòng nhập mật khẩu'
        : !isStrongPassword(this.password()) ? STRONG_PASSWORD_MESSAGE : undefined,
      confirmPassword: !this.confirmPassword() ? 'Vui lòng nhập lại mật khẩu'
        : this.password() !== this.confirmPassword() ? 'Mật khẩu nhập lại không khớp' : undefined
    };
    this.errors.set(errors);
    if (Object.values(errors).some(Boolean)) {
      return;
    }

    this.isLoading.set(true);

    this.authService.register({
      username: this.username(),
      email: this.email(),
      password: this.password()
    }).subscribe({
      next: response => {
        this.isLoading.set(false);

        if (!response.isSuccess) {
          this.toastService.error(response.message || 'Đăng ký thất bại');
          return;
        }

        this.toastService.success(response.data ?? 'Đăng ký thành công');

        setTimeout(() => {
          this.router.navigateByUrl(URL_ENDPOINT.LOGIN);
        }, 800);
      },
      error: () => {
        this.isLoading.set(false);
        this.toastService.error('Đăng ký thất bại');
      }
    });
  }
}