import { Component, computed, inject } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { URL_ENDPOINT } from '../../common/constants/url-endpoint';

type ErrorCode = 401 | 403 | 404 | 500;
type ErrorAction = 'back' | 'home' | 'login' | 'reload';

interface ErrorPageConfig {
    title: string;
    description: string;
    codeColor: string;
    primary: ErrorAction;
    secondary: ErrorAction;
}

const ERROR_PAGES: Record<ErrorCode, ErrorPageConfig> = {
    401: {
        title: 'Ơ… bạn chưa đăng nhập',
        description: 'Bạn cần đăng nhập để xem trang này. Đăng nhập xong rồi quay lại nhé!',
        codeColor: 'text-[#f4a6b4]',
        primary: 'login',
        secondary: 'home'
    },
    403: {
        title: 'Hứ… khu vực này cấm vào!',
        description: 'Tài khoản của bạn không có quyền truy cập trang này. Nếu nghĩ là nhầm lẫn, hãy liên hệ quản trị viên.',
        codeColor: 'text-[#f6cf8a]',
        primary: 'home',
        secondary: 'back'
    },
    404: {
        title: 'Hứ… Trang này không có đâu!',
        description: 'Trang bạn tìm không tồn tại trên hệ thống — có thể đã bị xoá, đổi địa chỉ hoặc bạn không có quyền xem. Vui lòng thử lại sau!',
        codeColor: 'text-[#e9b8ea]',
        primary: 'home',
        secondary: 'back'
    },
    500: {
        title: 'Toang… bếp đang gặp sự cố!',
        description: 'Máy chủ vừa gặp lỗi khi xử lý yêu cầu. Bạn thử tải lại trang sau ít phút nhé.',
        codeColor: 'text-[#f4a6b4]',
        primary: 'reload',
        secondary: 'home'
    }
};

const ACTION_META: Record<ErrorAction, { label: string; icon: string }> = {
    back: { label: 'Quay lại', icon: 'arrow-left' },
    home: { label: 'Về trang chủ', icon: 'house' },
    login: { label: 'Đăng nhập', icon: 'log-in' },
    reload: { label: 'Thử lại', icon: 'rotate-cw' }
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

    readonly code = (this.route.snapshot.data['code'] ?? 404) as ErrorCode;
    readonly page = ERROR_PAGES[this.code];
    readonly primary = ACTION_META[this.page.primary];
    readonly secondary = ACTION_META[this.page.secondary];

    readonly digits = computed(() => String(this.code));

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
            case 'reload':
                window.location.reload();
                return;
            default:
                this.router.navigateByUrl('/');
        }
    }
}
