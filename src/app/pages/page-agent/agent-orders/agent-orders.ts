import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { AppTableComponent } from '../../../shared/component/table/table';
import { FilterComponent } from '../../../shared/component/filter/filter';
import { ToastService } from '../../../common/services/toast.service';
import { OrderService } from '../../../common/services/order.service';
import { ProfileService } from '../../../common/services/profile.service';
import { RealtimeService } from '../../../common/services/realtime.service';
import { FilterField } from '../../../common/models/front-end/filter/filter-field.model';
import {
    TableAction,
    TableColumn,
    TableRow
} from '../../../common/models/front-end/table/table-column.model';
import {
    OrderResponse,
    OrderSearchRequest,
    UpdatePaymentStatusRequest
} from '../../../common/models/order.model';
import { buildOrdersInvoiceDocument, buildOrdersSummaryDocument, buildOrdersSummaryText, downloadOrdersInvoicePdf } from '../../../common/utils/order-invoice';
import { getOrderDisplayStatus, ORDER_DISPLAY_STATUS_OPTIONS, ORDER_DISPLAY_STATUS_TEXT } from '../../../common/utils/order-status';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { BaseSearchRequest } from '../../../common/models/base-search.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { ORDER_SOURCE_OPTIONS, ORDER_SOURCE_TEXT, OrderSource, OrderStatus } from '../../../common/enums/order.enum';
import { getFullDeliveryAddress } from '../../../common/utils/delivery-address';
import { PopUpCancelOrderComponent } from './pop-up-cancel-order/pop-up-cancel-order';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';
import { exportExcel, excelFileName } from '../../../common/utils/excel-export';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

const toDateValue = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

interface OrderFilter {
    status: string;
    orderSource: string;
    promotionType: string;
    promotionKeyword: string;
    fromDate: string;
    toDate: string;
    keyword: string;
}

@Component({
    selector: 'app-page-agent-orders',
    imports: [CanDirective, TooltipDirective, 
        AppTableComponent,
        FilterComponent,
        PopUpCancelOrderComponent
    ],
    templateUrl: './agent-orders.html'
})
export class PageAgentOrdersComponent {
    private readonly authService = inject(AuthService);
    readonly isExporting = signal(false);
    private readonly orderService = inject(OrderService);
    private readonly profileService = inject(ProfileService);
    private readonly toastService = inject(ToastService);
    private readonly sanitizer = inject(DomSanitizer);
    private readonly realtimeService = inject(RealtimeService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);

    orders = signal<OrderResponse[]>([]);
    selectedOrderIds = signal<number[]>([]);
    storeRefCode = signal<string | null>(null);
    readonly isInvoicePreviewOpen = signal(false);
    readonly invoicePreviewUrl = signal<SafeResourceUrl | null>(null);
    readonly invoiceMode = signal<'orders' | 'summary'>('orders');

    private invoiceOrders: OrderResponse[] = [];
    private invoiceObjectUrl: string | null = null;

    page = signal(1);
    newOrderCount = signal(0);
    pageSize = signal(20);
    totalPages = signal(1);
    totalRecords = signal(0);
    loading = signal(false);
    isSubmitting = signal(false);
    readonly cancelOrderId = signal<number | null>(null);

    selectedOrders = computed(() => {
        const ids = this.selectedOrderIds();

        return this.orders().filter(order => ids.includes(order.id));
    });

    canBulkConfirmPayment = computed(() => this.selectedOrders().length > 0 && this.selectedOrders().every(o => this.canConfirmPayment(o)));

    sortBy = signal('');
    asc = signal(false);
    filter = signal<OrderFilter>({
        status: '',
        orderSource: '',
        promotionType: '',
        promotionKeyword: '',
        fromDate: toDateValue(new Date(Date.now() - 6 * 86400000)),
        toDate: toDateValue(new Date()),
        keyword: ''
    });

