export const API_ENDPOINT = {
  AUTH: {
    LOGIN: 'auth/login',
    REGISTER: 'auth/register',
    VERIFY: 'auth/verify',
    CHECK_EMAIL: 'auth/check-email',
    CHANGE_PASSWORD: 'auth/change-password',
    DEVICE_LOGIN: 'auth/device-login',
    GUEST_SYNC: 'auth/guest-sync',
    GUEST_SYNC_PREVIEW: 'auth/guest-sync/preview'
  },
  CHATBOT: {
    CUSTOMER: 'chatbot/customer',
    CUSTOMER_STATUS: 'chatbot/customer/status'
  },
  STORE: {
    BASE: 'stores',
    BY_REF: (refCode: string) => `stores/ref/${refCode}`,
    MY_PAYMENT_METHODS: 'stores/my/payment-methods',
    MY_REOPEN_REQUEST: 'stores/my/reopen-request'
  },
  STORE_FOOD: {
    BASE: 'store-foods',
    DETAIL: (id: number) => `store-foods/${id}`,
    BY_STORE:`store-foods/store`,
    BULK: 'store-foods/bulk',
    CHECK_PRODUCT_CODE: 'store-foods/check-product-code'
  },
  STORE_FOOD_CATEGORY: {
    BASE: 'store-food-categories',
    DETAIL: (id: number) => `store-food-categories/${id}`,
    SEARCH: 'store-food-categories/search',
    BY_STORE: `store-food-categories/get`
  },
  PROFILE: {
    LIST_ACC: 'profile/accounts-users',
    LIST_ACC_AGENTS: 'profile/accounts-agents',
    ME: 'profile/me',
    GUEST_PROFILE: 'profile/guest-profile',
    ACCOUNT_PROFILE: 'profile/account-profile',
    BANK_ACCOUNTS: 'profile/bank-accounts',
    STORE_PAYMENT: (orderCode: string) => `profile/store-payment/${encodeURIComponent(orderCode)}`
  },
  ORDER: {
    BASE: 'orders',
    GUEST: 'orders/guest',
    MY: 'orders/my',
    DETAIL: (id: number) => `orders/${id}`,
    STORE_DETAIL: (id: number) => `orders/${id}/store`,
    STATUS_PAYMENT: (id: number) => `orders/${id}/payment-status`,
    PAY_LATER_PRICE: (id: number) => `orders/${id}/pay-later-price`,
    ORDER_CANCEL: (id: number) => `orders/${id}/cancel`,
    CANCEL_IMPACT: (id: number) => `orders/${id}/cancel-impact`,
    BY_STORE: 'orders/store/search',
    PAYMENT_STATUS: (orderCode: string) => `orders/${orderCode}/payment-status`,
    PENDING_ORDER: 'orders/pending-order',
    GUEST_MY: 'orders/guest/my',
    MY_SUMMARY: 'orders/my/summary',
    GUEST_MY_SUMMARY: 'orders/guest/my/summary',
    CUSTOMER_CANCEL: (id: number) => `orders/${id}/customer-cancel`,
    GUEST_CANCEL: (id: number, deviceId: string) => `orders/${id}/guest-cancel?deviceId=${encodeURIComponent(deviceId)}`
  },
  CUSTOMER_NOTIFICATION: {
    MY: 'customer-notifications/my',
    MY_READ: 'customer-notifications/my/read',
    GUEST: 'customer-notifications/guest',
    GUEST_READ: 'customer-notifications/guest/read'
  },
  CUSTOMER: {
    AGENT_SEARCH: 'customers/agent/search',
    AGENT_DETAIL: (refCode: string) => `customers/agent/${refCode}`,
    WALLET_CHARGE: (refCode: string) => `customers/agent/${refCode}/wallet-charge`
  },
  STORE_NOTIFICATION: {
    BASE: 'store-notifications',
    READ: (id: number) => `store-notifications/${id}/read`,
    READ_ALL: 'store-notifications/read-all',
    GROUP: 'store-notifications/group',
    READ_GROUP: (group: string) => `store-notifications/read-all/${group}`
  },
  ACTIVITY_LOG: {
    STORE_SEARCH: 'activity-logs/store/search'
  },
  INVENTORY: {
    TRANSACTIONS_SEARCH: 'inventory/transactions/search',
    RECEIPTS: 'inventory/receipts',
    RECEIPTS_SEARCH: 'inventory/receipts/search',
    RECEIPT_DETAIL: (id: number) => `inventory/receipts/${id}`,
    STOCKTAKES: 'inventory/stocktakes',
    STOCKTAKES_SEARCH: 'inventory/stocktakes/search',
    STOCKTAKE_DETAIL: (id: number) => `inventory/stocktakes/${id}`,
    STOCK_SEARCH: 'inventory/stock/search',
    STOCK_SUMMARY: 'inventory/stock/summary'
  },
  SUPPLIER: {
    BASE: 'suppliers',
    SEARCH: 'suppliers/search',
    DETAIL: (id: number) => `suppliers/${id}`
  },
  REVENUE: {
    AGENT: 'revenue/agent',
    AGENT_TOP_PRODUCTS: 'revenue/agent/top-products',
    AGENT_PRODUCTS_SEARCH: 'revenue/agent/products/search',
    AGENT_DASHBOARD: 'revenue/agent/dashboard'
  },
  PROMOTION: {
    BASE: 'promotions',
    SEARCH: 'promotions/search',
    DETAIL: (id: number) => `promotions/${id}`,
    STATS: (id: number) => `promotions/${id}/stats`,
    PAUSE: (id: number) => `promotions/${id}/pause`,
    RESUME: (id: number) => `promotions/${id}/resume`,
    CANCEL: (id: number) => `promotions/${id}/cancel`,
    ACTIVE_BY_STORE: (storeRefCode: string) => `promotions/store/${storeRefCode}/active`,
    STORE_WIDE_DISCOUNT_ELIGIBILITY: (storeRefCode: string) => `promotions/store/${storeRefCode}/store-wide-discount-eligibility`
  },
  ORDER_LINK: {
    BASE: 'order-links',
    SEARCH: 'order-links/search',
    PAUSE: (id: number) => `order-links/${id}/pause`,
    RESUME: (id: number) => `order-links/${id}/resume`,
    END: (id: number) => `order-links/${id}/end`,
    EXTEND: (id: number) => `order-links/${id}/extend`,
    LOGS: (id: number) => `order-links/${id}/logs`,
    RESOLVE: (code: string) => `order-links/resolve/${encodeURIComponent(code)}`
  },
  LOYALTY: {
    STORE_SETTING: 'loyalty/store/setting',
    STORE_REWARDS: 'loyalty/store/rewards',
    STORE_REWARD: (id: number) => `loyalty/store/rewards/${id}`,
    CUSTOMER: (storeRefCode: string, deviceId: string | null) => deviceId
      ? `loyalty/guest/${encodeURIComponent(storeRefCode)}?deviceId=${encodeURIComponent(deviceId)}`
      : `loyalty/my/${encodeURIComponent(storeRefCode)}`,
    MY_REDEEM: 'loyalty/my/redeem',
    GUEST_REDEEM: 'loyalty/guest/redeem'
  },
  ORDER_REVIEW: {
    MY: 'order-reviews/my',
    GUEST: 'order-reviews/guest',
    BY_ORDERS: (orderIds: number[], deviceId: string | null) =>
      `order-reviews/${deviceId ? `guest?deviceId=${encodeURIComponent(deviceId)}&` : 'my?'}${orderIds.map(id => `orderIds=${id}`).join('&')}`,
    STORE_SEARCH: 'order-reviews/store/search',
    STORE_SUMMARY: 'order-reviews/store/summary',
    STORE_ORDER: (orderId: number) => `order-reviews/store/order/${orderId}`
  },
  WALLET: {
    MY: (deviceId: string | null) => `wallet/my${deviceId ? `?deviceId=${encodeURIComponent(deviceId)}` : ''}`,
    TOPUPS: 'wallet/topups',
    TOPUP: (code: string, deviceId: string | null) =>
      `wallet/topups/${encodeURIComponent(code)}${deviceId ? `?deviceId=${encodeURIComponent(deviceId)}` : ''}`,
    TOPUP_CANCEL: (code: string, deviceId: string | null) =>
      `wallet/topups/${encodeURIComponent(code)}/cancel${deviceId ? `?deviceId=${encodeURIComponent(deviceId)}` : ''}`
  },
  STORE_ROLE: {
    BASE: 'store-roles',
    PERMISSIONS: 'store-roles/permissions',
    DETAIL: (id: number) => `store-roles/${id}`
  },
  STORE_STAFF: {
    BASE: 'store-staffs',
    SEARCH: 'store-staffs/search',
    DETAIL: (id: number) => `store-staffs/${id}`
  },
  STORE_FINANCE: {
    BALANCE: 'store-finance/balance',
    BALANCE_TRANSACTIONS_SEARCH: 'store-finance/balance/transactions/search',
    DEBTS_SEARCH: 'store-finance/debts/search',
    DEBTS_SUMMARY: 'store-finance/debts/summary',
    DEBT_RESOLVE: (id: number) => `store-finance/debts/${id}/resolve`
  },
  PAYMENT_VOUCHER: {
    BASE: 'payment-vouchers',
    SEARCH: 'payment-vouchers/search',
    CANCEL: (id: number) => `payment-vouchers/${id}/cancel`
  },
  SEPAY: {
    STATUS: 'sepay/status',
    KEY: 'sepay/key',
    TOKEN: 'sepay/token',
    TRANSACTIONS_SEARCH: 'sepay/transactions/search',
    TRANSACTIONS_SYNC: 'sepay/transactions/sync',
    TRANSACTION_HANDLED: (id: number) => `sepay/transactions/${id}/handled`
  }
} as const;