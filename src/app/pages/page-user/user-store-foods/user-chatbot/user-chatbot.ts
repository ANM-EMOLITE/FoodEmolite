import { DatePipe } from '@angular/common';
import { Component, computed, effect, ElementRef, HostListener, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { finalize } from 'rxjs';
import { URL_ENDPOINT } from '../../../../common/constants/url-endpoint';
import { OrderStatus } from '../../../../common/enums/order.enum';
import { ChatCart, ChatCartItem, ChatPage, ChatPayment } from '../../../../common/models/chatbot.model';
import { ChatbotService } from '../../../../common/services/chatbot.service';
import { OrderService } from '../../../../common/services/order.service';
import { RealtimeService } from '../../../../common/services/realtime.service';

interface PaymentCard extends ChatPayment {
    status: OrderStatus;
}

interface ChatMessage {
    from: 'customer' | 'bot';
    text: string;
    isError?: boolean;
    /** Tên các món vừa được bỏ vào giỏ. */
    addedItems?: string[];
    payments?: PaymentCard[];
    pages?: ChatPage[];
}

interface SavedChat {
    conversationId: string | null;
    messages: ChatMessage[];
}

interface Position {
    x: number;
    y: number;
}

const BUTTON_SIZE = 68;
const SCREEN_GAP = 8;
const DRAG_DISTANCE = 6;
const SNAP_DISTANCE = 60;
const PANEL_WIDTH = 384;
const PANEL_HEIGHT = 560;
const PANEL_MIN_HEIGHT = 420;
const PANEL_GAP = 12;
const POSITION_KEY = 'chatbot_button_position';

@Component({
    selector: 'app-user-chatbot',
    imports: [DatePipe, LucideAngularModule],
    templateUrl: './user-chatbot.html',
    styleUrl: './user-chatbot.css'
})
export class UserChatbotComponent {
    private readonly chatbotService = inject(ChatbotService);
    private readonly orderService = inject(OrderService);
    private readonly router = inject(Router);

    storeRefCode = input.required<string>();
    storeName = input<string>('');
    storePhone = input<string | null | undefined>(null);
    deviceId = input<string | null>(null);
    cart = input.required<ChatCart>();

    cartItemsAdded = output<ChatCartItem[]>();
    checkout = output<void>();

    readonly OrderStatus = OrderStatus;
    readonly maxLength = 500;
    readonly suggestions = ['Quán có món gì ngon?', 'Đang có khuyến mãi gì không?', 'Gửi lại mã QR thanh toán', 'Xem đơn đã đặt ở đâu?'];
    readonly pages: Record<ChatPage, { label: string; path: string[] }> = {
        CHECKOUT: { label: 'Đặt đơn', path: [] },
        HISTORY: { label: 'Mở Lịch sử', path: ['/', URL_ENDPOINT.USER, URL_ENDPOINT.USER_HISTORY] },
        DELIVERY_INFO: { label: 'Mở Thông tin nhận hàng', path: ['/', URL_ENDPOINT.USER, URL_ENDPOINT.USER_DELIVERY_INFO] },
        WALLET: { label: 'Mở Ví', path: ['/', URL_ENDPOINT.USER, URL_ENDPOINT.USER_WALLET] },
        LOGIN: { label: 'Đăng nhập', path: ['/', URL_ENDPOINT.LOGIN] }
    };

    readonly enabled = signal(false);
    readonly isOpen = signal(false);
    readonly sending = signal(false);
    readonly draft = signal('');
    readonly messages = signal<ChatMessage[]>([]);

    /** Vị trí khách kéo icon tới; null là góc phải mặc định. */
    readonly position = signal<Position | null>(this.readPosition());
    private readonly screen = signal({ width: window.innerWidth, height: window.innerHeight });
    private readonly defaultPosition = computed<Position>(() => {
        const { width, height } = this.screen();
        // Màn hình rộng có nút Đặt đơn ở góc dưới bên phải, icon nằm ngay trên nút đó.
        return { x: width - BUTTON_SIZE - 16, y: height - BUTTON_SIZE - (width >= 1024 ? 68 : 16) };
    });
    readonly buttonPosition = computed<Position>(() => {
        const { x, y } = this.position() ?? this.defaultPosition();
        const { width, height } = this.screen();

        return {
            x: Math.max(SCREEN_GAP, Math.min(x, width - BUTTON_SIZE - SCREEN_GAP)),
            y: Math.max(SCREEN_GAP, Math.min(y, height - BUTTON_SIZE - SCREEN_GAP))
        };
    });

    /** Khung chat bám theo icon: ưu tiên phía trên hoặc dưới, không đủ chỗ thì sang bên cạnh. Điện thoại dùng khung trượt từ dưới lên. */
    readonly panelPosition = computed(() => {
        const { width, height } = this.screen();
        if (width < 640) return null;

        const { x, y } = this.buttonPosition();
        const isLeft = x + BUTTON_SIZE / 2 < width / 2;
        const above = y - PANEL_GAP - SCREEN_GAP;
        const below = height - y - BUTTON_SIZE - PANEL_GAP - SCREEN_GAP;

        if (Math.max(above, below) >= PANEL_MIN_HEIGHT) {
            const isAbove = above >= PANEL_MIN_HEIGHT;
            const panelHeight = Math.min(PANEL_HEIGHT, isAbove ? above : below);

            return {
                left: isLeft ? x : x + BUTTON_SIZE - PANEL_WIDTH,
                top: isAbove ? y - PANEL_GAP - panelHeight : y + BUTTON_SIZE + PANEL_GAP,
                height: panelHeight,
                origin: `${isAbove ? 'bottom' : 'top'} ${isLeft ? 'left' : 'right'}`
            };
        }

        const panelHeight = Math.min(PANEL_HEIGHT, height - 2 * SCREEN_GAP);
        const middle = y + BUTTON_SIZE / 2;
        const top = Math.max(SCREEN_GAP, Math.min(middle - panelHeight / 2, height - panelHeight - SCREEN_GAP));

        return {
            left: isLeft ? x + BUTTON_SIZE + PANEL_GAP : x - PANEL_GAP - PANEL_WIDTH,
            top,
            height: panelHeight,
            origin: `${isLeft ? 'left' : 'right'} ${middle - top}px`
        };
    });

    private drag: { startX: number; startY: number; offsetX: number; offsetY: number; moved: boolean } | null = null;
    private skipClick = false;
    private conversationId: string | null = null;
    private readonly messageList = viewChild<ElementRef<HTMLElement>>('messageList');
    private readonly messageInput = viewChild<ElementRef<HTMLTextAreaElement>>('messageInput');

    constructor() {
        this.chatbotService.isCustomerChatEnabled().subscribe({
            next: response => this.enabled.set(response.isSuccess && !!response.data),
            error: () => this.enabled.set(false)
        });

        effect(() => {
            const store = this.storeRefCode();
            untracked(() => this.restore(store));
        });

        effect(() => {
            this.messages().length;
            this.sending();
            const list = this.messageList()?.nativeElement;
            if (list) setTimeout(() => list.scrollTo({ top: list.scrollHeight }));
        });

        effect(() => this.messageInput()?.nativeElement.focus({ preventScroll: true }));

        const realtimeService = inject(RealtimeService);
        realtimeService.orderPaid$.pipe(takeUntilDestroyed()).subscribe(({ orderCode }) => this.updatePayment(orderCode, OrderStatus.Paid));
        realtimeService.orderStatusChanged$.pipe(takeUntilDestroyed()).subscribe(({ orderCode, orderStatus }) => this.updatePayment(orderCode, orderStatus));
    }

    @HostListener('window:resize')
    onResize(): void {
        this.screen.set({ width: window.innerWidth, height: window.innerHeight });
    }

    startDrag(event: PointerEvent): void {
        if (event.button !== 0) return;

        const button = event.currentTarget as HTMLElement;
        const rect = button.getBoundingClientRect();
        button.setPointerCapture(event.pointerId);
        this.skipClick = false;
        this.drag = { startX: event.clientX, startY: event.clientY, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top, moved: false };
    }

    moveDrag(event: PointerEvent): void {
        if (!this.drag) return;

        if (!this.drag.moved && Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY) < DRAG_DISTANCE) return;

        this.drag.moved = true;
        this.position.set({ x: event.clientX - this.drag.offsetX, y: event.clientY - this.drag.offsetY });
    }

    endDrag(): void {
        if (this.drag?.moved) {
            this.skipClick = true;

            // Thả gần góc mặc định thì về đúng góc đó, để không che số tiền trong giỏ hàng.
            const { x, y } = this.buttonPosition();
            const home = this.defaultPosition();
            this.position.set(Math.hypot(x - home.x, y - home.y) < SNAP_DISTANCE ? null : { x, y });
            localStorage.setItem(POSITION_KEY, JSON.stringify(this.position()));
        }

        this.drag = null;
    }

    toggle(): void {
        // Thả icon sau khi kéo cũng sinh ra click, không được mở hay đóng khung chat lúc đó.
        if (this.skipClick) {
            this.skipClick = false;
            return;
        }

        this.isOpen.update(value => !value);
        if (this.isOpen()) this.refreshPayments();
    }

    onEnter(event: Event): void {
        // Đang gõ dấu tiếng Việt thì Enter chỉ để chốt chữ, chưa gửi.
        if ((event as KeyboardEvent).shiftKey || (event as KeyboardEvent).isComposing) return;

        event.preventDefault();
        this.send(this.draft());
    }

    send(text: string): void {
        const message = text.trim();
        const store = this.storeRefCode();
        if (!message || !store || this.sending()) return;

        this.draft.set('');
        this.sending.set(true);
        this.add({ from: 'customer', text: message });

        this.chatbotService.sendCustomerMessage({
            storeRefCode: store,
            message,
            conversationId: this.conversationId,
            deviceId: this.deviceId(),
            cart: this.cart()
        }).pipe(finalize(() => this.sending.set(false))).subscribe({
            next: response => {
                if (this.storeRefCode() !== store) return;

                if (!response.isSuccess || !response.data) {
                    this.add({ from: 'bot', text: response.message || 'Trợ lý AI đang gặp sự cố, bạn thử lại sau nhé', isError: true });
                    return;
                }

                const { conversationId, reply, cartItems, payments, pages } = response.data;
                this.conversationId = conversationId;

                if (cartItems.length) this.cartItemsAdded.emit(cartItems);

                this.add({
                    from: 'bot',
                    text: reply,
                    addedItems: cartItems.map(item => this.describeCartItem(item)),
                    payments: payments.map(payment => ({ ...payment, status: OrderStatus.Unpaid })),
                    pages
                });
            },
            error: () => this.add({ from: 'bot', text: 'Không gửi được tin nhắn, bạn thử lại nhé', isError: true })
        });
    }

    openPage(page: ChatPage): void {
        if (page === 'CHECKOUT') {
            this.goCheckout();
            return;
        }

        this.router.navigate(this.pages[page].path);
    }

    goCheckout(): void {
        this.isOpen.set(false);
        this.checkout.emit();
    }

    clear(): void {
        this.conversationId = null;
        this.messages.set([]);
        sessionStorage.removeItem(this.storageKey(this.storeRefCode()));
    }

    /** Cắt câu theo dấu ** để in đậm, không chèn HTML nên không lo nội dung lạ. */
    splitBold(text: string): { text: string; bold: boolean }[] {
        return text.split(/\*\*(.+?)\*\*/g).map((part, index) => ({ text: part, bold: index % 2 === 1 })).filter(part => part.text);
    }

    formatCurrency(value: number): string {
        return `${value.toLocaleString('vi-VN')}đ`;
    }

    private describeCartItem(item: ChatCartItem): string {
        const options = item.food.optionGroups?.flatMap(group => group.options).filter(option => item.optionIds.includes(option.id)).map(option => option.optionName) ?? [];

        return `${item.quantity} × ${item.food.foodName}${options.length ? ` (${options.join(', ')})` : ''}`;
    }

    private add(message: ChatMessage): void {
        this.messages.update(messages => [...messages, message]);
        this.save();
    }

    private save(): void {
        const saved: SavedChat = { conversationId: this.conversationId, messages: this.messages() };
        sessionStorage.setItem(this.storageKey(this.storeRefCode()), JSON.stringify(saved));
    }

    private restore(store: string): void {
        const saved = sessionStorage.getItem(this.storageKey(store));
        const chat: SavedChat = saved ? JSON.parse(saved) : { conversationId: null, messages: [] };

        this.conversationId = chat.conversationId;
        this.messages.set(chat.messages);
    }

    /** Đơn có thể đã trả xong khi khung chat đóng, kiểm tra lại để không hiện QR cũ. */
    private refreshPayments(): void {
        const waiting = new Set(this.messages().flatMap(message => message.payments ?? []).filter(x => x.status === OrderStatus.Unpaid).map(x => x.orderCode));

        waiting.forEach(orderCode => this.orderService.getPaymentStatus(orderCode).subscribe(response => {
            if (response.isSuccess && response.data) this.updatePayment(orderCode, response.data as OrderStatus);
        }));
    }

    private updatePayment(orderCode: string, status: OrderStatus): void {
        if (!this.messages().some(message => message.payments?.some(x => x.orderCode === orderCode && x.status !== status))) return;

        this.messages.update(messages => messages.map(message => message.payments
            ? { ...message, payments: message.payments.map(x => x.orderCode === orderCode ? { ...x, status } : x) }
            : message));
        this.save();
    }

    private readPosition(): Position | null {
        try {
            return JSON.parse(localStorage.getItem(POSITION_KEY) ?? 'null');
        } catch {
            return null;
        }
    }

    private storageKey(store: string): string {
        return `chatbot_${store}`;
    }
}
