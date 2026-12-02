import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ENDPOINT } from '../constants/api-endpoint';
import { ApiService } from '../constants/api.service';
import { BaseResponse } from '../models/base-response.model';
import { CreateWalletTopupRequest, WalletSummary, WalletTopup } from '../models/wallet.model';
import { AuthService } from './auth.service';
import { GuestService } from './guest.service';

@Injectable({
  providedIn: 'root'
})
export class WalletService {
  private readonly apiService = inject(ApiService);
  private readonly authService = inject(AuthService);
  private readonly guestService = inject(GuestService);

  /** Khách vãng lai định danh ví theo guest token; đã đăng nhập thì BE lấy theo tài khoản. */
  private deviceId(): string | null {
    return this.authService.isLoggedIn() ? null : this.guestService.guestToken();
  }

  getMyWallet(): Observable<BaseResponse<WalletSummary>> {
    return this.apiService.get<BaseResponse<WalletSummary>>(API_ENDPOINT.WALLET.MY(this.deviceId()));
  }

  createTopup(amount: number): Observable<BaseResponse<WalletTopup>> {
    return this.apiService.post<BaseResponse<WalletTopup>, CreateWalletTopupRequest>(API_ENDPOINT.WALLET.TOPUPS, {
      amount,
      deviceId: this.deviceId(),
      customerName: this.guestService.customerName() || null
    });
  }

  getTopup(code: string): Observable<BaseResponse<WalletTopup>> {
    return this.apiService.get<BaseResponse<WalletTopup>>(API_ENDPOINT.WALLET.TOPUP(code, this.deviceId()));
  }

  cancelTopup(code: string): Observable<BaseResponse<string>> {
    return this.apiService.put<BaseResponse<string>, null>(API_ENDPOINT.WALLET.TOPUP_CANCEL(code, this.deviceId()), null);
  }

  buildQrUrl(topup: WalletTopup): string {
    const params = new URLSearchParams({
      amount: String(topup.amount),
      addInfo: topup.code,
      accountName: topup.accountName ?? ''
    });
    return `https://img.vietqr.io/image/${topup.bankCode}-${topup.accountNumber}-compact2.png?${params.toString()}`;
  }
}
