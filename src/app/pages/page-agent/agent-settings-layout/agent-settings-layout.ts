import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../../common/services/auth.service';

interface SettingsMenuGroup {
    title: string;
    items: { label: string; path: string; icon: string; permission?: string }[];
}

@Component({
    selector: 'app-page-agent-settings-layout',
    imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
    templateUrl: './agent-settings-layout.html'
})
export class PageAgentSettingsLayoutComponent {
    private readonly authService = inject(AuthService);

    readonly groups = computed(() => this.allGroups
        .map(group => ({ ...group, items: group.items.filter(x => !x.permission || (x.permission === 'owner' ? this.authService.isStoreOwner() : this.authService.can(x.permission))) }))
        .filter(group => group.items.length > 0));

    private readonly allGroups: SettingsMenuGroup[] = [
        {
            title: 'Tài khoản',
            items: [
                { label: 'Thông tin tài khoản', path: 'profile', icon: 'user-round' },
                { label: 'Tài khoản ngân hàng', path: 'bank-account', icon: 'landmark', permission: 'owner' },
                { label: 'Đổi mật khẩu', path: 'password', icon: 'key-round' }
            ]
        },
        {
            title: 'Cửa hàng',
            items: [
                { label: 'Thông tin cửa hàng', path: 'store', icon: 'store', permission: 'owner' },
                { label: 'Phương thức thanh toán', path: 'payment-methods', icon: 'wallet', permission: 'payment-method.view' },
                { label: 'Tự xác nhận chuyển khoản', path: 'sepay', icon: 'circle-check', permission: 'owner' },
                { label: 'Tích điểm', path: 'loyalty', icon: 'gift', permission: 'loyalty.view' },
                { label: 'Generate Link URL', path: 'order-links', icon: 'link', permission: 'order-link.view' }
            ]
        }
    ];
}
