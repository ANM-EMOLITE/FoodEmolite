export interface BaseResponse<T> {
  isSuccess: boolean;
  message: string;
  data: T | null;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  input: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  expiredAt: string;
}

export interface DeviceLoginRequest {
  deviceId: string;
  deviceSecret: string;
}

export interface GuestSyncRequest {
  deviceId: string;
}

export interface GuestSyncPreview {
  needsSync: boolean;
  customerName: string | null;
  balance: number;
  orderCount: number;
  accountBalance: number;
  accountOrderCount: number;
}

export interface GuestSyncResult {
  deviceSecret: string;
  orderCount: number;
  balance: number;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface CurrentUserResponse {
  id: number;
  refCode: string;
  username: string;
  email: string;
  /** Agent = chủ cửa hàng, Staff = nhân viên cửa hàng, User = khách. */
  role?: string;
  /** Tên vai trò của nhân viên trong cửa hàng (VD: Thu ngân). */
  storeRoleName?: string | null;
  /** Mã các quyền được dùng trong khu vực quản lý. */
  permissions?: string[];
}