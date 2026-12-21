import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse, BaseTableResponse } from '../models/base-response.model';
import { BaseSearchRequest } from '../models/base-search.model';
import {
  PermissionGroup,
  SaveStoreRoleRequest,
  SaveStoreStaffRequest,
  StoreRoleResponse,
  StoreStaffResponse,
  StoreStaffSearchRequest
} from '../models/staff.model';

@Injectable({
  providedIn: 'root'
})
export class StaffService {
  private readonly apiService = inject(ApiService);

  getPermissions(): Observable<BaseResponse<PermissionGroup[]>> {
    return this.apiService.get<BaseResponse<PermissionGroup[]>>(API_ENDPOINT.STORE_ROLE.PERMISSIONS);
  }

  getRoles(): Observable<BaseResponse<StoreRoleResponse[]>> {
    return this.apiService.get<BaseResponse<StoreRoleResponse[]>>(API_ENDPOINT.STORE_ROLE.BASE);
  }

  createRole(request: SaveStoreRoleRequest): Observable<BaseResponse<string>> {
    return this.apiService.post<BaseResponse<string>, SaveStoreRoleRequest>(API_ENDPOINT.STORE_ROLE.BASE, request);
  }

  updateRole(id: number, request: SaveStoreRoleRequest): Observable<BaseResponse<string>> {
    return this.apiService.put<BaseResponse<string>, SaveStoreRoleRequest>(API_ENDPOINT.STORE_ROLE.DETAIL(id), request);
  }

  deleteRole(id: number): Observable<BaseResponse<string>> {
    return this.apiService.delete<BaseResponse<string>>(API_ENDPOINT.STORE_ROLE.DETAIL(id));
  }

  searchStaffs(request: BaseSearchRequest<StoreStaffSearchRequest>): Observable<BaseTableResponse<StoreStaffResponse>> {
    return this.apiService.post<BaseTableResponse<StoreStaffResponse>, BaseSearchRequest<StoreStaffSearchRequest>>(
      API_ENDPOINT.STORE_STAFF.SEARCH,
      request
    );
  }

  createStaff(request: SaveStoreStaffRequest): Observable<BaseResponse<string>> {
    return this.apiService.post<BaseResponse<string>, SaveStoreStaffRequest>(API_ENDPOINT.STORE_STAFF.BASE, request);
  }

  updateStaff(id: number, request: SaveStoreStaffRequest): Observable<BaseResponse<string>> {
    return this.apiService.put<BaseResponse<string>, SaveStoreStaffRequest>(API_ENDPOINT.STORE_STAFF.DETAIL(id), request);
  }

  deleteStaff(id: number): Observable<BaseResponse<string>> {
    return this.apiService.delete<BaseResponse<string>>(API_ENDPOINT.STORE_STAFF.DETAIL(id));
  }
}
