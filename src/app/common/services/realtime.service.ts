import { Injectable, inject, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { environment } from '../../../environment/environment';
import { ServerWakeService } from './server-wake.service';
import {
    FoodQuantityChangedNotification,
    NewOrderNotification,
    OrderStatusChangedNotification,
    PromotionStatusChangedNotification
} from '../models/realtime.model';
import { StockAlertNotification } from '../models/store-notification.model';
import { OrderLinkStatusChangedNotification } from '../models/order-link.model';
import { CustomerNotification } from '../models/customer-notification.model';

/**
 * Shared SignalR connection for the whole app. Any feature area can inject this
 * service, call connect() + joinStoreGroup() once, and subscribe to the exposed
 * streams (or add a new stream here when a new realtime event is introduced).
 */
@Injectable({
    providedIn: 'root'
})
export class RealtimeService {
    private readonly serverWakeService = inject(ServerWakeService);
    private hubConnection: signalR.HubConnection | null = null;
    private joinedStoreRefCode: string | null = null;
    private joinedPublicStoreRefCode: string | null = null;

    readonly isConnected = signal(false);

    private readonly newOrderSubject = new Subject<NewOrderNotification>();
    private readonly foodQuantityChangedSubject = new Subject<FoodQuantityChangedNotification>();
    private readonly promotionStatusChangedSubject = new Subject<PromotionStatusChangedNotification>();

    readonly newOrder$ = this.newOrderSubject.asObservable();
    readonly foodQuantityChanged$ = this.foodQuantityChangedSubject.asObservable();
    readonly promotionStatusChanged$ = this.promotionStatusChangedSubject.asObservable();

    private readonly stockAlertSubject = new Subject<StockAlertNotification>();
    readonly stockAlert$ = this.stockAlertSubject.asObservable();

    private readonly orderLinkStatusChangedSubject = new Subject<OrderLinkStatusChangedNotification>();
    readonly orderLinkStatusChanged$ = this.orderLinkStatusChangedSubject.asObservable();

    private readonly orderStatusChangedSubject = new Subject<OrderStatusChangedNotification>();
    /** Đơn của chính khách vừa đổi trạng thái (cửa hàng xác nhận thanh toán, huỷ, cập nhật giá). */
    readonly orderStatusChanged$ = this.orderStatusChangedSubject.asObservable();

    private readonly storeOrderStatusChangedSubject = new Subject<OrderStatusChangedNotification>();
    readonly storeOrderStatusChanged$ = this.storeOrderStatusChangedSubject.asObservable();

    private readonly bankTransactionReceivedSubject = new Subject<void>();
    readonly bankTransactionReceived$ = this.bankTransactionReceivedSubject.asObservable();

    private readonly orderPaidSubject = new Subject<OrderStatusChangedNotification>();
    /** Đơn của cửa hàng vừa được tự xác nhận từ biến động số dư ngân hàng. */
    readonly orderPaid$ = this.orderPaidSubject.asObservable();

    private readonly customerNotificationSubject = new Subject<CustomerNotification>();
    readonly customerNotification$ = this.customerNotificationSubject.asObservable();

    private customerGroupDeviceId: string | null | undefined = undefined;

    connect(): void {
        if (this.hubConnection) {
            return;
        }

        const hubUrl = `${environment.apiUrl.replace(/\/api\/?$/, '')}/hubs/notification`;

        this.hubConnection = new signalR.HubConnectionBuilder()
            .withUrl(hubUrl, {
                accessTokenFactory: () => localStorage.getItem('access_token') ?? '',
                withCredentials: false
            })
            .withAutomaticReconnect()
            .build();

        this.hubConnection.on('NewOrder', (payload: NewOrderNotification) => {
            this.newOrderSubject.next(payload);
        });

        this.hubConnection.on('FoodQuantityChanged', (payload: FoodQuantityChangedNotification) => {
            this.foodQuantityChangedSubject.next(payload);
        });

        this.hubConnection.on('StockAlert', (payload: StockAlertNotification) => {
            this.stockAlertSubject.next(payload);
        });

        this.hubConnection.on('PromotionStatusChanged', (payload: PromotionStatusChangedNotification) => {
            this.promotionStatusChangedSubject.next(payload);
        });

        this.hubConnection.on('OrderLinkStatusChanged', (payload: OrderLinkStatusChangedNotification) => {
            this.orderLinkStatusChangedSubject.next(payload);
        });

        this.hubConnection.on('OrderStatusChanged', (payload: OrderStatusChangedNotification) => {
            this.orderStatusChangedSubject.next(payload);
        });

        this.hubConnection.on('CustomerNotification', (payload: CustomerNotification) => {
            this.customerNotificationSubject.next(payload);
        });

        this.hubConnection.on('StoreOrderStatusChanged', (payload: OrderStatusChangedNotification) => {
            this.storeOrderStatusChangedSubject.next(payload);
        });

        this.hubConnection.on('BankTransactionReceived', () => this.bankTransactionReceivedSubject.next());

        this.hubConnection.on('OrderPaid', (payload: OrderStatusChangedNotification) => {
            this.orderPaidSubject.next(payload);
        });

        this.hubConnection.onreconnected(() => {
            this.isConnected.set(true);
            this.rejoinStoreGroup();
            this.rejoinPublicStoreGroup();
            this.rejoinCustomerGroup();
        });

        this.hubConnection.onclose(() => {
            this.isConnected.set(false);
        });

        // BE đang ngủ thì chờ nó thức rồi nối lại một lần.
        this.start(() => this.serverWakeService.ready$.subscribe({ next: () => this.start(), error: () => undefined }));
    }

    private start(onFail?: () => void): void {
        this.hubConnection
            ?.start()
            .then(() => {
                this.isConnected.set(true);
                this.rejoinStoreGroup();
                this.rejoinPublicStoreGroup();
                this.rejoinCustomerGroup();
            })
            .catch(() => {
                this.isConnected.set(false);
                onFail?.();
            });
    }

    /** Group dành cho đại lý (chủ store) — cần đăng nhập, nhận cả thông báo đơn hàng mới. */
    joinStoreGroup(storeRefCode: string): void {
        this.joinedStoreRefCode = storeRefCode;
        this.rejoinStoreGroup();
    }

    /** Group công khai — dùng cho trang khách hàng (kể cả khách vãng lai) để nhận giá/tồn kho/KM realtime. */
    joinPublicStoreGroup(storeRefCode: string): void {
        this.joinedPublicStoreRefCode = storeRefCode;
        this.rejoinPublicStoreGroup();
    }

    leavePublicStoreGroup(): void {
        const storeRefCode = this.joinedPublicStoreRefCode;
        this.joinedPublicStoreRefCode = null;

        if (storeRefCode && this.hubConnection?.state === signalR.HubConnectionState.Connected) {
            this.hubConnection.invoke('LeavePublicStoreGroup', storeRefCode).catch(() => {});
        }
    }

    /** Nhận cập nhật đơn của chính khách: đã đăng nhập thì BE lấy tài khoản từ token, khách vãng lai truyền guest token. */
    joinCustomerGroup(deviceId: string | null): void {
        this.customerGroupDeviceId = deviceId;
        this.rejoinCustomerGroup();
    }

    disconnect(): void {
        this.joinedStoreRefCode = null;
        this.joinedPublicStoreRefCode = null;
        this.customerGroupDeviceId = undefined;

        const connection = this.hubConnection;
        this.hubConnection = null;
        this.isConnected.set(false);

        connection?.stop();
    }

    private rejoinStoreGroup(): void {
        if (!this.joinedStoreRefCode) {
            return;
        }

        if (this.hubConnection?.state !== signalR.HubConnectionState.Connected) {
            return;
        }

        this.hubConnection
            .invoke('JoinStoreGroup', this.joinedStoreRefCode)
            .catch(() => {});
    }

    private rejoinCustomerGroup(): void {
        if (this.customerGroupDeviceId === undefined) {
            return;
        }

        if (this.hubConnection?.state !== signalR.HubConnectionState.Connected) {
            return;
        }

        this.hubConnection
            .invoke('JoinCustomerGroup', this.customerGroupDeviceId)
            .catch(() => {});
    }

    private rejoinPublicStoreGroup(): void {
        if (!this.joinedPublicStoreRefCode) {
            return;
        }

        if (this.hubConnection?.state !== signalR.HubConnectionState.Connected) {
            return;
        }

        this.hubConnection
            .invoke('JoinPublicStoreGroup', this.joinedPublicStoreRefCode)
            .catch(() => {});
    }
}
