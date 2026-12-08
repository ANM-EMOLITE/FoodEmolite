import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Router } from '@angular/router';
import { AuthService } from '../../../common/services/auth.service';
import { ToastService } from '../../../common/services/toast.service';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';
import { isStrongPassword, STRONG_PASSWORD_MESSAGE } from '../../../common/utils/password-rules';
import { PasswordChecklistComponent } from '../../../shared/component/password-checklist/password-checklist';

type SettingsTab = 'password';

interface ChangePasswordForm {
    oldPassword: string;
    newPassword: string;
    confirmNewPassword: string;
}

@Component({
    selector: 'app-page-agent-settings',
    imports: [FormsModule, LucideAngularModule, PasswordChecklistComponent],
    templateUrl: './agent-settings.html'
})
export class PageAgentSettingsComponent implements HasUnsavedChanges {
    private readonly authService = inject(AuthService);
    private readonly toastService = inject(ToastService);
    private readonly router = inject(Router);

    activeTab = signal<SettingsTab>('password');
    isSubmitting = signal(false);

    passwordForm = signal<ChangePasswordForm>({
        oldPassword: '',
        newPassword: '',
        confirmNewPassword: ''
    });

    visible = signal<Record<keyof ChangePasswordForm, boolean>>({ oldPassword: false, newPassword: false, confirmNewPassword: false });
    readonly username = this.authService.currentUser()?.username ?? '';

    readonly errors = signal<Partial<Record<keyof ChangePasswordForm, string>>>({});
    private saved = false;

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());
    }

    hasUnsavedChanges(): boolean {
        const form = this.passwordForm();
        return !this.saved && !!(form.oldPassword || form.newPassword || form.confirmNewPassword);
    }

    patchPassword(patch: Partial<ChangePasswordForm>): void {
        this.passwordForm.update(value => ({ ...value, ...patch }));
        this.errors.update(e => ({ ...e, ...Object.fromEntries(Object.keys(patch).map(k => [k, undefined])) }));
    }

    toggleVisible(key: keyof ChangePasswordForm): void {
        this.visible.update(value => ({ ...value, [key]: !value[key] }));
    }

    setTab(tab: SettingsTab): void {
        this.activeTab.set(tab);
    }

    changePassword(): void {
        const form = this.passwordForm();

        const errors = {
            oldPassword: form.oldPassword ? undefined : 'Vui lòng nhập mật khẩu hiện tại',
            newPassword: !form.newPassword ? 'Vui lòng nhập mật khẩu mới'
                : !isStrongPassword(form.newPassword) ? STRONG_PASSWORD_MESSAGE
                : form.newPassword === form.oldPassword ? 'Mật khẩu mới phải khác mật khẩu hiện tại' : undefined,
            confirmNewPassword: !form.confirmNewPassword ? 'Vui lòng xác nhận mật khẩu mới'
                : form.newPassword !== form.confirmNewPassword ? 'Xác nhận mật khẩu không khớp' : undefined
        };
        this.errors.set(errors);
        if (Object.values(errors).some(Boolean)) return;

        this.isSubmitting.set(true);

        this.authService.changePassword(form).subscribe({
            next: response => {
                this.isSubmitting.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message);
                    return;
                }

                this.toastService.success('Đổi mật khẩu thành công, vui lòng đăng nhập lại');

                // Mật khẩu đổi rồi nhưng token cũ (JWT không có blacklist phía BE) vẫn còn hiệu lực tới khi hết hạn —
                // ép đăng xuất ngay để không có phiên nào còn dùng mật khẩu cũ.
                this.saved = true;
                this.authService.logout();
                this.router.navigateByUrl(URL_ENDPOINT.LOGIN);
            },
            error: () => {
                this.isSubmitting.set(false);
                this.toastService.error('Đổi mật khẩu thất bại');
            }
        });
    }
}
