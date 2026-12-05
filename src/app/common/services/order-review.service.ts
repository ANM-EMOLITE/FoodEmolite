import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse, BaseTableResponse } from '../models/base-response.model';
import { BaseSearchRequest } from '../models/base-search.model';
import {
    CreateOrderReviewRequest,
    OrderReview,
    OrderReviewSearchRequest,
    OrderReviewSummary
} from '../models/order-review.model';

@Injectable({
    providedIn: 'root'
})
export class OrderReviewService {
    private readonly apiService = inject(ApiService);

    create(request: CreateOrderReviewRequest, deviceId: string | null): Observable<BaseResponse<OrderReview>> {
        const form = new FormData();
        form.append('orderId', String(request.orderId));
        form.append('rating', String(request.rating));
        request.reasons.forEach(reason => form.append('reasons', reason));
        form.append('comment', request.comment);
        request.images.forEach(image => form.append('images', image));
        if (deviceId) form.append('deviceId', deviceId);

        return this.apiService.post<BaseResponse<OrderReview>, FormData>(
            deviceId ? API_ENDPOINT.ORDER_REVIEW.GUEST : API_ENDPOINT.ORDER_REVIEW.MY,
            form
        );
    }

    getByOrders(orderIds: number[], deviceId: string | null): Observable<BaseResponse<OrderReview[]>> {
        return this.apiService.get<BaseResponse<OrderReview[]>>(API_ENDPOINT.ORDER_REVIEW.BY_ORDERS(orderIds, deviceId));
    }

    search(request: BaseSearchRequest<OrderReviewSearchRequest>): Observable<BaseTableResponse<OrderReview>> {
        return this.apiService.post<BaseTableResponse<OrderReview>, BaseSearchRequest<OrderReviewSearchRequest>>(
            API_ENDPOINT.ORDER_REVIEW.STORE_SEARCH,
            request
        );
    }

    getSummary(): Observable<BaseResponse<OrderReviewSummary>> {
        return this.apiService.get<BaseResponse<OrderReviewSummary>>(API_ENDPOINT.ORDER_REVIEW.STORE_SUMMARY);
    }

    getByOrderForAgent(orderId: number): Observable<BaseResponse<OrderReview | null>> {
        return this.apiService.get<BaseResponse<OrderReview | null>>(API_ENDPOINT.ORDER_REVIEW.STORE_ORDER(orderId));
    }
}
