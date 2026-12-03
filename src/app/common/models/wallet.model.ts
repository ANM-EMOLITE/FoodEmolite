export type WalletTopupStatus = 'PENDING' | 'APPROVED' | 'CANCELLED' | 'REJECTED';
export type WalletTransactionType = 'TOPUP' | 'REFUND' | 'PAYMENT' | 'PAYMENT_VOUCHER';

export interface WalletTopup {
  id: number;
  code: string;
  amount: number;
  status: WalletTopupStatus;
  createdAt: string;
  processedAt: string | null;
  processedNote: string | null;
  bankCode: string | null;
  bankName: string | null;
  accountNumber: string | null;
  accountName: string | null;
}

export interface WalletTransaction {
  type: WalletTransactionType;
  amount: number;
  balanceAfter: number;
  orderCode: string | null;
  note: string | null;
  createdAt: string;
}

export interface WalletSummary {
  balance: number;
  isGuest: boolean;
  topups: WalletTopup[];
  transactions: WalletTransaction[];
}

export interface CreateWalletTopupRequest {
  amount: number;
  deviceId: string | null;
  customerName: string | null;
}

export const WALLET_TOPUP_STATUS_TEXT: Record<WalletTopupStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã cộng ví',
  CANCELLED: 'Đã huỷ',
  REJECTED: 'Bị từ chối'
};

export const WALLET_TRANSACTION_TEXT: Record<WalletTransactionType, string> = {
  TOPUP: 'Nạp ví',
  REFUND: 'Hoàn tiền đơn',
  PAYMENT: 'Thanh toán đơn',
  PAYMENT_VOUCHER: 'Phiếu chi của cửa hàng'
};
