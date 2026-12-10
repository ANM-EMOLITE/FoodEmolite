import { OrderSource, OrderStatus, OrderType } from '../enums/order.enum';

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'WALLET';

export interface CustomerOrderSummary {
    totalOrders: number;
    paidOrders: number;
    cancelledOrders: number;
    totalSpent: number;
}

export interface CreateOrderRequest {
  storeRefCode: string;
  orderLinkCode?: string | null;
  note?: string | null;
  items: CreateOrderItemRequest[];
  selectedGifts?: SelectedGiftRequest[];
  selectedStoreWideDiscounts?: SelectedStoreWideDiscountRequest[];
  promoCode?: string | null;
  loyaltyVoucherId?: number | null;
  paymentMethod: PaymentMethod;
  /** Địa chỉ giao hàng (đơn giao hàng): bắt buộc SĐT + (GPS hoặc đủ Tỉnh + Phường + số nhà). Bỏ qua với đơn tại quầy (POS). */
  deliveryPhone?: string | null;
  deliveryProvinceCode?: string | null;
  deliveryProvinceName?: string | null;
  deliveryWardCode?: string | null;
  deliveryWardName?: string | null;
  deliveryStreet?: string | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
}

export interface SelectedGiftRequest {
  promotionId: number;
  storeFoodId: number;
}

export interface SelectedStoreWideDiscountRequest {
  promotionId: number;
  storeFoodId: number;
}

export interface CreateOrderItemRequest {
  storeFoodId: number;
  quantity: number;
  options: CreateOrderItemOptionRequest[];
}

export interface CreateOrderItemOptionRequest {
  optionGroupId: number;
  optionGroupName: string;
  optionId: number;
  optionName: string;
  additionalPrice: number;
}

export interface CreateGuestOrderRequest extends CreateOrderRequest {
  customerName: string;
  deviceId: string;
}

export interface UpdatePaymentStatusRequest {
  /** Chỉ UNPAID hoặc PAID. */
  newStatus: OrderStatus.Unpaid | OrderStatus.Paid;
  changedNote?: string | null;
}

export interface OrderResponse {
  id: number;
  orderCode: string;
  refCode: string;
  customerAccountId: number;
  customerName: string;
  storeRefCode: string;
  totalAmount: number;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  note?: string | null;
  cancelReason?: string | null;
  loyaltyDiscount?: number;
  createdAt: string;
  orderSource: OrderSource;
  orderType: OrderType;
  deliveryPhone?: string | null;
  deliveryProvinceCode?: string | null;
  deliveryProvinceName?: string | null;
  deliveryWardCode?: string | null;
  deliveryWardName?: string | null;
  deliveryStreet?: string | null;
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
  items: OrderItemResponse[];
}

export interface OrderItemResponse {
  id: number;
  orderId: number;
  storeFoodId: number;
  foodName: string;
  productCode: string | null;
  thumbnailUrl: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  originalUnitPrice: number;
  promotionId: number | null;
  promotionName: string | null;
  note?: string | null;
  isPayLater?: boolean;
  options: OrderItemOptionResponse[];
}

export interface OrderItemOptionResponse {
  id: number;
  orderItemId: number;
  optionGroupId: number | null;
  optionGroupName: string;
  optionId: number | null;
  optionName: string;
  additionalPrice: number;
}

export interface OrderSearchRequest {
  keyword?: string | null;
  storeRefCode?: string | null;
  /** UNPAID | PAID | CANCELLED | REFUNDED. */
  status?: string | null;
  /** Loại khuyến mãi đã áp trong đơn: FIXED_PRICE | PRODUCT_DISCOUNT | BUY_X_GET_Y | NONE (không có khuyến mãi). */
  promotionType?: string | null;
  /** Từ khoá lọc theo tên / mã khuyến mãi đã áp trong đơn. */
  promotionKeyword?: string | null;
  /** Nguồn đơn: POS | WEB_USER | WEB_GUEST. */
  orderSource?: OrderSource | null;
  customerRefCode?: string | null;
  isGuestCustomer?: boolean;
  excludeCancelled?: boolean;
  fromDate?: string | null;
  toDate?: string | null;
}

export interface CreateOrderResponse {
    orderId: number;
    orderCode: string;
    orderStatus: OrderStatus;
    paymentMethod: PaymentMethod;
    totalAmount: number;
}
export interface UpdatePayLaterPriceRequest {
  items: { orderItemId: number; unitPrice: number }[];
}

export interface CancelOrderImpact {
  orderCode: string;
  isPaid: boolean;
  paymentMethod: string | null;
  orderDate: string;
  totalAmount: number;
  costAmount: number;
  profitAmount: number;
  restockQuantity: number;
  restockFoodCount: number;
  promotionNames: string[];
  customerName: string | null;
  canRefundToWallet: boolean;
  refundToWalletDefault: boolean;
  refundToWalletBlockedReason?: string | null;
}
