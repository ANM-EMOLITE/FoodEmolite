export type LoyaltyRewardType = 'FREE_ITEM' | 'BUY_X_GET_Y' | 'DISCOUNT';

export interface LoyaltySetting {
    isEnabled: boolean;
    orderPoints: number;
    reviewPoints: number;
    reviewImagePoints: number;
}

export interface LoyaltyRewardBase {
    id: number;
    name: string;
    rewardType: LoyaltyRewardType;
    pointsCost: number;
    discountAmount?: number | null;
    maxItemPrice?: number | null;
    buyQuantity?: number | null;
    getQuantity?: number | null;
    storeFoodIds: number[];
    storeFoodNames: string[];
}

export interface LoyaltyReward extends LoyaltyRewardBase {
    isActive: boolean;
}

export interface LoyaltyVoucher extends LoyaltyRewardBase {
    createdAt: string;
}

export interface SaveLoyaltyRewardRequest {
    name: string;
    rewardType: LoyaltyRewardType;
    pointsCost: number;
    discountAmount?: number | null;
    maxItemPrice?: number | null;
    buyQuantity?: number | null;
    getQuantity?: number | null;
    storeFoodIds: number[];
    isActive: boolean;
}

export interface LoyaltyTransaction {
    id: number;
    points: number;
    type: 'ORDER' | 'REVIEW' | 'REDEEM';
    note?: string | null;
    createdAt: string;
}

export interface CustomerLoyalty extends LoyaltySetting {
    points: number;
    rewards: LoyaltyReward[];
    vouchers: LoyaltyVoucher[];
    transactions: LoyaltyTransaction[];
}

export interface LoyaltyCartLine {
    storeFoodId: number;
    quantity: number;
    lineTotal: number;
}

export const LOYALTY_REWARD_TYPE_TEXT: Record<LoyaltyRewardType, string> = {
    FREE_ITEM: 'Tặng 1 món',
    BUY_X_GET_Y: 'Mua X tặng Y',
    DISCOUNT: 'Giảm tiền'
};

export function describeLoyaltyReward(reward: LoyaltyRewardBase): string {
    const money = (value: number) => `${value.toLocaleString('vi-VN')}đ`;
    const foods = reward.storeFoodNames.length ? ` (${reward.storeFoodNames.join(', ')})` : '';

    switch (reward.rewardType) {
        case 'DISCOUNT':
            return `Giảm ${money(reward.discountAmount ?? 0)} cho đơn hàng`;
        case 'FREE_ITEM':
            return `Miễn phí 1 món${reward.maxItemPrice ? ` trị giá tới ${money(reward.maxItemPrice)}` : ' bất kỳ'}${foods}`;
        default:
            return `Mua ${reward.buyQuantity} tặng ${reward.getQuantity} cùng món${foods}`;
    }
}

export function computeLoyaltyDiscount(voucher: LoyaltyRewardBase, lines: LoyaltyCartLine[], totalAmount: number): number {
    const grouped = new Map<number, { quantity: number; unitPrice: number }>();

    for (const line of lines) {
        if (line.quantity <= 0 || line.lineTotal <= 0) continue;
        if (voucher.storeFoodIds.length && !voucher.storeFoodIds.includes(line.storeFoodId)) continue;

        const unitPrice = line.lineTotal / line.quantity;
        const current = grouped.get(line.storeFoodId);
        grouped.set(line.storeFoodId, current
            ? { quantity: current.quantity + line.quantity, unitPrice: Math.min(current.unitPrice, unitPrice) }
            : { quantity: line.quantity, unitPrice });
    }

    const eligible = [...grouped.values()];
    let discount = 0;

    if (voucher.rewardType === 'DISCOUNT') {
        discount = voucher.discountAmount ?? 0;
    } else if (voucher.rewardType === 'FREE_ITEM') {
        discount = Math.max(0, ...eligible.map(x => voucher.maxItemPrice ? Math.min(x.unitPrice, voucher.maxItemPrice) : x.unitPrice));
    } else {
        const buy = voucher.buyQuantity ?? 1;
        const get = voucher.getQuantity ?? 1;
        discount = Math.max(0, ...eligible.filter(x => x.quantity >= buy + get).map(x => x.unitPrice * get));
    }

    return Math.min(Math.round(discount), totalAmount);
}
