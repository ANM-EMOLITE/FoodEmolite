import { StorePaymentInfoResponse } from './profile.model';
import { StoreFoodResponse } from './store-food.model';

export interface CustomerChatRequest {
    storeRefCode: string;
    message: string;
    conversationId: string | null;
    deviceId: string | null;
    cart: ChatCart;
}

export interface ChatCart {
    items: string[];
    totalAmount: number;
    hasPayLaterItem: boolean;
}

export type ChatPage = 'CHECKOUT' | 'HISTORY' | 'DELIVERY_INFO' | 'WALLET' | 'LOGIN';

export interface ChatCartItem {
    food: StoreFoodResponse;
    quantity: number;
    optionIds: number[];
}

export interface ChatPayment {
    orderCode: string;
    createdAt: string;
    items: string[];
    paymentInfo: StorePaymentInfoResponse;
}

export interface CustomerChatResponse {
    conversationId: string;
    /** Chữ cần nhấn mạnh nằm giữa hai cặp dấu **. */
    reply: string;
    cartItems: ChatCartItem[];
    payments: ChatPayment[];
    pages: ChatPage[];
}
