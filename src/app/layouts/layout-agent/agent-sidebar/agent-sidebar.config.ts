import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';

export interface AgentNavItem {
  label: string;
  path: string;
  icon: string;
  isPos?: boolean;
  queryParams?: Record<string, string>;
}

export interface AgentNavEntry {
  key: string;
  label: string;
  icon: string;
  path?: string;
  children?: AgentNavItem[];
}

export const AGENT_NAV: AgentNavEntry[] = [
  {
    key: 'dashboard',
    label: 'Tổng Quan',
    icon: 'house',
    path: URL_ENDPOINT.AGENT_DASHBOARD
  },
  {
    key: 'sales',
    label: 'Bán Hàng',
    icon: 'shopping-bag',
    children: [
      { label: 'Đơn Hàng', path: URL_ENDPOINT.AGENT_ORDERS, icon: 'receipt-text' },
      { label: 'POS Bán Hàng', path: `/${URL_ENDPOINT.POS}`, icon: 'monitor-smartphone', isPos: true },
      { label: 'Khuyến Mãi', path: URL_ENDPOINT.AGENT_PROMOTIONS, icon: 'ticket-percent' },
      { label: 'Đánh Giá', path: URL_ENDPOINT.AGENT_REVIEWS, icon: 'star' }
    ]
  },
  {
    key: 'goods',
    label: 'Hàng Hoá',
    icon: 'package',
    children: [
      { label: 'Sản Phẩm', path: URL_ENDPOINT.AGENT_FOODS, icon: 'utensils' },
      { label: 'Danh Mục', path: URL_ENDPOINT.AGENT_FOOD_CATEGORIES, icon: 'layout-list' }
    ]
  },
  {
    key: 'inventory',
    label: 'Quản Lý Kho',
    icon: 'warehouse',
    children: [
      { label: 'Tồn Kho', path: URL_ENDPOINT.AGENT_INVENTORY_STOCK, icon: 'boxes' },
      { label: 'Nhập Kho', path: URL_ENDPOINT.AGENT_INVENTORY, icon: 'package-plus', queryParams: { tab: 'receipts' } },
      { label: 'Kiểm Kho', path: URL_ENDPOINT.AGENT_INVENTORY, icon: 'clipboard-check', queryParams: { tab: 'stocktakes' } }
    ]
  },
  {
    key: 'partners',
    label: 'Đối Tác',
    icon: 'handshake',
    children: [
      { label: 'Khách Hàng', path: URL_ENDPOINT.AGENT_CUSTOMERS, icon: 'users' },
      { label: 'Nhà Cung Cấp', path: URL_ENDPOINT.AGENT_SUPPLIERS, icon: 'truck' }
    ]
  },
  {
    key: 'finance',
    label: 'Tài Chính',
    icon: 'wallet',
    children: [
      { label: 'Ghi Nợ', path: URL_ENDPOINT.AGENT_DEBTS, icon: 'receipt-text' },
      { label: 'Phiếu Thu Chi', path: URL_ENDPOINT.AGENT_PAYMENT_VOUCHERS, icon: 'banknote' },
      { label: 'Giao Dịch Ngân Hàng', path: URL_ENDPOINT.AGENT_BANK_TRANSACTIONS, icon: 'landmark' },
      { label: 'Số Dư Quyết Toán', path: URL_ENDPOINT.AGENT_STORE_BALANCE, icon: 'coins' }
    ]
  },
  {
    key: 'reports',
    label: 'Báo Cáo',
    icon: 'chart-no-axes-combined',
    children: [
      { label: 'Thống Kê', path: URL_ENDPOINT.AGENT_REVENUE, icon: 'chart-line' },
      { label: 'Báo Cáo Đơn Hàng', path: URL_ENDPOINT.AGENT_PRODUCT_REVENUE, icon: 'file-chart-column' }
    ]
  },
  {
    key: 'system',
    label: 'Hệ Thống',
    icon: 'monitor-cog',
    children: [
      { label: 'Thông Báo', path: URL_ENDPOINT.AGENT_NOTIFICATIONS, icon: 'bell' },
      { label: 'Lịch Sử Hoạt Động', path: URL_ENDPOINT.AGENT_ACTIVITY_LOGS, icon: 'history' }
    ]
  },
  {
    key: 'settings',
    label: 'Cài Đặt',
    icon: 'settings',
    path: URL_ENDPOINT.AGENT_SETTINGS
  }
];
