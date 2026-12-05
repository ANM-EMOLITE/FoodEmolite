export type CustomerNotificationType = 'ORDER_CREATED' | 'ORDER_CANCELLED';

export interface CustomerNotification {
    id: number;
    type: CustomerNotificationType;
    storeRefCode: string;
    storeName: string | null;
    orderId: number | null;
    orderCode: string | null;
    totalAmount: number | null;
    note: string | null;
    isRead: boolean;
    createdAt: string;
}

export interface CustomerNotificationList {
    items: CustomerNotification[];
    unreadCount: number;
    unreadCancelledCount: number;
    totalRecords: number;
}