    columns: TableColumn[] = [
        {
            key: 'selected',
            label: '',
            width: '60px',
            align: 'center',
            type: 'checkbox'
        },
        {
            key: 'orderCode',
            label: 'Mã đơn hàng',
            width: '200px',
            align: 'left'
        },
        {
            key: 'customerName',
            label: 'Tên khách hàng',
            width: '180px',
            align: 'left'
        },
        {
            key: 'deliveryAddress',
            label: 'Địa chỉ giao',
            width: '240px'
        },
        {
            key: 'createdAt',
            label: 'Ngày tạo',
            width: '180px',
            align: 'right',
            sortable: true
        },
        {
            key: 'totalAmount',
            label: 'Tổng tiền',
            width: '140px',
            align: 'right',
            sortable: true
        },
        {
            key: 'promotionNames',
            label: 'Khuyến mãi',
            width: '160px'
        },
        {
            key: 'note',
            label: 'Ghi chú',
            width: '220px'
        },
        {
            key: 'statusText',
            label: 'Trạng thái',
            width: '160px',
            align: 'center',
            type: 'badge'
        },
        {
            key: 'orderSourceText',
            label: 'Nguồn đơn',
            width: '180px',
            align: 'center',
            type: 'badge'
        },
        {
            key: 'actions',
            label: 'Thao tác',
            width: '100px',
            align: 'center',
            type: 'actions'
        }
    ];

    filterFields: FilterField[] = [
        {
            key: 'keyword',
            label: 'Tìm kiếm',
            type: 'text',
            placeholder: 'Tìm kiếm ...'
        },
        {
            key: 'fromDate',
            toKey: 'toDate',
            label: 'Thời gian',
            type: 'dateRange',
            placeholder: 'Tất cả thời gian'
        },
        {
            key: 'status',
            label: 'Trạng thái',
            type: 'select',
            placeholder: 'Tất cả trạng thái',
            options: ORDER_DISPLAY_STATUS_OPTIONS
        },
        {
            key: 'orderSource',
            label: 'Nguồn đơn',
            type: 'select',
            placeholder: 'Tất cả nguồn đơn',
            options: ORDER_SOURCE_OPTIONS
        },
        {
            key: 'promotionType',
            label: 'Loại khuyến mãi',
            type: 'select',
            placeholder: 'Tất cả loại KM',
            advanced: true,
            options: [
                { label: 'Đồng giá', value: 'FIXED_PRICE' },
                { label: 'Giảm giá sản phẩm', value: 'PRODUCT_DISCOUNT' },
                { label: 'Mua X tặng Y', value: 'BUY_X_GET_Y' },
                { label: 'Không có khuyến mãi', value: 'NONE' }
            ]
        },
        {
            key: 'promotionKeyword',
            label: 'Tên / mã khuyến mãi',
            type: 'text',
            placeholder: 'Tên / mã khuyến mãi ...',
            advanced: true
        }
    ];

    constructor() {
        const status = this.route.snapshot.queryParamMap.get('status');
        if (status && ORDER_DISPLAY_STATUS_OPTIONS.some(x => x.value === status)) {
            this.filter.update(f => ({ ...f, status }));
        }

        const keyword = this.route.snapshot.queryParamMap.get('keyword');
        if (keyword) {
            this.filter.update(f => ({ ...f, keyword, fromDate: '', toDate: '' }));
        }

        this.loadMyStore();

        this.realtimeService.newOrder$
            .pipe(takeUntilDestroyed())
            .subscribe(notification => {
                if (notification.storeRefCode !== this.storeRefCode()) {
                    return;
                }

                this.toastService.success(`Đơn hàng mới: ${notification.orderCode}`);

                if (this.page() === 1) {
                    this.loadOrders();
                } else {
                    this.newOrderCount.update(count => count + 1);
                }
            });

        this.realtimeService.storeOrderStatusChanged$
            .pipe(debounceTime(300), takeUntilDestroyed())
            .subscribe(() => this.loadOrders());

        this.realtimeService.orderPaid$
            .pipe(takeUntilDestroyed())
            .subscribe(notification => {
                this.toastService.success(`Đơn ${notification.orderCode} đã nhận đủ tiền chuyển khoản`);
                this.loadOrders();
            });
    }

    rows(): TableRow[] {
        return this.orders().map(order => ({
            selected: this.isSelected(order.id),
            id: order.id,
            orderCode: order.orderCode,
            refCode: order.refCode,
            customerName: order.customerName,
            orderSourceText: {
                text: ORDER_SOURCE_TEXT[order.orderSource] ?? order.orderSource,
                value: order.orderSource
            },
            deliveryAddress: getFullDeliveryAddress(order),
            storeRefCode: order.storeRefCode,
            totalAmount: this.formatCurrency(order.totalAmount),
            promotionNames: this.getPromotionNames(order),
            statusText: {
                text: ORDER_DISPLAY_STATUS_TEXT[getOrderDisplayStatus(order)],
                value: getOrderDisplayStatus(order)
            },
            note: order.note ?? '',
            createdAt: this.formatDate(order.createdAt)
        }));
    }

