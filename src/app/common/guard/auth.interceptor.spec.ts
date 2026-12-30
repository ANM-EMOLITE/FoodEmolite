import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environment/environment';
import { ServerWakeService } from '../services/server-wake.service';
import { authInterceptor } from './auth.interceptor';

const API = environment.apiUrl;
const PROBE = `${API}/chatbot/customer/status`;

describe('authInterceptor khi BE đang ngủ', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let wake: ServerWakeService;

  const block = (url: string) => backend.expectOne(url).error(new ProgressEvent('error'), { status: 0 });

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    wake = TestBed.inject(ServerWakeService);
  });

  afterEach(() => {
    backend.verify();
    vi.useRealTimers();
  });

  it('các request đọc chờ chung một lượt dò rồi tự gọi lại', () => {
    const results: unknown[] = [];
    http.get(`${API}/stores`).subscribe(x => results.push(x));
    http.get(`${API}/foods`).subscribe(x => results.push(x));
    block(`${API}/stores`);
    block(`${API}/foods`);
    expect(wake.waiting()).toBe(false);

    vi.advanceTimersByTime(1000);
    block(PROBE);
    expect(wake.waiting()).toBe(true);
    vi.advanceTimersByTime(4000);
    backend.expectOne(PROBE).flush({});

    expect(wake.waiting()).toBe(false);
    backend.expectOne(`${API}/stores`).flush('a');
    backend.expectOne(`${API}/foods`).flush('b');
    expect(results).toEqual(['a', 'b']);
  });

  it('danh sách gọi bằng POST /search cũng được gọi lại', () => {
    let result: unknown;
    http.post(`${API}/store-staffs/search`, {}).subscribe(x => (result = x));
    block(`${API}/store-staffs/search`);

    vi.advanceTimersByTime(4000);
    backend.expectOne(PROBE).flush({});
    backend.expectOne(`${API}/store-staffs/search`).flush('ok');
    expect(result).toBe('ok');
  });

  it('không tự gửi lại đơn hàng', () => {
    let failed = false;
    http.post(`${API}/orders`, {}).subscribe({ error: () => (failed = true) });
    block(`${API}/orders`);

    vi.advanceTimersByTime(10000);
    expect(failed).toBe(true);
    expect(wake.waiting()).toBe(false);
  });

  it('dừng lại và báo lỗi khi BE không thức', () => {
    let failed = false;
    http.get(`${API}/stores`).subscribe({ error: () => (failed = true) });
    block(`${API}/stores`);

    for (let i = 0; i < 30; i++) {
      vi.advanceTimersByTime(4000);
      block(PROBE);
    }

    expect(failed).toBe(true);
    expect(wake.waiting()).toBe(false);
  });
});
