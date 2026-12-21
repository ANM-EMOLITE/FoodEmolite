import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';

export interface AgentNavItem {
  label: string;
  path: string;
  icon: string;
  /** Có một trong các quyền này mới thấy mục. */
  permissions: string[];
  isPos?: boolean;
  queryParams?: Record<string, string>;
}

export interface AgentNavEntry {
  key: string;
  label: string;
  icon: string;
  path?: string;
  permissions?: string[];
  children?: AgentNavItem[];
}

export const AGENT_NAV: AgentNavEntry[] = [
  {
    key: 'dashboard',
    label: 'Tổng Quan',
    icon: 'house',
    path: URL_ENDPOINT.AGENT_DASHBOARD,
    permissions: ['dashboard.view']
  },
  {
    key: 'sales',
    label: 'Bán Hàng',
    icon: 'shopping-bag',
    children: [
      { label: 'Đơn Hàng', path: URL_ENDPOINT.AGENT_ORDERS, icon: 'receipt-text', permissions: ['order.view'] },
      { label: 'POS Bán Hàng', path: `/${URL_ENDPOINT.POS}`, icon: 'monitor-smartphone', permissions: ['pos.sell'], isPos: true },
      { label: 'Khuyến Mãi', path: URL_ENDPOINT.AGENT_PROMOTIONS, icon: 'ticket-percent', permissions: ['promotion.view'] },
      { label: 'Đánh Giá', path: URL_ENDPOINT.AGENT_REVIEWS, icon: 'star', permissions: ['review.view'] }
    ]
  },
  {
    key: 'goods',
    label: 'Hàng Hoá',
    icon: 'package',
    children: [
      { label: 'Sản Phẩm', path: URL_ENDPOINT.AGENT_FOODS, icon: 'utensils', permissions: ['product.view'] },
      { label: 'Danh Mục', path: URL_ENDPOINT.AGENT_FOOD_CATEGORIES, icon: 'layout-list', permissions: ['category.view'] }
    ]
  },
  {
    key: 'inventory',
    label: 'Quản Lý Kho',
    icon: 'warehouse',
    children: [
      { label: 'Tồn Kho', path: URL_ENDPOINT.AGENT_INVENTORY_STOCK, icon: 'boxes', permissions: ['stock.view'] },
      { label: 'Nhập Kho', path: URL_ENDPOINT.AGENT_INVENTORY, icon: 'package-plus', permissions: ['receipt.view'], queryParams: { tab: 'receipts' } },
      { label: 'Kiểm Kho', path: URL_ENDPOINT.AGENT_INVENTORY, icon: 'clipboard-check', permissions: ['stocktake.view'], queryParams: { tab: 'stocktakes' } }
    ]
  },
  {
    key: 'partners',
    label: 'Đối Tác',
    icon: 'handshake',
    children: [
      { label: 'Khách Hàng', path: URL_ENDPOINT.AGENT_CUSTOMERS, icon: 'users', permissions: ['customer.view'] },
      { label: 'Nhà Cung Cấp', path: URL_ENDPOINT.AGENT_SUPPLIERS, icon: 'truck', permissions: ['supplier.view'] }
    ]
  },
  {
    key: 'staff',
    label: 'Nhân Sự',
    icon: 'id-card',
    children: [
      { label: 'Nhân Viên', path: URL_ENDPOINT.AGENT_STAFFS, icon: 'users-round', permissions: ['staff.view'] },
      { label: 'Phân Quyền', path: URL_ENDPOINT.AGENT_ROLES, icon: 'shield-check', permissions: ['role.view'] }
    ]
  },
  {
    key: 'finance',
    label: 'Tài Chính',
    icon: 'wallet',
    children: [
      { label: 'Ghi Nợ', path: URL_ENDPOINT.AGENT_DEBTS, icon: 'receipt-text', permissions: ['debt.view'] },
      { label: 'Phiếu Thu Chi', path: URL_ENDPOINT.AGENT_PAYMENT_VOUCHERS, icon: 'banknote', permissions: ['voucher.view'] },
      { label: 'Giao Dịch Ngân Hàng', path: URL_ENDPOINT.AGENT_BANK_TRANSACTIONS, icon: 'landmark', permissions: ['bank.view'] },
      { label: 'Số Dư Quyết Toán', path: URL_ENDPOINT.AGENT_STORE_BALANCE, icon: 'coins', permissions: ['balance.view'] }
    ]
  },
  {
    key: 'reports',
    label: 'Báo Cáo',
    icon: 'chart-no-axes-combined',
    children: [
      { label: 'Thống Kê', path: URL_ENDPOINT.AGENT_REVENUE, icon: 'chart-line', permissions: ['revenue.view'] },
      { label: 'Báo Cáo Đơn Hàng', path: URL_ENDPOINT.AGENT_PRODUCT_REVENUE, icon: 'file-chart-column', permissions: ['order-report.view'] }
    ]
  },
  {
    key: 'system',
    label: 'Hệ Thống',
    icon: 'monitor-cog',
    children: [
      { label: 'Thông Báo', path: URL_ENDPOINT.AGENT_NOTIFICATIONS, icon: 'bell', permissions: ['notification.view'] },
      { label: 'Lịch Sử Hoạt Động', path: URL_ENDPOINT.AGENT_ACTIVITY_LOGS, icon: 'history', permissions: ['activity.view'] }
    ]
  },
  {
    key: 'settings',
    label: 'Cài Đặt',
    icon: 'settings',
    path: URL_ENDPOINT.AGENT_SETTINGS
  }
];
