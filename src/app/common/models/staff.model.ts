export interface PermissionItem {
  code: string;
  name: string;
  /** Các quyền phải có trước (VD: sửa nhân viên cần xem danh sách và xem chi tiết). */
  requires: string[];
}

export interface PermissionFeature {
  name: string;
  permissions: PermissionItem[];
}

export interface PermissionGroup {
  name: string;
  features: PermissionFeature[];
}

export interface StoreRoleResponse {
  id: number;
  roleName: string;
  description: string | null;
  /** Vai trò cố định (Thu ngân, Thủ kho): không đổi tên, không xoá. */
  isFixed: boolean;
  staffCount: number;
  permissions: string[];
  /** Người đang đăng nhập có đủ quyền để sửa, xoá hoặc giao vai trò này. */
  canManage: boolean;
}

export interface SaveStoreRoleRequest {
  roleName: string;
  description: string | null;
  permissions: string[];
}

export interface StoreStaffSearchRequest {
  keyword: string | null;
  roleId: number | null;
}

export interface StoreStaffResponse {
  id: number;
  staffCode: string;
  fullName: string;
  phoneNumber: string | null;
  email: string;
  username: string;
  roleId: number;
  roleName: string;
  createdAt: string;
  isSelf: boolean;
  canManage: boolean;
}

export interface SaveStoreStaffRequest {
  fullName: string;
  phoneNumber: string | null;
  email: string;
  username: string;
  password: string | null;
  roleId: number;
}
