import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { InventoryTransactionsComponent } from './inventory-transactions/inventory-transactions';
import { getActivityLink } from '../../../common/utils/activity-link';
import { ActivityLogService } from '../../../common/services/activity-log.service';
import { ToastService } from '../../../common/services/toast.service';
import { ActivityLogResponse, ActivityLogSearchRequest } from '../../../common/models/activity-log.model';
import { BaseSearchRequest } from '../../../common/models/base-search.model';

import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import {
    TableColumn,
    TableRow
} from '../../../common/models/front-end/table/table-column.model';

type ActivityView = 'activity' | 'inventory';

interface ActivityLogFilter {
    keyword: string;
    fromDate: string;
    toDate: string;
}

const ACTION_TEXT: Record<string, string> = {
    CREATE_STORE: 'Tạo cửa hàng',
    UPDATE_STORE: 'Cập nhật cửa hàng',
    DELETE_STORE: 'Xoá cửa hàng',
    APPROVE_STORE: 'Duyệt cửa hàng',
    REJECT_STORE: 'Từ chối cửa hàng',
    HIDE_STORE: 'Ẩn cửa hàng',
    SHOW_STORE: 'Hiển thị lại cửa hàng',
    REQUEST_REOPEN_STORE: 'Gửi yêu cầu mở lại cửa hàng',
    CREATE_CATEGORY: 'Tạo danh mục',
    UPDATE_CATEGORY: 'Cập nhật danh mục',
    DELETE_CATEGORY: 'Xoá danh mục',
    CREATE_FOOD: 'Thêm món',
    UPDATE_FOOD: 'Cập nhật món',
    DELETE_FOOD: 'Xoá món',
    CREATE_PROMOTION: 'Tạo khuyến mãi',
    UPDATE_PROMOTION: 'Cập nhật khuyến mãi',
    PAUSE_PROMOTION: 'Tạm dừng khuyến mãi',
    RESUME_PROMOTION: 'Tiếp tục khuyến mãi',
    CANCEL_PROMOTION: 'Huỷ khuyến mãi',
    DELETE_PROMOTION: 'Xoá khuyến mãi',
    CONFIRM_PAYMENT: 'Xác nhận thanh toán',
    CANCEL_ORDER: 'Huỷ đơn hàng',
    OPEN_CUSTOMER_DEBT: 'Ghi nợ khách phải trả',
    RESOLVE_CUSTOMER_DEBT: 'Xoá nợ khách phải trả',
    VOID_CUSTOMER_DEBT: 'Huỷ nợ khách phải trả',
    RESOLVE_STORE_DEBT: 'Xử lý nợ phải trả khách',
    CHARGE_CUSTOMER_WALLET: 'Trừ ví đơn đặt hộ',
    CREATE_PAYMENT_VOUCHER: 'Tạo phiếu chi',
    CANCEL_PAYMENT_VOUCHER: 'Huỷ phiếu chi',
    SETTLE_STORE_BALANCE: 'Admin quyết toán',
    COLLECT_STORE_BALANCE: 'Admin thu tiền',
    IMPORT_STOCK: 'Nhập hàng',
    STOCKTAKE: 'Kiểm kho',
    CREATE_SUPPLIER: 'Thêm nhà cung cấp',
    UPDATE_SUPPLIER: 'Cập nhật nhà cung cấp',
    DELETE_SUPPLIER: 'Xoá nhà cung cấp',
    CREATE_STAFF: 'Thêm nhân viên',
    UPDATE_STAFF: 'Cập nhật nhân viên',
    DELETE_STAFF: 'Xoá nhân viên',
    CREATE_ROLE: 'Thêm vai trò',
    UPDATE_ROLE: 'Cập nhật vai trò',
    DELETE_ROLE: 'Xoá vai trò',
    CREATE_ORDER_LINK: 'Tạo link đặt món',
    PAUSE_ORDER_LINK: 'Tạm dừng link đặt món',
    RESUME_ORDER_LINK: 'Tiếp tục link đặt món',
    END_ORDER_LINK: 'Kết thúc link đặt món',
    EXPIRE_ORDER_LINK: 'Link đặt món hết hạn'
};

