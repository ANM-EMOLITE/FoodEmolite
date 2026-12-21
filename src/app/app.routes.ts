import { unsavedChangesGuard } from './common/guard/unsaved-changes.guard';
import { Routes } from '@angular/router';
import { URL_ENDPOINT } from './common/constants/url-endpoint';
import { roleRedirectGuard } from './common/guard/role-redirect.guard';
import { agentGuard, agentPosGuard, agentStoreGuard } from './common/guard/agent.guard';


export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [roleRedirectGuard],
    children: []
  },
  {
    path: URL_ENDPOINT.LOGIN,
    loadComponent: () => import('./pages/page-login/login/login').then(m => m.PageLoginComponent)
  },
  {
    path: URL_ENDPOINT.REGISTER,
    loadComponent: () => import('./pages/page-login/register/register').then(m => m.PageRegisterComponent)
  },
  {
    path: URL_ENDPOINT.SUCCESS,
    loadComponent: () => import('./pages/page-user/order-success/order-success').then(m => m.PageOrderSuccessComponent)
  },
  {
    path: URL_ENDPOINT.SYNC_GUEST,
    loadComponent: () => import('./pages/page-login/sync-guest/sync-guest').then(m => m.PageSyncGuestComponent)
  },

  {
    path: URL_ENDPOINT.AGENT,
    loadComponent: () => import('./layouts/layout-agent/layout-agent').then(m => m.LayoutAgentComponent),
    canActivate: [agentGuard],
    canActivateChild: [agentStoreGuard],
    children: [
      {
        path: '',
        redirectTo: URL_ENDPOINT.AGENT_DASHBOARD,
        pathMatch: 'full'
      },
      {
        path: URL_ENDPOINT.AGENT_DASHBOARD,
        loadComponent: () => import('./pages/page-agent/agent-dashboard/agent-dashboard').then(m => m.AgentDashboardComponent),
        data: {
          permission: 'dashboard.view',
          title: 'Tổng quan'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_FOOD_CATEGORIES,
        loadComponent: () => import('./pages/page-agent/agent-food-categories/agent-food-categories').then(m => m.PageAgentFoodCategoriesComponent),
        data: {
          permission: 'category.view',
          title: 'Danh sách danh mục'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_FOODS,
        loadComponent: () => import('./pages/page-agent/agent-foods/agent-foods').then(m => m.PageAgentFoodsComponent),
        data: {
          permission: 'product.view',
          title: 'Danh sách món ăn'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_FOOD_CREATE,
        loadComponent: () => import('./pages/page-agent/agent-foods/agent-food-create/agent-food-create').then(m => m.PageAgentFoodCreateComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'product.create',
          title: 'Thêm món ăn'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_FOOD_EDIT,
        loadComponent: () => import('./pages/page-agent/agent-foods/agent-food-edit/agent-food-edit').then(m => m.PageAgentFoodEditComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'product.detail',
          title: 'Chỉnh sửa món ăn'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_INVENTORY_RECEIPT_CREATE,
        loadComponent: () => import('./pages/page-agent/agent-inventory-receipt-create/agent-inventory-receipt-create').then(m => m.PageAgentInventoryReceiptCreateComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'receipt.create',
          title: 'Tạo phiếu nhập kho'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_INVENTORY_STOCKTAKE_CREATE,
        loadComponent: () => import('./pages/page-agent/agent-inventory-stocktake-create/agent-inventory-stocktake-create').then(m => m.PageAgentInventoryStocktakeCreateComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'stocktake.create',
          title: 'Tạo phiếu kiểm kho'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_INVENTORY_RECEIPT_DETAIL,
        loadComponent: () => import('./pages/page-agent/agent-inventory-document/agent-inventory-document').then(m => m.PageAgentInventoryDocumentComponent),
        data: {
          permission: 'receipt.detail',
          title: 'Chi tiết phiếu nhập',
          docType: 'receipt'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_INVENTORY_STOCKTAKE_DETAIL,
        loadComponent: () => import('./pages/page-agent/agent-inventory-document/agent-inventory-document').then(m => m.PageAgentInventoryDocumentComponent),
        data: {
          permission: 'stocktake.detail',
          title: 'Chi tiết phiếu kiểm kho',
          docType: 'stocktake'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_INVENTORY_STOCK,
        loadComponent: () => import('./pages/page-agent/agent-inventory-stock/agent-inventory-stock').then(m => m.PageAgentInventoryStockComponent),
        data: {
          permission: 'stock.view',
          title: 'Tồn kho'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_INVENTORY,
        loadComponent: () => import('./pages/page-agent/agent-inventory/agent-inventory').then(m => m.PageAgentInventoryComponent),
        data: {
          permission: ['receipt.view', 'stocktake.view'],
          title: 'Kho hàng'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_SUPPLIERS,
        loadComponent: () => import('./pages/page-agent/agent-suppliers/agent-suppliers').then(m => m.PageAgentSuppliersComponent),
        data: {
          permission: 'supplier.view',
          title: 'Nhà cung cấp'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_SUPPLIER_DETAIL,
        loadComponent: () => import('./pages/page-agent/agent-suppliers/agent-supplier-detail/agent-supplier-detail').then(m => m.PageAgentSupplierDetailComponent),
        data: {
          permission: 'supplier.detail',
          title: 'Chi tiết nhà cung cấp'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_ORDERS,
        loadComponent: () => import('./pages/page-agent/agent-orders/agent-orders').then(m => m.PageAgentOrdersComponent),
        data: {
          permission: 'order.view',
          title: 'Danh sách đơn hàng'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_ORDER_DETAIL,
        loadComponent: () => import('./pages/page-agent/agent-orders/agent-order-detail/agent-order-detail').then(m => m.PageAgentOrderDetailComponent),
        data: {
          permission: 'order.detail',
          title: 'Chi tiết đơn hàng'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_PROMOTIONS,
        loadComponent: () => import('./pages/page-agent/agent-promotions/agent-promotions').then(m => m.PageAgentPromotionsComponent),
        data: {
          permission: 'promotion.view',
          title: 'Chương trình khuyến mãi'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_PROMOTION_CREATE,
        loadComponent: () => import('./pages/page-agent/agent-promotions/agent-promotion-form/agent-promotion-form').then(m => m.PageAgentPromotionFormComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'promotion.create',
          title: 'Tạo khuyến mãi'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_PROMOTION_EDIT,
        loadComponent: () => import('./pages/page-agent/agent-promotions/agent-promotion-form/agent-promotion-form').then(m => m.PageAgentPromotionFormComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'promotion.update',
          title: 'Chỉnh sửa khuyến mãi'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_REVENUE,
        loadComponent: () => import('./pages/page-agent/agent-revenue/agent-revenue').then(m => m.AgentRevenueComponent),
        data: {
          permission: 'revenue.view',
          title: 'Thống kê'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_PRODUCT_REVENUE,
        loadComponent: () => import('./pages/page-agent/agent-product-revenue/agent-product-revenue').then(m => m.AgentProductRevenueComponent),
        data: {
          permission: 'order-report.view',
          title: 'Doanh thu sản phẩm'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_CUSTOMERS,
        loadComponent: () => import('./pages/page-agent/agent-customers/agent-customers').then(m => m.PageAgentCustomersComponent),
        data: {
          permission: 'customer.view',
          title: 'Danh sách khách hàng'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_REVIEWS,
        loadComponent: () => import('./pages/page-agent/agent-reviews/agent-reviews').then(m => m.PageAgentReviewsComponent),
        data: {
          permission: 'review.view',
          title: 'Đánh giá đơn hàng'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_CUSTOMER_DETAIL,
        loadComponent: () => import('./pages/page-agent/agent-customers/agent-customer-detail/agent-customer-detail').then(m => m.PageAgentCustomerDetailComponent),
        data: {
          permission: 'customer.detail',
          title: 'Chi tiết khách hàng'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_STAFFS,
        loadComponent: () => import('./pages/page-agent/agent-staffs/agent-staffs').then(m => m.PageAgentStaffsComponent),
        data: {
          permission: 'staff.view',
          title: 'Nhân viên'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_ROLES,
        loadComponent: () => import('./pages/page-agent/agent-roles/agent-roles').then(m => m.PageAgentRolesComponent),
        data: {
          permission: 'role.view',
          title: 'Phân quyền'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_ROLE_CREATE,
        loadComponent: () => import('./pages/page-agent/agent-roles/agent-role-form/agent-role-form').then(m => m.PageAgentRoleFormComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'role.create',
          title: 'Phân quyền'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_ROLE_DETAIL,
        loadComponent: () => import('./pages/page-agent/agent-roles/agent-role-form/agent-role-form').then(m => m.PageAgentRoleFormComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'role.detail',
          title: 'Phân quyền'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_DEBTS,
        loadComponent: () => import('./pages/page-agent/agent-debts/agent-debts').then(m => m.PageAgentDebtsComponent),
        data: {
          permission: 'debt.view',
          title: 'Ghi nợ'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_STORE_BALANCE,
        loadComponent: () => import('./pages/page-agent/agent-store-balance/agent-store-balance').then(m => m.PageAgentStoreBalanceComponent),
        data: {
          permission: 'balance.view',
          title: 'Số dư quyết toán'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_PAYMENT_VOUCHERS,
        loadComponent: () => import('./pages/page-agent/agent-payment-vouchers/agent-payment-vouchers').then(m => m.PageAgentPaymentVouchersComponent),
        data: {
          permission: 'voucher.view',
          title: 'Phiếu thu chi'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_BANK_TRANSACTIONS,
        loadComponent: () => import('./pages/page-agent/agent-bank-transactions/agent-bank-transactions').then(m => m.PageAgentBankTransactionsComponent),
        data: {
          permission: 'bank.view',
          title: 'Giao dịch ngân hàng'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_PAYMENT_VOUCHER_CREATE,
        loadComponent: () => import('./pages/page-agent/agent-payment-voucher-create/agent-payment-voucher-create').then(m => m.PageAgentPaymentVoucherCreateComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          permission: 'voucher.create',
          title: 'Tạo phiếu chi'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_ACTIVITY_LOGS,
        loadComponent: () => import('./pages/page-agent/agent-activity-logs/agent-activity-logs').then(m => m.PageAgentActivityLogsComponent),
        data: {
          permission: 'activity.view',
          title: 'Lịch sử hoạt động'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_NOTIFICATIONS,
        loadComponent: () => import('./pages/page-agent/agent-notifications/agent-notifications').then(m => m.PageAgentNotificationsComponent),
        data: {
          permission: 'notification.view',
          title: 'Thông báo'
        }
      },
      {
        path: URL_ENDPOINT.AGENT_SETTINGS,
        loadComponent: () => import('./pages/page-agent/agent-settings-layout/agent-settings-layout').then(m => m.PageAgentSettingsLayoutComponent),
        children: [
          { path: '', redirectTo: URL_ENDPOINT.AGENT_PROFILE, pathMatch: 'full' },
          {
            path: URL_ENDPOINT.AGENT_PROFILE,
            loadComponent: () => import('./pages/page-agent/agent-info/agent-info').then(m => m.PageAgentInfoComponent),
            canDeactivate: [unsavedChangesGuard],
            data: { title: 'Thông tin tài khoản' }
          },
          {
            path: URL_ENDPOINT.AGENT_SETTINGS_BANK,
            loadComponent: () => import('./pages/page-agent/agent-info/agent-info').then(m => m.PageAgentInfoComponent),
            canDeactivate: [unsavedChangesGuard],
            data: { permission: 'owner', title: 'Tài khoản ngân hàng', section: 'bank' }
          },
          {
            path: URL_ENDPOINT.AGENT_STORE,
            loadComponent: () => import('./pages/page-agent/agent-store-info/agent-store-info').then(m => m.PageAgentStoreInfoComponent),
            data: { permission: 'owner', title: 'Thông tin cửa hàng' }
          },
          {
            path: URL_ENDPOINT.AGENT_SETTINGS_PAYMENT,
            loadComponent: () => import('./pages/page-agent/agent-settings-payment/agent-settings-payment').then(m => m.PageAgentSettingsPaymentComponent),
            canDeactivate: [unsavedChangesGuard],
            data: { permission: 'payment-method.view', title: 'Phương thức thanh toán' }
          },
          {
            path: URL_ENDPOINT.AGENT_SETTINGS_SEPAY,
            loadComponent: () => import('./pages/page-agent/agent-settings-sepay/agent-settings-sepay').then(m => m.PageAgentSettingsSePayComponent),
            canDeactivate: [unsavedChangesGuard],
            data: { permission: 'owner', title: 'Tự xác nhận chuyển khoản' }
          },
          {
            path: URL_ENDPOINT.AGENT_SETTINGS_ORDER_LINKS,
            loadComponent: () => import('./pages/page-agent/agent-settings-order-links/agent-settings-order-links').then(m => m.PageAgentSettingsOrderLinksComponent),
            canDeactivate: [unsavedChangesGuard],
            data: { permission: 'order-link.view', title: 'Link đặt món' }
          },
          {
            path: URL_ENDPOINT.AGENT_SETTINGS_LOYALTY,
            loadComponent: () => import('./pages/page-agent/agent-settings-loyalty/agent-settings-loyalty').then(m => m.PageAgentSettingsLoyaltyComponent),
            canDeactivate: [unsavedChangesGuard],
            data: { permission: 'loyalty.view', title: 'Tích điểm' }
          },
          {
            path: URL_ENDPOINT.AGENT_SETTINGS_PASSWORD,
            loadComponent: () => import('./pages/page-agent/agent-settings/agent-settings').then(m => m.PageAgentSettingsComponent),
            canDeactivate: [unsavedChangesGuard],
            data: { title: 'Đổi mật khẩu' }
          }
        ]
      },
      { path: URL_ENDPOINT.AGENT_PROFILE, redirectTo: `${URL_ENDPOINT.AGENT_SETTINGS}/${URL_ENDPOINT.AGENT_PROFILE}`, pathMatch: 'full' },
      { path: URL_ENDPOINT.AGENT_STORE, redirectTo: `${URL_ENDPOINT.AGENT_SETTINGS}/${URL_ENDPOINT.AGENT_STORE}`, pathMatch: 'full' },
    ]
  },

  {
    path: URL_ENDPOINT.POS,
    loadComponent: () => import('./layouts/layout-pos/layout-pos').then(m => m.LayoutPosComponent),
    canActivate: [agentPosGuard],
    data: { permission: 'pos.sell' },
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/page-user/user-store-foods/user-store-foods').then(m => m.PageUserStoreFoodsComponent),
        data: {
          title: 'Bán hàng tại quầy',
          isPos: true
        }
      }
    ]
  },

  {
    path: URL_ENDPOINT.USER,
    loadComponent: () => import('./layouts/layout-user/layout-user').then(m => m.LayoutUserComponent),
    children: [
      {
        path: '',
        redirectTo: URL_ENDPOINT.USER_STORES,
        pathMatch: 'full'
      },
      {
        path: URL_ENDPOINT.USER_STORES,
        loadComponent: () => import('./pages/page-user/user-stores/user-stores').then(m => m.PageUserStoresComponent),
        data: {
          title: 'Danh sách cửa hàng'
        }
      },
      {
        path: `${URL_ENDPOINT.USER_STORE_FOODS}/${URL_ENDPOINT.USER_ORDER}`,
        loadComponent: () => import('./pages/page-user/user-store-foods/user-store-foods').then(m => m.PageUserStoreFoodsComponent)
      },
      {
        path: URL_ENDPOINT.USER_HISTORY,
        loadComponent: () => import('./pages/page-user/user-histories/user-histories').then(m => m.PageUserOrderHistoryComponent),
        data: {
          title: 'Lịch sử'
        }
      },
      {
        path: URL_ENDPOINT.USER_DELIVERY_INFO,
        loadComponent: () => import('./pages/page-user/user-delivery-info/user-delivery-info').then(m => m.PageUserDeliveryInfoComponent),
        canDeactivate: [unsavedChangesGuard],
        data: {
          title: 'Thông tin nhận hàng'
        }
      },
      {
        path: URL_ENDPOINT.USER_WALLET,
        loadComponent: () => import('./pages/page-user/user-wallet/user-wallet').then(m => m.PageUserWalletComponent),
        data: {
          title: 'Ví cá nhân'
        }
      },
      {
        path: URL_ENDPOINT.USER_WALLET_TOPUP,
        loadComponent: () => import('./pages/page-user/user-wallet-topup/user-wallet-topup').then(m => m.PageUserWalletTopupComponent),
        data: {
          title: 'Thanh toán nạp ví'
        }
      }
    ]
  },

  {
    path: URL_ENDPOINT.ERROR_401,
    loadComponent: () => import('./pages/page-error/page-error').then(m => m.PageErrorComponent),
    data: { code: 401 }
  },
  {
    path: URL_ENDPOINT.ERROR_403,
    loadComponent: () => import('./pages/page-error/page-error').then(m => m.PageErrorComponent),
    data: { code: 403 }
  },
  {
    path: URL_ENDPOINT.ERROR_500,
    loadComponent: () => import('./pages/page-error/page-error').then(m => m.PageErrorComponent),
    data: { code: 500 }
  },
  {
    path: URL_ENDPOINT.STORE_HIDDEN,
    loadComponent: () => import('./pages/page-error/page-error').then(m => m.PageErrorComponent),
    data: { page: 'store-hidden' }
  },
  {
    path: '**',
    loadComponent: () => import('./pages/page-error/page-error').then(m => m.PageErrorComponent),
    data: { code: 404 }
  }
];
