import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse, BaseTableResponse } from '../models/base-response.model';
import { BaseSearchRequest } from '../models/base-search.model';
import {
    OrderDebt,
    OrderDebtSearchRequest,
    OrderDebtSummary,
    ResolveStoreDebtRequest,
    StoreBalanceSummary,
    StoreBalanceTransaction,
    StoreBalanceTransactionSearchRequest
} from '../models/store-finance.model';

@Injectable({
    providedIn: 'root'
})
export class StoreFinanceService {
    private readonly apiService = inject(ApiService);

    getBalance(): Observable<BaseResponse<StoreBalanceSummary>> {
        return this.apiService.get<BaseResponse<StoreBalanceSummary>>(API_ENDPOINT.STORE_FINANCE.BALANCE);
    }

    searchBalanceTransactions(request: BaseSearchRequest<StoreBalanceTransactionSearchRequest>): Observable<BaseTableResponse<StoreBalanceTransaction>> {
        return this.apiService.post<BaseTableResponse<StoreBalanceTransaction>, BaseSearchRequest<StoreBalanceTransactionSearchRequest>>(
            API_ENDPOINT.STORE_FINANCE.BALANCE_TRANSACTIONS_SEARCH,
            request
        );
    }

    searchDebts(request: BaseSearchRequest<OrderDebtSearchRequest>): Observable<BaseTableResponse<OrderDebt>> {
        return this.apiService.post<BaseTableResponse<OrderDebt>, BaseSearchRequest<OrderDebtSearchRequest>>(
            API_ENDPOINT.STORE_FINANCE.DEBTS_SEARCH,
            request
        );
    }

    getDebtSummary(): Observable<BaseResponse<OrderDebtSummary>> {
        return this.apiService.get<BaseResponse<OrderDebtSummary>>(API_ENDPOINT.STORE_FINANCE.DEBTS_SUMMARY);
    }

    resolveStoreDebt(id: number, request: ResolveStoreDebtRequest): Observable<BaseResponse<string>> {
        return this.apiService.put<BaseResponse<string>, ResolveStoreDebtRequest>(API_ENDPOINT.STORE_FINANCE.DEBT_RESOLVE(id), request);
    }
}
