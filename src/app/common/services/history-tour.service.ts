import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { GuestService } from './guest.service';

const PENDING_KEY = 'history_tour_pending';
const SEEN_KEY_PREFIX = 'history_tour_v2_seen:';

@Injectable({
    providedIn: 'root'
})
export class HistoryTourService {
    private readonly authService = inject(AuthService);
    private readonly guestService = inject(GuestService);

    private readonly pending = signal(sessionStorage.getItem(PENDING_KEY) === '1');
    readonly blocked = signal(false);

    readonly visible = computed(() => this.pending() && !this.blocked());

    request(): void {
        if (this.hasSeen()) {
            return;
        }

        sessionStorage.setItem(PENDING_KEY, '1');
        this.pending.set(true);
    }

    dismiss(): void {
        const key = this.ownerKey();
        if (key) {
            localStorage.setItem(SEEN_KEY_PREFIX + key, '1');
        }

        sessionStorage.removeItem(PENDING_KEY);
        this.pending.set(false);
    }

    private hasSeen(): boolean {
        const key = this.ownerKey();
        return !!key && localStorage.getItem(SEEN_KEY_PREFIX + key) === '1';
    }

    private ownerKey(): string | null {
        const token = this.authService.token();

        if (token) {
            try {
                const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
                const id = payload['ref_code'] ?? payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'];
                if (id) return `user:${id}`;
            } catch {
                return null;
            }
        }

        const guestToken = this.guestService.getGuestToken();
        return guestToken ? `guest:${guestToken}` : null;
    }
}
