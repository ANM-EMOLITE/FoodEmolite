import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse, BaseTableResponse } from '../models/base-response.model';
import { BaseSearchRequest } from '../models/base-search.model';
import {
    CreateOrderLinkRequest,
    OrderLinkLog,
    OrderLinkResponse,
    OrderLinkSearchRequest,
    ResolveOrderLinkResponse
} from '../models/order-link.model';

@Injectable({
    providedIn: 'root'
})
export class OrderLinkService {
    private readonly apiService = inject(ApiService);

    search(request: BaseSearchRequest<OrderLinkSearchRequest>): Observable<BaseTableResponse<OrderLinkResponse>> {
        return this.apiService.post<BaseTableResponse<OrderLinkResponse>, BaseSearchRequest<OrderLinkSearchRequest>>(
            API_ENDPOINT.ORDER_LINK.SEARCH,
            request
        );
    }

    create(request: CreateOrderLinkRequest): Observable<BaseResponse<OrderLinkResponse>> {
        return this.apiService.post<BaseResponse<OrderLinkResponse>, CreateOrderLinkRequest>(API_ENDPOINT.ORDER_LINK.BASE, request);
    }

    extend(id: number, minutes: number): Observable<BaseResponse<string>> {
        return this.apiService.put<BaseResponse<string>, object>(API_ENDPOINT.ORDER_LINK.EXTEND(id), { minutes });
    }

    pause(id: number): Observable<BaseResponse<string>> {
        return this.apiService.put<BaseResponse<string>, object>(API_ENDPOINT.ORDER_LINK.PAUSE(id), {});
    }

    resume(id: number): Observable<BaseResponse<string>> {
        return this.apiService.put<BaseResponse<string>, object>(API_ENDPOINT.ORDER_LINK.RESUME(id), {});
    }

    end(id: number): Observable<BaseResponse<string>> {
        return this.apiService.put<BaseResponse<string>, object>(API_ENDPOINT.ORDER_LINK.END(id), {});
    }

    getLogs(id: number): Observable<BaseResponse<OrderLinkLog[]>> {
        return this.apiService.get<BaseResponse<OrderLinkLog[]>>(API_ENDPOINT.ORDER_LINK.LOGS(id));
    }

    resolve(code: string): Observable<BaseResponse<ResolveOrderLinkResponse>> {
        return this.apiService.get<BaseResponse<ResolveOrderLinkResponse>>(API_ENDPOINT.ORDER_LINK.RESOLVE(code));
    }
}