    loadMyStore(): void {
        this.loading.set(true);

        this.profileService.getMyProfile().subscribe({
            next: response => {
                if (!response.isSuccess || !response.data?.store?.refCode) {
                    this.loading.set(false);
                    this.toastService.error('Không tìm thấy cửa hàng của đại lý');
                    return;
                }

                this.storeRefCode.set(response.data.store.refCode);
                this.loadOrders();
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được thông tin đại lý');
            }
        });
    }

    loadOrders(): void {
        if (this.page() === 1) this.newOrderCount.set(0);
        const refCode = this.storeRefCode();

        if (!refCode) {
            this.loading.set(false);
            return;
        }

        this.loading.set(true);

        const request: BaseSearchRequest<OrderSearchRequest> = {
            page: this.page(),
            pageSize: this.pageSize(),
            sortBy: this.sortBy() || null,
            asc: this.asc(),
            searchParams: {
                storeRefCode: refCode,
                keyword: this.filter().keyword || null,
                status: this.filter().status || null,
                excludeCancelled: !this.filter().status,
                orderSource: (this.filter().orderSource as OrderSource) || null,
                promotionType: this.filter().promotionType || null,
                promotionKeyword: this.filter().promotionKeyword || null,
                fromDate: this.filter().fromDate || null,
                toDate: this.filter().toDate || null
            }
        };

        this.orderService.getByStoreRefCode(request).subscribe({
            next: response => {
                this.orders.set(response.items);
                this.totalPages.set(response.totalPages);
                this.totalRecords.set(response.totalRecords);
                this.selectedOrderIds.set([]);
                this.loading.set(false);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được danh sách đơn hàng');
            }
        });
    }

