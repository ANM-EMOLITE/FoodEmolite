export type RevenueGroupBy = 'day' | 'month';

export interface RevenueQuery {
  fromDate?: string | null;
  toDate?: string | null;
  groupBy?: RevenueGroupBy;
}

export interface RevenueLineChartItem {
  label: string;
  revenue: number;
  cost: number;
  profit: number;
  orderCount: number;
}

export interface RevenuePieChartItem {
  label: string;
  value: number;
}

export interface AgentRevenueResponse {
  totalOrders: number;
  totalCancelledOrders: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  lineChart: RevenueLineChartItem[];
  pieChart: RevenuePieChartItem[];
  peakHours: RevenueHourItem[];
}

export interface RevenueHourItem {
  hour: number;
  orders: number;
  revenue: number;
}

export interface TopSellingProduct {
  storeFoodId: number;
  foodName: string;
  thumbnailUrl: string | null;
  quantitySold: number;
  revenue: number;
  cost: number;
  profit: number;
  storeRefCode: string;
  storeName: string;
}

export interface ProductRevenueSearchRequest {
  fromDate?: string | null;
  toDate?: string | null;
  keyword?: string | null;
  storeRefCode?: string | null;
}
export interface DashboardSummary {
  totalOrders: number;
  totalAmount: number;
  revenue: number;
  paidOrders: number;
  unpaidOrders: number;
  unpaidAmount: number;
  cancelledOrders: number;
  cancelledAmount: number;
  customers: number;
}

export interface DashboardDaily {
  date: string;
  orders: number;
  customers: number;
  cancelledAmount: number;
  revenue: number;
  totalAmount: number;
}

export interface AgentDashboardResponse {
  storeName: string;
  pendingUnpaidOrders: number;
  fromDate: string;
  toDate: string;
  previousFromDate: string;
  previousToDate: string;
  current: DashboardSummary;
  previous: DashboardSummary;
  daily: DashboardDaily[];
  previousDaily: DashboardDaily[];
  outOfStock: number;
  lowStock: number;
  unavailable: number;
}
