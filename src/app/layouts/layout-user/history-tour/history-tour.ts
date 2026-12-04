import { Component, effect, HostListener, inject, OnDestroy, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { HistoryTourService } from '../../../common/services/history-tour.service';

interface SpotRect {
    top: number;
    left: number;
    width: number;
    height: number;
}

const TARGET_IDS = ['user-history-btn', 'user-menu-btn'];
const SHOW_DELAY = 500;
const PADDING = 6;
const CARD_WIDTH = 300;

@Component({
    selector: 'app-history-tour',
    imports: [LucideAngularModule],
    templateUrl: './history-tour.html'
})
export class HistoryTourComponent implements OnDestroy {
    private readonly tour = inject(HistoryTourService);

    readonly open = signal(false);
    readonly spot = signal<SpotRect | null>(null);
    private timer: ReturnType<typeof setTimeout> | null = null;

    constructor() {
        effect(() => {
            const visible = this.tour.visible();

            if (this.timer) {
                clearTimeout(this.timer);
                this.timer = null;
            }

            if (!visible) {
                this.open.set(false);
                return;
            }

            this.timer = setTimeout(() => {
                this.measure();
                this.open.set(true);
            }, SHOW_DELAY);
        });
    }

    @HostListener('window:resize')
    onResize(): void {
        if (this.open()) {
            this.measure();
        }
    }

    cardTop(): number {
        const s = this.spot();
        return s ? s.top + s.height + PADDING + 14 : window.innerHeight / 2 - 90;
    }

    cardLeft(): number {
        const s = this.spot();
        const left = s ? s.left + s.width / 2 - CARD_WIDTH / 2 : window.innerWidth / 2 - CARD_WIDTH / 2;
        return Math.min(Math.max(left, 12), window.innerWidth - CARD_WIDTH - 12);
    }

    arrowLeft(): number {
        const s = this.spot();
        return s ? s.left + s.width / 2 - this.cardLeft() - 8 : CARD_WIDTH / 2 - 8;
    }

    dismiss(): void {
        this.open.set(false);
        this.tour.dismiss();
    }

    ngOnDestroy(): void {
        if (this.timer) {
            clearTimeout(this.timer);
        }
    }

    private measure(): void {
        const rect = TARGET_IDS.map(id => document.getElementById(id)?.getBoundingClientRect()).find(x => x && x.width > 0);

        if (!rect || rect.width === 0) {
            this.spot.set(null);
            return;
        }

        this.spot.set({
            top: rect.top - PADDING,
            left: rect.left - PADDING,
            width: rect.width + PADDING * 2,
            height: rect.height + PADDING * 2
        });
    }
}
