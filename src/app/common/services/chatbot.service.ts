import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse } from '../models/base-response.model';
import { CustomerChatRequest, CustomerChatResponse } from '../models/chatbot.model';

@Injectable({
    providedIn: 'root'
})
export class ChatbotService {
    private readonly apiService = inject(ApiService);

    isCustomerChatEnabled(): Observable<BaseResponse<boolean>> {
        return this.apiService.get<BaseResponse<boolean>>(API_ENDPOINT.CHATBOT.CUSTOMER_STATUS);
    }

    sendCustomerMessage(request: CustomerChatRequest): Observable<BaseResponse<CustomerChatResponse>> {
        return this.apiService.post<BaseResponse<CustomerChatResponse>, CustomerChatRequest>(API_ENDPOINT.CHATBOT.CUSTOMER, request);
    }
}
