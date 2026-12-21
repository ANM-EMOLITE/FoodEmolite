import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { OrderLinkService } from '../../../common/services/order-link.service';
import { RealtimeService } from '../../../common/services/realtime.service';
import { ToastService } from '../../../common/services/toast.service';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../common/guard/unsaved-changes.guard';
import { OrderLinkLog, OrderLinkResponse, OrderLinkStatus } from '../../../common/models/order-link.model';
import { BaseResponse } from '../../../common/models/base-response.model';
import { ConfirmPopupComponent } from '../../../shared/component/confirm-popup/confirm-popup';
import { PaginationComponent } from '../../../shared/component/pagination/pagination';
import { DropdownComponent, DropdownOption } from '../../../shared/component/dropdown/dropdown';
import { Observable } from 'rxjs';
import QRCode from 'qrcode';
import { ProfileService } from '../../../common/services/profile.service';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

type DurationUnit = 'minute' | 'hour' | 'day';

const UNIT_MINUTES: Record<DurationUnit, number> = { minute: 1, hour: 60, day: 1440 };

const STATUS_META: Record<OrderLinkStatus, { label: string; tone: string }> = {
    ACTIVE: { label: 'Đang hoạt động', tone: 'bg-emerald-500/10 text-emerald-500' },
    PAUSED: { label: 'Tạm dừng', tone: 'bg-amber-500/10 text-amber-500' },
    EXPIRED: { label: 'Hết hạn', tone: 'bg-gray-500/15 text-gray-400' },
    ENDED: { label: 'Đã kết thúc', tone: 'bg-red-500/10 text-red-500' }
};

const LOG_TEXT: Record<string, string> = {
    CREATE_ORDER_LINK: 'Khởi tạo',
    PAUSE_ORDER_LINK: 'Tạm dừng',
    RESUME_ORDER_LINK: 'Tiếp tục',
    END_ORDER_LINK: 'Kết thúc thủ công',
    EXTEND_ORDER_LINK: 'Gia hạn',
    EXPIRE_ORDER_LINK: 'Tự động hết hạn'
};

@Component({
    selector: 'app-page-agent-settings-order-links',
    imports: [CanDirective, TooltipDirective, LucideAngularModule, FormsModule, DatePipe, ConfirmPopupComponent, PaginationComponent, DropdownComponent],
    templateUrl: './agent-settings-order-links.html'
})
export class PageAgentSettingsOrderLinksComponent implements HasUnsavedChanges {
    readonly authService = inject(AuthService);
    private readonly orderLinkService = inject(OrderLinkService);
    private readonly realtimeService = inject(RealtimeService);
    private readonly toastService = inject(ToastService);

    readonly unitOptions: DropdownOption[] = [
        { label: 'Phút', value: 'minute' },
        { label: 'Giờ', value: 'hour' },
        { label: 'Ngày', value: 'day' }
    ];

    readonly presets = [
        { label: '30 phút', minutes: 30 },
        { label: '1 giờ', minutes: 60 },
        { label: '3 giờ', minutes: 180 },
        { label: '6 giờ', minutes: 360 },
        { label: '12 giờ', minutes: 720 },
        { label: '1 ngày', minutes: 1440 },
        { label: '3 ngày', minutes: 4320 },
        { label: '7 ngày', minutes: 10080 }
    ];

    readonly statusTabs: { key: OrderLinkStatus | null; label: string }[] = [
        { key: null, label: 'Tất cả' },
        { key: 'ACTIVE', label: 'Đang hoạt động' },
        { key: 'PAUSED', label: 'Tạm dừng' },
        { key: 'EXPIRED', label: 'Hết hạn' },
        { key: 'ENDED', label: 'Đã kết thúc' }
    ];

    readonly statusMeta = STATUS_META;
    readonly logText = LOG_TEXT;

    readonly name = signal('');
    readonly selectedPreset = signal<number | null>(60);
    readonly customValue = signal<number | null>(null);
    readonly customUnit = signal<DurationUnit>('hour');
    readonly isCreating = signal(false);

    readonly durationMinutes = computed(() => {
        const preset = this.selectedPreset();

        if (preset !== null) {
            return preset;
        }

        const value = this.customValue();

        return value && value > 0 ? Math.round(value * UNIT_MINUTES[this.customUnit()]) : 0;
    });

