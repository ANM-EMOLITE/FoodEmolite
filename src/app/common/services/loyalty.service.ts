import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse } from '../models/base-response.model';
import { CustomerLoyalty, LoyaltyReward, LoyaltySetting, SaveLoyaltyRewardRequest } from '../models/loyalty.model';

@Injectable({
    providedIn: 'root'
})
export class LoyaltyService {
    private readonly apiService = inject(ApiService);

    getSetting(): Observable<BaseResponse<LoyaltySetting>> {
        return this.apiService.get<BaseResponse<LoyaltySetting>>(API_ENDPOINT.LOYALTY.STORE_SETTING);
    }

    updateSetting(request: LoyaltySetting): Observable<BaseResponse<LoyaltySetting>> {
        return this.apiService.put<BaseResponse<LoyaltySetting>, LoyaltySetting>(API_ENDPOINT.LOYALTY.STORE_SETTING, request);
    }

    getRewards(): Observable<BaseResponse<LoyaltyReward[]>> {
        return this.apiService.get<BaseResponse<LoyaltyReward[]>>(API_ENDPOINT.LOYALTY.STORE_REWARDS);
    }

    saveReward(id: number | null, request: SaveLoyaltyRewardRequest): Observable<BaseResponse<LoyaltyReward>> {
        return id
            ? this.apiService.put<BaseResponse<LoyaltyReward>, SaveLoyaltyRewardRequest>(API_ENDPOINT.LOYALTY.STORE_REWARD(id), request)
            : this.apiService.post<BaseResponse<LoyaltyReward>, SaveLoyaltyRewardRequest>(API_ENDPOINT.LOYALTY.STORE_REWARDS, request);
    }

    deleteReward(id: number): Observable<BaseResponse<string>> {
        return this.apiService.delete<BaseResponse<string>>(API_ENDPOINT.LOYALTY.STORE_REWARD(id));
    }

    getCustomerLoyalty(storeRefCode: string, deviceId: string | null): Observable<BaseResponse<CustomerLoyalty>> {
        return this.apiService.get<BaseResponse<CustomerLoyalty>>(API_ENDPOINT.LOYALTY.CUSTOMER(storeRefCode, deviceId));
    }

    redeem(storeRefCode: string, rewardId: number, deviceId: string | null): Observable<BaseResponse<string>> {
        return this.apiService.post<BaseResponse<string>, object>(
            deviceId ? API_ENDPOINT.LOYALTY.GUEST_REDEEM : API_ENDPOINT.LOYALTY.MY_REDEEM,
            { storeRefCode, rewardId, deviceId }
        );
    }
}
