export const SEPAY_REFERRAL_URL = 'https://sepay.vn?utm_source=INV&utm_medium=RFTRA&utm_campaign=25CEF71C';

export interface SePayStatus {
  /** Chỉ chủ cửa hàng nhận được khoá này. */
  apiKey: string | null;
  isConnected: boolean;
  hasApiToken: boolean;
  lastReceivedAt: string | null;
  monthlyTransactions: number;
}

export type BankTransactionStatus = 'UNMATCHED' | 'MATCHED' | 'HANDLED';

export interface BankTransactionSearchRequest {
  status: BankTransactionStatus | null;
  keyword: string | null;
  fromDate: string | null;
  toDate: string | null;
}

export interface BankTransaction {
  id: number | null;
  transactionId: string;
  transactionDate: string;
  gateway: string | null;
  accountNumber: string | null;
  amount: number;
  content: string | null;
  referenceCode: string | null;
  status: BankTransactionStatus | null;
  note: string | null;
  orderId: number | null;
  orderCode: string | null;
}

export const BANK_TRANSACTION_STATUS_TEXT: Record<BankTransactionStatus, string> = {
  UNMATCHED: 'Chưa khớp',
  MATCHED: 'Đã khớp đơn',
  HANDLED: 'Đã xử lý'
};
