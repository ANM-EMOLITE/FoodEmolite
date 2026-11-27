export interface ActivityLogResponse {
  id: number;
  actorType: string;
  actorId?: number | null;
  actorName?: string | null;
  action: string;
  description: string;
  targetType?: string | null;
  targetId?: number | null;
  createdAt: string;
}

export interface ActivityLogSearchRequest {
  keyword?: string | null;
  action?: string | null;
  /** Nhóm thao tác: CREATE | UPDATE | DELETE | OTHER. */
  actionGroup?: string | null;
  includeOrders?: boolean;
  fromDate?: string | null;
  toDate?: string | null;
}
