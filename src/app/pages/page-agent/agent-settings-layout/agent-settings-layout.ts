import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';

interface SettingsMenuGroup {
    title: string;
    items: { label: string; path: string; icon: string }[];
}

@Component({
    selector: 'app-page-agent-settings-layout',
    imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
    templateUrl: './agent-settings-layout.html'
})
export class PageAgentSettingsLayoutComponent {
    readonly groups: SettingsMenuGroup[] = [
        {
            title: 'Tài khoản',
            items: [
                { label: 'Thông tin tài khoản', path: 'profile', icon: 'user-round' },
                { label: 'Tài khoản ngân hàng', path: 'bank-account', icon: 'landmark' },
                { label: 'Đổi mật khẩu', path: 'password', icon: 'key-round' }
            ]
        },
        {
            title: 'Cửa hàng',
            items: [
                { label: 'Thông tin cửa hàng', path: 'store', icon: 'store' },
                { label: 'Phương thức thanh toán', path: 'payment-methods', icon: 'wallet' },
                { label: 'Tự xác nhận chuyển khoản', path: 'sepay', icon: 'circle-check' },
                { label: 'Tích điểm', path: 'loyalty', icon: 'gift' },
                { label: 'Generate Link URL', path: 'order-links', icon: 'link' }
            ]
        }
    ];
}
