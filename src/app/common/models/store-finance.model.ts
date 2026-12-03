export type StoreBalanceTransactionType = 'WALLET_ORDER' | 'WALLET_REFUND' | 'SETTLEMENT' | 'COLLECTION' | 'PAYMENT_VOUCHER';
export type PaymentVoucherType = 'PAYMENT' | 'RECEIPT';
export type PaymentVoucherStatus = 'COMPLETED' | 'CANCELLED';
export type OrderDebtType = 'STORE_OWES' | 'CUSTOMER_OWES';
export type OrderDebtStatus = 'OPEN' | 'RESOLVED' | 'VOIDED';
export type OrderDebtResolveMethod = 'WALLET' | 'MANUAL' | 'ORDER_PAID';

export interface StoreBalanceSummary {
  balance: number;
  totalWalletOrders: number;
  totalWalletRefunds: number;
  totalSettled: number;
  totalCollected: number;
  lastSettledAt: string | null;
}

export interface StoreBalanceTransaction {
  id: number;
  type: StoreBalanceTransactionType;
  amount: number;
  balanceAfter: number;
  orderId: number | null;
  orderCode: string | null;
  note: string | null;
  createdAt: string;
}

export interface StoreBalanceTransactionSearchRequest {
  type?: StoreBalanceTransactionType | null;
}

export interface OrderDebt {
  id: number;
  orderId: number;
  orderCode: string;
  orderDate: string;
  paymentMethod: string | null;
  type: OrderDebtType;
  status: OrderDebtStatus;
  amount: number;
  customerName: string;
  canRefundToWallet: boolean;
  resolveMethod: OrderDebtResolveMethod | null;
  resolvedAt: string | null;
  note: string | null;
  createdAt: string;
}

export interface OrderDebtSearchRequest {
  type?: OrderDebtType | null;
  status?: OrderDebtStatus | null;
  keyword?: string | null;
}

export interface OrderDebtSummary {
  storeOwesCount: number;
  storeOwesAmount: number;
  customerOwesCount: number;
  customerOwesAmount: number;
}

export interface ResolveStoreDebtRequest {
  refundToWallet: boolean;
  note: string | null;
}

export interface PaymentVoucher {
  id: number;
  code: string;
  type: PaymentVoucherType;
  status: PaymentVoucherStatus;
  customerName: string;
  orderId: number | null;
  orderCode: string | null;
  amount: number;
  reason: string;
  createdAt: string;
  cancelledAt: string | null;
}

export interface PaymentVoucherSearchRequest {
  type?: PaymentVoucherType | null;
  status?: PaymentVoucherStatus | null;
  keyword?: string | null;
}

export interface CreatePaymentVoucherRequest {
  customerRefCode: string;
  isGuest: boolean;
  amount: number;
  reason: string;
  orderId: number | null;
}

export const PAYMENT_VOUCHER_TYPE_TEXT: Record<PaymentVoucherType, string> = {
  PAYMENT: 'Chi vào ví khách',
  RECEIPT: 'Thu từ ví khách'
};

export const PAYMENT_VOUCHER_STATUS_TEXT: Record<PaymentVoucherStatus, string> = {
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã huỷ'
};

export const STORE_BALANCE_TRANSACTION_TEXT: Record<StoreBalanceTransactionType, string> = {
  WALLET_ORDER: 'Khách trả bằng ví',
  WALLET_REFUND: 'Hoàn tiền vào ví khách',
  SETTLEMENT: 'Admin quyết toán',
  COLLECTION: 'Đã nộp cho hệ thống',
  PAYMENT_VOUCHER: 'Phiếu chi vào ví khách'
};

export const ORDER_DEBT_STATUS_TEXT: Record<OrderDebtStatus, string> = {
  OPEN: 'Chưa xử lý',
  RESOLVED: 'Đã xử lý',
  VOIDED: 'Đã huỷ'
};

export const ORDER_DEBT_RESOLVE_TEXT: Record<OrderDebtResolveMethod, string> = {
  WALLET: 'Hoàn vào ví khách',
  MANUAL: 'Đã trả trực tiếp',
  ORDER_PAID: 'Khách đã thanh toán'
};
