import { OrderSource, OrderStatus, OrderType } from '../enums/order.enum';

export interface CustomerListItem {
    refCode: string;
    customerName: string;
    phoneNumber: string | null;
    email: string | null;
    avatarUrl: string | null;
    isGuest: boolean;
    totalOrders: number;
    totalSpent: number;
    lastOrderAt: string | null;
    walletBalance: number;
    loyaltyPoints: number;
    storeRefCode: string;
    storeName: string;
}

export interface CustomerSearchRequest {
    keyword?: string | null;
    storeRefCode?: string | null;
    isGuest?: boolean | null;
    fromDate?: string | null;
    toDate?: string | null;
}

export interface CustomerRecentOrder {
    id: number;
    orderCode: string;
    totalAmount: number;
    orderStatus: OrderStatus;
    orderType: OrderType;
    orderSource: OrderSource;
    note: string | null;
    createdAt: string;
}

export interface CustomerDetail {
    refCode: string;
    customerCode: string | null;
    customerName: string;
    phoneNumber: string | null;
    email: string | null;
    avatarUrl: string | null;
    gender: string | null;
    dateOfBirth: string | null;
    address: string | null;
    isGuest: boolean;
    totalOrders: number;
    paidOrders: number;
    cancelledOrders: number;
    totalSpent: number;
    firstOrderAt: string | null;
    lastOrderAt: string | null;
    loyaltyPoints: number;
    recentOrders: CustomerRecentOrder[];
}

export interface WalletChargeOrder {
    id: number;
    orderCode: string;
    totalAmount: number;
    paymentMethod: string;
    note: string | null;
    createdAt: string;
    items: string[];
}

export interface WalletChargeInfo {
    walletBalance: number;
    refundedRemaining: number;
    maxAmount: number;
    orders: WalletChargeOrder[];
}