    readonly isDurationValid = computed(() => this.durationMinutes() >= 5 && this.durationMinutes() <= 30 * 1440);

    readonly loading = signal(true);
    readonly links = signal<OrderLinkResponse[]>([]);
    readonly statusFilter = signal<OrderLinkStatus | null>(null);
    readonly page = signal(1);
    readonly pageSize = signal(20);
    readonly totalRecords = signal(0);
    readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalRecords() / this.pageSize())));

    readonly highlightId = signal<number | null>(null);
    readonly busyId = signal<number | null>(null);
    readonly endTarget = signal<OrderLinkResponse | null>(null);
    readonly qrTarget = signal<OrderLinkResponse | null>(null);
    readonly qrDataUrl = signal('');
    readonly extendTarget = signal<OrderLinkResponse | null>(null);
    readonly extendMinutes = signal(60);
    readonly storeName = signal('');

    readonly expandedId = signal<number | null>(null);
    readonly logs = signal<OrderLinkLog[]>([]);
    readonly logsLoading = signal(false);

    readonly now = signal(Date.now());

    hasUnsavedChanges(): boolean {
        return !this.isCreating() && !!this.name().trim();
    }

    constructor() {
        trackUnsavedChanges(() => this.hasUnsavedChanges());
        inject(ProfileService).getMyProfile().subscribe(res => this.storeName.set(res.data?.store?.storeName ?? ''));
        const timer = setInterval(() => this.now.set(Date.now()), 1000);
        inject(DestroyRef).onDestroy(() => clearInterval(timer));

        this.realtimeService.orderLinkStatusChanged$
            .pipe(takeUntilDestroyed())
            .subscribe(notification => {
                const exists = this.links().some(x => x.id === notification.id);

                if (!exists) {
                    return;
                }

                this.load();

                if (this.expandedId() === notification.id) {
                    this.loadLogs(notification.id);
                }
            });

        this.load();
    }

    load(): void {
        this.loading.set(true);

        this.orderLinkService.search({
            page: this.page(),
            pageSize: this.pageSize(),
            asc: false,
            searchParams: { status: this.statusFilter() }
        }).subscribe({
            next: response => {
                this.links.set(response.items ?? []);
                this.totalRecords.set(response.totalRecords);
                this.loading.set(false);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được danh sách link');
            }
        });
    }

    selectStatus(status: OrderLinkStatus | null): void {
        this.statusFilter.set(status);
        this.page.set(1);
        this.load();
    }

    changePage(page: number): void {
        this.page.set(page);
        this.load();
    }

    changePageSize(size: number): void {
        this.pageSize.set(size);
        this.page.set(1);
        this.load();
    }

    selectPreset(minutes: number): void {
        this.selectedPreset.set(minutes);
    }

    useCustom(): void {
        this.selectedPreset.set(null);
    }

    create(): void {
        if (!this.isDurationValid() || this.isCreating()) {
            return;
        }

        this.isCreating.set(true);

        this.orderLinkService.create({
            name: this.name().trim() || null,
            durationMinutes: this.durationMinutes()
        }).subscribe({
            next: response => {
                this.isCreating.set(false);

                if (!response.isSuccess || !response.data) {
                    this.toastService.error(response.message || 'Tạo link thất bại');
                    return;
                }

                const link = response.data;
                this.name.set('');
                this.highlightId.set(link.id);
                this.statusFilter.set(null);
                this.page.set(1);
                this.load();
                this.copy(link, 'Đã tạo và sao chép link đặt món');
            },
            error: () => {
                this.isCreating.set(false);
                this.toastService.error('Tạo link thất bại');
            }
        });
    }

    buildUrl(link: OrderLinkResponse): string {
        return `${window.location.origin}/${URL_ENDPOINT.USER}/${URL_ENDPOINT.USER_STORE_FOODS}/${URL_ENDPOINT.USER_ORDER}?link=${link.code}`;
    }

    copy(link: OrderLinkResponse, message = 'Đã sao chép link'): void {
        navigator.clipboard.writeText(this.buildUrl(link)).then(
            () => this.toastService.success(message),
            () => this.toastService.error('Không thể sao chép link')
        );
    }

    isOpen(link: OrderLinkResponse): boolean {
        return link.status === 'ACTIVE' || link.status === 'PAUSED';
    }

    remainingText(link: OrderLinkResponse): string {
        const ms = new Date(link.expiresAt).getTime() - this.now();

        if (ms <= 0) {
            return 'Đang hết hạn...';
        }

        const totalSeconds = Math.floor(ms / 1000);
        const days = Math.floor(totalSeconds / 86400);
        const hours = Math.floor((totalSeconds % 86400) / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const pad = (n: number) => n.toString().padStart(2, '0');

        return days > 0
            ? `${days} ngày ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
            : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }

    durationText(minutes: number): string {
        if (minutes % 1440 === 0) return `${minutes / 1440} ngày`;
        if (minutes % 60 === 0) return `${minutes / 60} giờ`;
        return minutes > 60 ? `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút` : `${minutes} phút`;
    }

    openQr(link: OrderLinkResponse): void {
        this.qrTarget.set(link);
        this.qrDataUrl.set('');
        QRCode.toDataURL(this.buildUrl(link), { width: 640, margin: 2, errorCorrectionLevel: 'M' })
            .then(url => this.qrDataUrl.set(url))
            .catch(() => this.toastService.error('Không tạo được mã QR'));
    }

    downloadQr(): void {
        const link = this.qrTarget();
        if (!link || !this.qrDataUrl()) return;

        const anchor = document.createElement('a');
        anchor.href = this.qrDataUrl();
        anchor.download = `QR-${(link.name || link.code).replace(/[^\p{L}\p{N}]+/gu, '-')}.png`;
        anchor.click();
    }

    printQr(): void {
        const link = this.qrTarget();
        const printWindow = link && this.qrDataUrl() ? window.open('', '_blank', 'width=480,height=640') : null;
        if (!link || !printWindow) return;

        const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
        printWindow.document.write(`<html><head><title>${escape(link.name || link.code)}</title>
<style>body{font-family:sans-serif;text-align:center;padding:24px}img{width:300px;height:300px}h1{font-size:28px;margin:8px 0}p{margin:4px 0;color:#555;font-size:14px}</style></head>
<body><p>${escape(this.storeName())}</p><h1>${escape(link.name || 'Quét để đặt món')}</h1><img src="${this.qrDataUrl()}" onload="window.print();window.close()" /><p>Quét mã để xem thực đơn và đặt món</p></body></html>`);
        printWindow.document.close();
    }

    openExtend(link: OrderLinkResponse): void {
        this.extendMinutes.set(60);
        this.extendTarget.set(link);
    }

    confirmExtend(): void {
        const link = this.extendTarget();
        if (!link) return;

        this.runAction(link, this.orderLinkService.extend(link.id, this.extendMinutes()), () => this.extendTarget.set(null));
    }

    pause(link: OrderLinkResponse): void {
        this.runAction(link, this.orderLinkService.pause(link.id));
    }

    resume(link: OrderLinkResponse): void {
        this.runAction(link, this.orderLinkService.resume(link.id));
    }

    confirmEnd(): void {
        const link = this.endTarget();

        if (!link) {
            return;
        }

        this.runAction(link, this.orderLinkService.end(link.id), () => this.endTarget.set(null));
    }

    toggleLogs(link: OrderLinkResponse): void {
        if (this.expandedId() === link.id) {
            this.expandedId.set(null);
            return;
        }

        this.expandedId.set(link.id);
        this.loadLogs(link.id);
    }

    private loadLogs(id: number): void {
        this.logsLoading.set(true);

        this.orderLinkService.getLogs(id).subscribe({
            next: response => {
                this.logs.set(response.data ?? []);
                this.logsLoading.set(false);
            },
            error: () => {
                this.logs.set([]);
                this.logsLoading.set(false);
            }
        });
    }

    private runAction(link: OrderLinkResponse, request$: Observable<BaseResponse<string>>, done?: () => void): void {
        this.busyId.set(link.id);

        request$.subscribe({
            next: response => {
                this.busyId.set(null);
                done?.();

                if (!response.isSuccess) {
                    this.toastService.error(response.message || 'Thao tác thất bại');
                    return;
                }

                this.toastService.success(response.message);
                this.load();

                if (this.expandedId() === link.id) {
                    this.loadLogs(link.id);
                }
            },
            error: () => {
                this.busyId.set(null);
                done?.();
                this.toastService.error('Thao tác thất bại');
            }
        });
    }
}
