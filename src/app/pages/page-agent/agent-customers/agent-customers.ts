import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { CustomerService } from '../../../common/services/customer.service';
import { ToastService } from '../../../common/services/toast.service';
import { CustomerListItem } from '../../../common/models/customer.model';
import { CustomerSearchRequest } from '../../../common/models/customer.model';
import { BaseSearchRequest } from '../../../common/models/base-search.model';

import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { DEFAULT_AVATAR } from '../../../common/constants/mascot';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import {
    TableColumn,
    TableRow
} from '../../../common/models/front-end/table/table-column.model';
import { exportExcel, excelFileName } from '../../../common/utils/excel-export';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

interface CustomerFilter {
    keyword: string;
    type: string;
    lastOrderDate: string;
}

@Component({
    selector: 'app-page-agent-customers',
    imports: [
        CanDirective,
        AppTableComponent,
        FilterComponent
    ],
    templateUrl: './agent-customers.html'
})
export class PageAgentCustomersComponent {
    readonly authService = inject(AuthService);
    readonly isExporting = signal(false);
    private readonly customerService = inject(CustomerService);
    private readonly toastService = inject(ToastService);
    private readonly router = inject(Router);

    customers = signal<CustomerListItem[]>([]);
    loading = signal(false);

    page = signal(1);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);

    sortBy = signal('');
    asc = signal(false);

    filter = signal<CustomerFilter>({ keyword: '', type: '', lastOrderDate: '' });

    filterFields: FilterField[] = [
        {
            key: 'keyword',
            label: 'Tìm kiếm',
            type: 'text',
            placeholder: 'Tên, SĐT hoặc email'
        },
        {
            key: 'type',
            label: 'Loại khách hàng',
            type: 'select',
            placeholder: 'Tất cả',
            options: [
                { label: 'Thành viên', value: 'MEMBER' },
                { label: 'Vãng lai', value: 'GUEST' }
            ]
        },
        { key: 'lastOrderDate', label: 'Mua gần nhất', type: 'date', placeholder: 'Chọn ngày' }
    ];

    columns: TableColumn[] = [
        {
            key: 'index',
            label: 'STT',
            width: '60px',
            align: 'center'
        },
        {
            key: 'avatarUrl',
            label: 'Ảnh',
            width: '70px',
            align: 'center',
            type: 'image',
            imageShape: 'circle'
        },
        {
            key: 'customerName',
            label: 'Tên khách hàng',
            width: '200px',
            sortable: true
        },
        {
            key: 'typeText',
            label: 'Loại khách hàng',
            width: '120px',
            align: 'center',
            type: 'badge'
        },
        {
            key: 'phoneNumber',
            label: 'Số điện thoại',
            width: '150px'
        },
        {
            key: 'email',
            label: 'Email',
            width: '200px'
        },
        {
            key: 'totalOrders',
            label: 'Tổng đơn',
            width: '110px',
            align: 'center',
            sortable: true
        },
        {
            key: 'totalSpent',
            label: 'Tổng chi tiêu',
            width: '160px',
            align: 'right',
            sortable: true
        },
        {
            key: 'walletBalance',
            label: 'Ví',
            width: '140px',
            align: 'right',
            sortable: true
        },
        {
            key: 'loyaltyPoints',
            label: 'Điểm',
            width: '100px',
            align: 'right',
            sortable: true
        },
        {
            key: 'lastOrderAt',
            label: 'Mua gần nhất',
            width: '180px',
            type: 'date',
            sortable: true
        }
    ];

    constructor() {
        this.loadCustomers();
    }

    rows(): TableRow[] {
        return this.customers().map((customer, index) => ({
            index: (this.page() - 1) * this.pageSize() + index + 1,
            refCode: customer.refCode,
            isGuest: customer.isGuest,
            avatarUrl: customer.avatarUrl || DEFAULT_AVATAR,
            customerName: customer.customerName,
            typeText: {
                text: customer.isGuest ? 'Vãng lai' : 'Thành viên',
                value: customer.isGuest ? 'GUEST' : 'MEMBER'
            },
            phoneNumber: customer.phoneNumber ?? '—',
            email: customer.email ?? '—',
            totalOrders: customer.totalOrders,
            totalSpent: this.formatCurrency(customer.totalSpent),
            walletBalance: this.formatCurrency(customer.walletBalance ?? 0),
            loyaltyPoints: (customer.loyaltyPoints ?? 0).toLocaleString('vi-VN'),
            lastOrderAt: customer.lastOrderAt
        }));
    }

    loadCustomers(): void {
        this.loading.set(true);

        const filter = this.filter();
        const request: BaseSearchRequest<CustomerSearchRequest> = {
            page: this.page(),
            pageSize: this.pageSize(),
            sortBy: this.sortBy() || null,
            asc: this.asc(),
            searchParams: {
                keyword: filter.keyword || null,
                isGuest: filter.type ? filter.type === 'GUEST' : null,
                fromDate: filter.lastOrderDate || null,
                toDate: filter.lastOrderDate || null
            }
        };

        this.customerService.searchAgentCustomers(request).subscribe({
            next: response => {
                this.loading.set(false);
                this.customers.set(response.items ?? []);
                this.totalPages.set(response.totalPages);
                this.totalRecords.set(response.totalRecords);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được danh sách khách hàng');
            }
        });
    }

    onFilterChange(value: CustomerFilter): void {
        this.filter.set(value);
        this.page.set(1);
        this.loadCustomers();
    }

    onPageSizeChange(size: number): void {
        this.pageSize.set(size);
        this.page.set(1);
        this.loadCustomers();
    }

    onPageChange(page: number): void {
        this.page.set(page);
        this.loadCustomers();
    }

    onSortChange(key: string): void {
        if (this.sortBy() === key) {
            this.asc.set(!this.asc());
        } else {
            this.sortBy.set(key);
            this.asc.set(true);
        }

        this.page.set(1);
        this.loadCustomers();
    }

    openDetail(row: TableRow): void {
        if (!row['refCode']) {
            return;
        }

        this.router.navigate(
            ['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_CUSTOMERS, row['refCode']],
            { queryParams: row['isGuest'] ? { guest: true } : {} }
        );
    }

    private formatCurrency(value: number): string {
        return `${value.toLocaleString('vi-VN')}đ`;
    }

    exportToExcel(): void {
        this.isExporting.set(true);
        this.customerService.searchAgentCustomers({
            page: 1, pageSize: 5000, sortBy: this.sortBy() || null, asc: this.asc(),
            searchParams: {
                keyword: this.filter().keyword || null,
                isGuest: this.filter().type ? this.filter().type === 'GUEST' : null,
                fromDate: this.filter().lastOrderDate || null,
                toDate: this.filter().lastOrderDate || null
            }
        }).subscribe({
            next: response => {
                const items: CustomerListItem[] = response.items ?? [];
                if (!items.length) {
                    this.isExporting.set(false);
                    this.toastService.error('Không có dữ liệu để xuất');
                    return;
                }
                exportExcel<CustomerListItem>('Danh sách khách hàng', excelFileName('KhachHang', items.length), [
                    { header: 'Tên khách', width: 26, value: x => x.customerName },
                    { header: 'Loại', width: 12, value: x => x.isGuest ? 'Vãng lai' : 'Thành viên', align: 'center' },
                    { header: 'Số điện thoại', width: 16, value: x => x.phoneNumber },
                    { header: 'Email', width: 26, value: x => x.email },
                    { header: 'Số đơn', width: 10, value: x => x.totalOrders, format: 'number' },
                    { header: 'Tổng chi tiêu', width: 16, value: x => x.totalSpent, format: 'money' },
                    { header: 'Số dư ví', width: 14, value: x => x.walletBalance ?? 0, format: 'money' },
                    { header: 'Điểm', width: 10, value: x => x.loyaltyPoints ?? 0, format: 'number' },
                    { header: 'Mua gần nhất', width: 18, value: x => x.lastOrderAt, format: 'datetime' }
                ], items)
                    .catch(() => this.toastService.error('Không xuất được file Excel'))
                    .finally(() => this.isExporting.set(false));
            },
            error: () => {
                this.isExporting.set(false);
                this.toastService.error('Không tải được dữ liệu để xuất Excel');
            }
        });
    }
}
