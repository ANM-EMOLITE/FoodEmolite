import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, of, retry, share, switchMap, throwError, timer } from 'rxjs';
import { environment } from '../../../environment/environment';
import { API_ENDPOINT } from '../constants/api-endpoint';

const CHECK_DELAY = 1000;
const RETRY_DELAY = 3000;
const MAX_CHECKS = 30;

/** BE gói miễn phí ngủ khi vắng khách; lúc đó Render trả 429 không kèm CORS nên trình duyệt chỉ thấy status 0. */
@Injectable({
  providedIn: 'root'
})
export class ServerWakeService {
  /** Đi thẳng backend để không quay lại interceptor đang chờ chính service này. */
  private readonly http = new HttpClient(inject(HttpBackend));

  readonly waiting = signal(false);

  /** Mọi request lỗi dùng chung một lượt dò, vì gọi dồn dập sẽ bị Render chặn lâu hơn. */
  readonly ready$: Observable<unknown> = timer(CHECK_DELAY).pipe(
    switchMap(() => this.http.get(`${environment.apiUrl}/${API_ENDPOINT.CHATBOT.CUSTOMER_STATUS}`)),
    catchError((error: HttpErrorResponse) => {
      // Có mã lỗi nghĩa là BE đã trả lời, tức là đã thức.
      if (error.status) return of(null);

      this.waiting.set(true);
      return throwError(() => error);
    }),
    retry({ count: MAX_CHECKS - 1, delay: RETRY_DELAY }),
    finalize(() => this.waiting.set(false)),
    share()
  );
}
