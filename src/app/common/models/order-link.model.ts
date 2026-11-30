export type OrderLinkStatus = 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'ENDED';

export interface OrderLinkResponse {
    id: number;
    code: string;
    name: string | null;
    status: OrderLinkStatus;
    durationMinutes: number;
    createdAt: string;
    expiresAt: string;
    pausedAt: string | null;
    endedAt: string | null;
    endedAutomatically: boolean;
    createdByName: string | null;
    orderCount: number;
}

export interface OrderLinkSearchRequest {
    status?: OrderLinkStatus | null;
}

export interface CreateOrderLinkRequest {
    name?: string | null;
    durationMinutes: number;
}

export interface OrderLinkLog {
    action: string;
    actorType: string;
    actorName: string | null;
    description: string;
    createdAt: string;
}

export interface ResolveOrderLinkResponse {
    code: string;
    storeRefCode: string;
    storeName: string | null;
    status: OrderLinkStatus;
    expiresAt: string;
}

export interface OrderLinkStatusChangedNotification {
    id: number;
    code: string;
    storeRefCode: string;
    status: OrderLinkStatus;
    expiresAt: string;
}