/** Màu badge theo nhóm hành động (dùng lại các giá trị màu có sẵn của bảng): tạo/tiếp tục = xanh lá, cập nhật = xanh dương, tạm dừng = vàng, xoá/huỷ = đỏ. */
function getActionTone(action: string): string {
    if (action === 'PAUSE_ORDER_LINK' || action === 'HIDE_STORE' || action === 'REQUEST_REOPEN_STORE') return 'PAUSED';
    if (action === 'SHOW_STORE') return 'ACTIVE';
    if (action === 'END_ORDER_LINK' || action === 'EXPIRE_ORDER_LINK') return 'ENDED';
    if (action.startsWith('CREATE_') || action.startsWith('RESUME_') || action === 'CONFIRM_PAYMENT' || action === 'IMPORT_STOCK' || action === 'APPROVE_STORE') return 'ACTIVE';
    if (action.startsWith('UPDATE_') || action === 'STOCKTAKE') return 'SCHEDULED';
    if (action === 'PAUSE_PROMOTION') return 'PAUSED';
    if (action.startsWith('DELETE_') || action.startsWith('CANCEL_') || action === 'REJECT_STORE') return 'ENDED';
    return 'DRAFT';
}

@Component({
    selector: 'app-page-agent-activity-logs',
    imports: [
        AppTableComponent,
        FilterComponent,
        LucideAngularModule,
        InventoryTransactionsComponent
    ],
    templateUrl: './agent-activity-logs.html'
})
export class PageAgentActivityLogsComponent {
    private readonly activityLogService = inject(ActivityLogService);
    private readonly toastService = inject(ToastService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);

    readonly views: { key: ActivityView; label: string; icon: string }[] = [
        { key: 'activity', label: 'Hoạt động', icon: 'history' },
        { key: 'inventory', label: 'Biến động kho', icon: 'warehouse' }
    ];

    view = signal<ActivityView>('activity');

    logs = signal<ActivityLogResponse[]>([]);
    loading = signal(false);

    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);

    asc = signal(false);

    filter = signal<ActivityLogFilter>({
        keyword: '',
        fromDate: '',
        toDate: ''
    });

    filterFields: FilterField[] = [
        {
            key: 'keyword',
            label: 'Tìm kiếm',
            type: 'text',
            placeholder: 'Nội dung hoặc người thực hiện'
        },
        { key: 'fromDate', toKey: 'toDate', label: 'Thời gian', type: 'dateRange', placeholder: 'Tất cả thời gian' }
    ];

    columns: TableColumn[] = [
        {
            key: 'createdAt',
            label: 'Thời gian',
            width: '180px',
            type: 'date',
            sortable: true
        },
        {
            key: 'actorName',
            label: 'Người thực hiện',
            width: '200px'
        },
        {
            key: 'actionText',
            label: 'Hành động',
            width: '200px',
            align: 'center',
            type: 'badge'
        },
        {
            key: 'description',
            label: 'Mô tả'
        }
    ];

    constructor() {
        this.route.queryParamMap
            .pipe(takeUntilDestroyed())
            .subscribe(params => this.view.set(params.get('tab') === 'inventory' ? 'inventory' : 'activity'));

        this.loadLogs();
    }

    switchView(view: ActivityView): void {
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { tab: view === 'inventory' ? 'inventory' : null },
            queryParamsHandling: 'merge'
        });
    }

    rows(): TableRow[] {
        return this.logs().map(log => ({
            id: log.id,
            createdAt: log.createdAt,
            actorName: log.actorName || '—',
            actionText: {
                text: ACTION_TEXT[log.action] ?? log.action,
                value: getActionTone(log.action)
            },
            description: log.description
        }));
    }

    loadLogs(): void {
        this.loading.set(true);

        const filter = this.filter();

        const request: BaseSearchRequest<ActivityLogSearchRequest> = {
            page: this.page(),
            pageSize: this.pageSize(),
            sortBy: 'createdAt',
            asc: this.asc(),
            searchParams: {
                keyword: filter.keyword || null,
                fromDate: filter.fromDate || null,
                toDate: filter.toDate || null
            }
        };

        this.activityLogService.searchStoreLogs(request).subscribe({
            next: response => {
                this.loading.set(false);
                this.logs.set(response.items ?? []);
                this.totalPages.set(response.totalPages);
                this.totalRecords.set(response.totalRecords);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được lịch sử hoạt động');
            }
        });
    }

    onRowClick(row: TableRow): void {
        const log = this.logs().find(x => x.id === Number(row.id));
        const link = log ? getActivityLink(log) : null;

        if (link) {
            this.router.navigate([link.url], link.queryParams ? { queryParams: link.queryParams } : {});
        }
    }

    onFilterChange(value: ActivityLogFilter): void {
        this.filter.set(value);
        this.page.set(1);
        this.loadLogs();
    }

    onPageChange(page: number): void {
        this.page.set(page);
        this.loadLogs();
    }

    onPageSizeChange(size: number): void {
        this.pageSize.set(size);
        this.page.set(1);
        this.loadLogs();
    }

    onSortChange(): void {
        this.asc.set(!this.asc());
        this.page.set(1);
        this.loadLogs();
    }
}
