export interface StoreNotificationResponse {
    id: number;
    /** NEW_ORDER | LOW_STOCK | OUT_OF_STOCK. */
    type: string;
    orderId: number | null;
    orderCode: string | null;
    storeRefCode: string;
    customerName: string | null;
    totalAmount: number | null;
    storeFoodId?: number | null;
    foodName?: string | null;
    quantity?: number | null;
    isRead: boolean;
    createdAt: string;
}

export interface StoreNotificationListResponse {
    items: StoreNotificationResponse[];
    /** Tổng số thông báo chưa đọc của cửa hàng (không chỉ trong trang đang lấy). */
    unreadCount: number;
    orderUnreadCount?: number;
    stockUnreadCount?: number;
    totalRecords: number;
}

export type StoreNotificationGroup = 'order' | 'stock';

export interface StockAlertNotification {
    storeRefCode: string;
    type: 'LOW_STOCK' | 'OUT_OF_STOCK';
    storeFoodId: number;
    foodName: string;
    quantity: number;
    createdAt: string;
}
