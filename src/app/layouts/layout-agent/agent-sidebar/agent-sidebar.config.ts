import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';

export interface AgentNavItem {
  label: string;
  path: string;
  icon: string;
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
      { label: 'POS Bán Hàng', path: `/${URL_ENDPOINT.POS}`, icon: 'monitor-smartphone' },
      { label: 'Khuyến Mãi', path: URL_ENDPOINT.AGENT_PROMOTIONS, icon: 'ticket-percent' }
    ]
  },
  {
    key: 'goods',
    label: 'Hàng Hoá',
    icon: 'package',
    children: [
      { label: 'Sản Phẩm', path: URL_ENDPOINT.AGENT_FOODS, icon: 'utensils' },
      { label: 'Danh Mục', path: URL_ENDPOINT.AGENT_FOOD_CATEGORIES, icon: 'layout-list' },
      { label: 'Kho Hàng', path: URL_ENDPOINT.AGENT_INVENTORY, icon: 'warehouse' }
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
    key: 'reports',
    label: 'Báo Cáo',
    icon: 'chart-no-axes-combined',
    children: [
      { label: 'Thống Kê', path: URL_ENDPOINT.AGENT_REVENUE, icon: 'chart-line' },
      { label: 'Báo Cáo Đơn Hàng', path: URL_ENDPOINT.AGENT_PRODUCT_REVENUE, icon: 'file-chart-column' }
    ]
  },
  {
    key: 'store',
    label: 'Cửa Hàng',
    icon: 'store',
    children: [
      { label: 'Thông Tin', path: URL_ENDPOINT.AGENT_PROFILE, icon: 'user-round' },
      { label: 'Thông Tin Cửa Hàng', path: URL_ENDPOINT.AGENT_STORE, icon: 'store' },
      { label: 'Thông Báo', path: URL_ENDPOINT.AGENT_NOTIFICATIONS, icon: 'bell' },
      { label: 'Lịch Sử Hoạt Động', path: URL_ENDPOINT.AGENT_ACTIVITY_LOGS, icon: 'history' },
      { label: 'Cài Đặt', path: URL_ENDPOINT.AGENT_SETTINGS, icon: 'settings' }
    ]
  }
];
