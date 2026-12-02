import { Component, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { URL_ENDPOINT } from '../../common/constants/url-endpoint';
import { AuthService } from '../../common/services/auth.service';
import { StoreService } from '../../common/services/store.service';
import { ToastService } from '../../common/services/toast.service';

type ErrorPageKey = '401' | '403' | '404' | '500' | 'store-hidden';
type ErrorAction = 'back' | 'home' | 'login' | 'reload' | 'logout' | 'request';

interface ErrorPageConfig {
    code: number;
    title: string;
    description: string;
    codeColor: string;
    primary: ErrorAction;
    secondary: ErrorAction;
}

const ERROR_PAGES: Record<ErrorPageKey, ErrorPageConfig> = {
    '401': {
        code: 401,
        title: 'Ơ… bạn chưa đăng nhập',
        description: 'Bạn cần đăng nhập để xem trang này. Đăng nhập xong rồi quay lại nhé!',
        codeColor: 'text-[#f4a6b4]',
        primary: 'login',
        secondary: 'home'
    },
    '403': {
        code: 403,
        title: 'Hứ… khu vực này cấm vào!',
        description: 'Tài khoản của bạn không có quyền truy cập trang này. Nếu nghĩ là nhầm lẫn, hãy liên hệ quản trị viên.',
        codeColor: 'text-[#f6cf8a]',
        primary: 'home',
        secondary: 'back'
    },
    '404': {
        code: 404,
        title: 'Hứ… Trang này không có đâu!',
        description: 'Trang bạn tìm không tồn tại trên hệ thống — có thể đã bị xoá, đổi địa chỉ hoặc bạn không có quyền xem. Vui lòng thử lại sau!',
        codeColor: 'text-[#e9b8ea]',
        primary: 'home',
        secondary: 'back'
    },
    '500': {
        code: 500,
        title: 'Toang… bếp đang gặp sự cố!',
        description: 'Máy chủ vừa gặp lỗi khi xử lý yêu cầu. Bạn thử tải lại trang sau ít phút nhé.',
        codeColor: 'text-[#f4a6b4]',
        primary: 'reload',
        secondary: 'home'
    },
    'store-hidden': {
        code: 403,
        title: 'Ơ… cửa hàng đang tạm ẩn',
        description: 'Quản trị viên đã tạm ẩn cửa hàng của bạn nên khách không thể xem hay đặt món. Gửi yêu cầu để được xem xét mở lại nhé.',
        codeColor: 'text-[#f6cf8a]',
        primary: 'request',
        secondary: 'logout'
    }
};

const ACTION_META: Record<ErrorAction, { label: string; icon: string }> = {
    back: { label: 'Quay lại', icon: 'arrow-left' },
    home: { label: 'Về trang chủ', icon: 'house' },
    login: { label: 'Đăng nhập', icon: 'log-in' },
    reload: { label: 'Thử lại', icon: 'rotate-cw' },
    logout: { label: 'Quay lại đăng nhập', icon: 'arrow-left' },
    request: { label: 'Gửi yêu cầu', icon: 'send' }
};

@Component({
    selector: 'app-page-error',
    imports: [LucideAngularModule],
    templateUrl: './page-error.html'
})
export class PageErrorComponent {
    private readonly location = inject(Location);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly authService = inject(AuthService);
    private readonly storeService = inject(StoreService);
    private readonly toastService = inject(ToastService);

    readonly key = (this.route.snapshot.data['page'] ?? String(this.route.snapshot.data['code'] ?? 404)) as ErrorPageKey;
    readonly page = ERROR_PAGES[this.key];
    readonly code = this.page.code;
    readonly primary = ACTION_META[this.page.primary];
    readonly secondary = ACTION_META[this.page.secondary];

    readonly isRequestOpen = signal(false);
    readonly requestMessage = signal('');
    readonly sending = signal(false);
    readonly sent = signal(false);

    run(action: ErrorAction): void {
        switch (action) {
            case 'back':
                if (window.history.length > 1) {
                    this.location.back();
                    return;
                }
                this.router.navigateByUrl('/');
                return;
            case 'login':
                this.router.navigateByUrl(`/${URL_ENDPOINT.LOGIN}`);
                return;
            case 'logout':
                this.authService.logout();
                this.router.navigateByUrl(`/${URL_ENDPOINT.LOGIN}`);
                return;
            case 'reload':
                window.location.reload();
                return;
            case 'request':
                this.isRequestOpen.set(true);
                return;
            default:
                this.router.navigateByUrl('/');
        }
    }

    sendRequest(): void {
        if (this.sending()) return;

        this.sending.set(true);

        this.storeService.requestReopen(this.requestMessage().trim() || null).subscribe({
            next: response => {
                this.sending.set(false);

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Không gửi được yêu cầu');
                    return;
                }

                this.sent.set(true);
                this.isRequestOpen.set(false);
                this.toastService.success(response.message);
            },
            error: () => {
                this.sending.set(false);
                this.toastService.error('Không gửi được yêu cầu, vui lòng thử lại sau');
            }
        });
    }
}