    openDetail(row: TableRow): void {
        const id = Number(row['id']);

        if (!id) {
            return;
        }

        this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_ORDERS, id]);
    }

    /** Xem trước hoá đơn của các đơn đã chọn — hoá đơn dựng ngay ở FE từ dữ liệu đơn đang có (không gọi BE). */
    previewInvoiceSelected(mode: 'orders' | 'summary' = 'orders'): void {
        const orders = this.selectedOrders();

        if (orders.length === 0) return;

        this.clearInvoiceObjectUrl();

        this.invoiceMode.set(mode);
        this.invoiceOrders = orders;
        const html = mode === 'summary' ? buildOrdersSummaryDocument(orders) : buildOrdersInvoiceDocument(orders);
        this.invoiceObjectUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));

        this.invoicePreviewUrl.set(
            this.sanitizer.bypassSecurityTrustResourceUrl(this.invoiceObjectUrl)
        );

        this.isInvoicePreviewOpen.set(true);
    }

    copySummary(): void {
        navigator.clipboard.writeText(buildOrdersSummaryText(this.invoiceOrders))
            .then(() => this.toastService.success('Đã copy tổng hợp món'))
            .catch(() => this.toastService.error('Không copy được, vui lòng thử lại'));
    }

    downloadInvoiceSelected(): void {
        this.downloadInvoice(this.selectedOrders());
    }

    downloadCurrentPreviewInvoice(): void {
        this.downloadInvoice(this.invoiceOrders);
    }

    private downloadInvoice(orders: OrderResponse[]): void {
        if (orders.length === 0) return;

        this.isSubmitting.set(true);

        downloadOrdersInvoicePdf(orders)
            .catch(error => {
                console.error('Xuất hoá đơn PDF thất bại', error);
                this.toastService.error('Không tạo được file hoá đơn');
            })
            .finally(() => this.isSubmitting.set(false));
    }

    printCurrentPreviewInvoice(): void {
        if (!this.invoiceObjectUrl) return;

        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.src = this.invoiceObjectUrl;

        document.body.appendChild(iframe);

        iframe.onload = () => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();

            setTimeout(() => {
                document.body.removeChild(iframe);
            }, 1000);
        };
    }

    closeInvoicePreview(): void {
        this.isInvoicePreviewOpen.set(false);
        this.invoicePreviewUrl.set(null);
        this.invoiceOrders = [];
        this.clearInvoiceObjectUrl();
    }

    private clearInvoiceObjectUrl(): void {
        if (this.invoiceObjectUrl) {
            URL.revokeObjectURL(this.invoiceObjectUrl);
            this.invoiceObjectUrl = null;
        }
    }

    toggleSelected(row: TableRow, checked: boolean): void {
        const id = Number(row['id']);

        if (!id || (checked && this.isRowCheckDisabled(row))) {
            return;
        }

        if (checked) {
            this.selectedOrderIds.set([
                ...new Set([...this.selectedOrderIds(), id])
            ]);
            return;
        }

        this.selectedOrderIds.set(
            this.selectedOrderIds().filter(selectedId => selectedId !== id)
        );
    }

    toggleAllSelected(checked: boolean): void {
        if (!checked) {
            this.selectedOrderIds.set([]);
            return;
        }

        // "Chọn tất cả" chỉ tick các đơn đang chờ thanh toán; đơn đã thanh toán / đã huỷ bỏ qua.
        const ids = this.rows()
            .filter(row => this.isSelectableRow(row))
            .map(row => Number(row['id']))
            .filter(id => !!id);

        this.selectedOrderIds.set(ids);
    }

    /** Đơn đã huỷ bị khoá hẳn checkbox (không tick được). Đơn đã thanh toán vẫn tick riêng được, chỉ không bị "chọn tất cả" chọn vào. */
    readonly isRowCheckDisabled = (row: TableRow): boolean => {
        const order = this.orders().find(x => x.id === Number(row['id']));

        return !order || order.orderStatus === OrderStatus.Cancelled;
    };

    readonly isSelectableRow = (row: TableRow): boolean => {
        const order = this.orders().find(x => x.id === Number(row['id']));

        return !!order && this.canConfirmPayment(order);
    };

    /** Menu thao tác của từng dòng: Xem chi tiết (luôn có) và Huỷ đơn (nếu còn huỷ được). Xác nhận thanh toán ở nút phía trên. */
    readonly rowActions = (row: TableRow): TableAction[] => {
        const order = this.orders().find(x => x.id === Number(row['id']));

        if (!order) {
            return [];
        }

        const actions: TableAction[] = !this.authService.can('order.detail') ? [] : [
            {
                key: 'DETAIL',
                label: 'Xem chi tiết',
                icon: [
                    'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
                    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
                ]
            }
        ];

        if (this.canCancel(order) && this.authService.can('order.cancel')) {
            actions.push({
                key: 'CANCEL',
                label: 'Huỷ đơn hàng',
                tone: 'danger',
                icon: [
                    'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z',
                    'm15 9-6 6',
                    'm9 9 6 6'
                ]
            });
        }

        return actions;
    };

    onRowAction(event: { row: TableRow; action: string }): void {
        if (event.action === 'DETAIL') {
            this.openDetail(event.row);
            return;
        }

        const order = this.orders().find(x => x.id === Number(event.row['id']));

        if (!order || event.action !== 'CANCEL') {
            return;
        }

        this.cancelOrderId.set(order.id);
    }

    onOrderCancelled(): void {
        this.cancelOrderId.set(null);
        this.loadOrders();
    }

    /** Xác nhận thanh toán các đơn đã chọn — chạy ngay, không hỏi lại. */
    confirmPaymentSelected(): void {
        this.bulkUpdatePayment(this.selectedOrders().map(order => order.id), {
            newStatus: OrderStatus.Paid,
            changedNote: 'Đại lý xác nhận đã thanh toán'
        });
    }

    private bulkUpdatePayment(ids: number[], request: UpdatePaymentStatusRequest): void {
        if (!ids.length) {
            return;
        }

        this.isSubmitting.set(true);

        let completed = 0;
        let failed = 0;

        ids.forEach(id => {
            this.orderService.updatePaymentStatus(id, request).subscribe({
                next: response => {
                    completed++;

                    if (!response.isSuccess) {
                        failed++;
                    }

                    this.finishBulkUpdate(completed, failed, ids.length);
                },
                error: () => {
                    completed++;
                    failed++;
                    this.finishBulkUpdate(completed, failed, ids.length);
                }
            });
        });
    }

    private finishBulkUpdate(completed: number, failed: number, total: number): void {
        if (completed < total) {
            return;
        }

        this.isSubmitting.set(false);
        this.selectedOrderIds.set([]);

        if (failed) {
            this.toastService.error(`Có ${failed} đơn cập nhật thất bại`);
        } else {
            this.toastService.success('Cập nhật đơn hàng thành công');
        }

        this.loadOrders();
    }

    canConfirmPayment(order: OrderResponse): boolean {
        return order.orderStatus === OrderStatus.Unpaid;
    }

    canCancel(order: OrderResponse): boolean {
        return order.orderStatus === OrderStatus.Unpaid || order.orderStatus === OrderStatus.Paid;
    }

    private isSelected(orderId: number): boolean {
        return this.selectedOrderIds().includes(orderId);
    }

    onPageSizeChange(size: number): void {
        this.pageSize.set(size);
        this.page.set(1);
        this.selectedOrderIds.set([]);
        this.loadOrders();
    }

    showNewOrders(): void {
        this.onPageChange(1);
    }

    onPageChange(page: number): void {
        this.page.set(page);
        this.selectedOrderIds.set([]);
        this.loadOrders();
    }

    onFilterChange(value: OrderFilter): void {
        this.filter.set(value);
        this.page.set(1);
        this.selectedOrderIds.set([]);
        this.loadOrders();
    }

    onSortChange(key: string): void {
        if (this.sortBy() === key) {
            this.asc.set(!this.asc());
        } else {
            this.sortBy.set(key);
            this.asc.set(true);
        }

        this.page.set(1);
        this.selectedOrderIds.set([]);
        this.loadOrders();
    }

    private formatCurrency(value: number): string {
        return `${value.toLocaleString('vi-VN')}đ`;
    }

    /** Tên các chương trình khuyến mãi đã áp dụng cho đơn (gộp theo từng món, không lặp lại). */
    private getPromotionNames(order: OrderResponse): string {
        const names = new Set(
            order.items
                .map(item => item.promotionName)
                .filter((name): name is string => !!name)
        );

        return [...names].join(', ');
    }

    private formatDate(value: string): string {
        return new Date(value).toLocaleString('vi-VN');
    }

    exportToExcel(): void {
        this.isExporting.set(true);
        this.orderService.getByStoreRefCode({
            page: 1, pageSize: 5000, sortBy: this.sortBy() || null, asc: this.asc(),
            searchParams: {
                storeRefCode: this.storeRefCode(),
                keyword: this.filter().keyword || null,
                status: this.filter().status || null,
                excludeCancelled: !this.filter().status,
                orderSource: (this.filter().orderSource as OrderSource) || null,
                promotionType: this.filter().promotionType || null,
                promotionKeyword: this.filter().promotionKeyword || null,
                fromDate: this.filter().fromDate || null,
                toDate: this.filter().toDate || null
            }
        }).subscribe({
            next: response => {
                const items: OrderResponse[] = response.items ?? [];
                if (!items.length) {
                    this.isExporting.set(false);
                    this.toastService.error('Không có dữ liệu để xuất');
                    return;
                }
                exportExcel<OrderResponse>('Danh sách đơn hàng', excelFileName('DonHang', items.length), [
                    { header: 'Mã đơn', width: 24, value: x => x.orderCode },
                    { header: 'Thời gian', width: 18, value: x => x.createdAt, format: 'datetime' },
                    { header: 'Khách hàng', width: 22, value: x => x.customerName },
                    { header: 'Nguồn', width: 14, value: x => ORDER_SOURCE_TEXT[x.orderSource] ?? x.orderSource },
                    { header: 'Món', width: 40, value: x => x.items.map(i => `${i.quantity}x ${i.foodName}`).join(', ') },
                    { header: 'Tổng tiền', width: 14, value: x => x.totalAmount, format: 'money' },
                    { header: 'Khuyến mãi', width: 22, value: x => this.getPromotionNames(x) },
                    { header: 'Ghi chú', width: 26, value: x => x.note },
                    { header: 'Địa chỉ giao', width: 30, value: x => getFullDeliveryAddress(x) },
                    { header: 'Trạng thái', width: 16, value: x => ORDER_DISPLAY_STATUS_TEXT[getOrderDisplayStatus(x)], align: 'center' }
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