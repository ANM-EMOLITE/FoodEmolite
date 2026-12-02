import { OrderStatus } from '../enums/order.enum';

/** Trạng thái hiển thị của đơn — giờ trùng hẳn với OrderStatus (BE đã gộp thanh toán + huỷ vào 1 cột). */
export type OrderDisplayStatus = `${OrderStatus}`;

export const ORDER_DISPLAY_STATUS_TEXT: Record<OrderDisplayStatus, string> = {
    UNPAID: 'Chưa thanh toán',
    PAID: 'Đã thanh toán',
    CANCELLED: 'Đã huỷ',
    REFUNDED: 'Đã hoàn'
};

export const ORDER_DISPLAY_STATUS_OPTIONS = (Object.keys(ORDER_DISPLAY_STATUS_TEXT) as OrderDisplayStatus[]).map(value => ({
    label: ORDER_DISPLAY_STATUS_TEXT[value],
    value
}));

export function getOrderDisplayStatus(order: { orderStatus: OrderStatus }): OrderDisplayStatus {
    return order.orderStatus;
}

/** Badge sáng (nền nhạt + viền) dùng ở trang lịch sử của khách. */
export function getOrderDisplayStatusBadgeClass(status: OrderDisplayStatus): string {
    switch (status) {
        case 'PAID':
            return 'bg-emerald-100 text-emerald-700';
        case 'CANCELLED':
            return 'bg-red-100 text-red-700';
        case 'REFUNDED':
            return 'bg-violet-100 text-violet-700';
        default:
            return 'bg-orange-100 text-orange-700';
    }
}
