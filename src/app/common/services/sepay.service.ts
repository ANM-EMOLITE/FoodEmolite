import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse, BaseTableResponse } from '../models/base-response.model';
import { BaseSearchRequest } from '../models/base-search.model';
import { BankTransaction, BankTransactionSearchRequest, SePayStatus } from '../models/sepay.model';

@Injectable({
    providedIn: 'root'
})
export class SePayService {
    private readonly apiService = inject(ApiService);

    getStatus(): Observable<BaseResponse<SePayStatus>> {
        return this.apiService.get<BaseResponse<SePayStatus>>(API_ENDPOINT.SEPAY.STATUS);
    }

    generateKey(): Observable<BaseResponse<SePayStatus>> {
        return this.apiService.post<BaseResponse<SePayStatus>, object>(API_ENDPOINT.SEPAY.KEY, {});
    }

    disconnect(): Observable<BaseResponse<string>> {
        return this.apiService.delete<BaseResponse<string>>(API_ENDPOINT.SEPAY.KEY);
    }

    saveApiToken(apiToken: string | null): Observable<BaseResponse<string>> {
        return this.apiService.put<BaseResponse<string>, { apiToken: string | null }>(API_ENDPOINT.SEPAY.TOKEN, { apiToken });
    }

    searchTransactions(request: BaseSearchRequest<BankTransactionSearchRequest>): Observable<BaseResponse<BaseTableResponse<BankTransaction>>> {
        return this.apiService.post<BaseResponse<BaseTableResponse<BankTransaction>>, BaseSearchRequest<BankTransactionSearchRequest>>(
            API_ENDPOINT.SEPAY.TRANSACTIONS_SEARCH,
            request
        );
    }

    syncTransactions(fromDate: string | null, toDate: string | null): Observable<BaseResponse<number>> {
        return this.apiService.post<BaseResponse<number>, object>(API_ENDPOINT.SEPAY.TRANSACTIONS_SYNC, { fromDate, toDate });
    }

    markHandled(id: number): Observable<BaseResponse<string>> {
        return this.apiService.put<BaseResponse<string>, object>(API_ENDPOINT.SEPAY.TRANSACTION_HANDLED(id), {});
    }
}
