import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { OrderReview, OrderReviewSummary, REVIEW_RATING_LABELS } from '../../../common/models/order-review.model';
import { OrderReviewService } from '../../../common/services/order-review.service';
import { ToastService } from '../../../common/services/toast.service';
import { PaginationComponent } from '../../../shared/component/pagination/pagination';
import { AuthService } from '../../../common/services/auth.service';

@Component({
    selector: 'app-page-agent-reviews',
    imports: [DatePipe, RouterLink, LucideAngularModule, PaginationComponent],
    templateUrl: './agent-reviews.html'
})
export class PageAgentReviewsComponent {
    readonly authService = inject(AuthService);
    private readonly orderReviewService = inject(OrderReviewService);
    private readonly toastService = inject(ToastService);

    readonly stars = [1, 2, 3, 4, 5];
    readonly ratingLabels = REVIEW_RATING_LABELS;
    readonly ordersPath = ['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_ORDERS];

    summary = signal<OrderReviewSummary | null>(null);
    reviews = signal<OrderReview[]>([]);
    loading = signal(false);
    rating = signal<number | null>(null);
    page = signal(1);
    pageSize = signal(20);
    totalRecords = signal(0);
    totalPages = computed(() => Math.max(1, Math.ceil(this.totalRecords() / this.pageSize())));

    ratingBars = computed(() => {
        const summary = this.summary();
        const total = summary?.totalReviews ?? 0;
        return [5, 4, 3, 2, 1].map(star => {
            const count = summary?.ratingCounts[star] ?? 0;
            return { star, count, percent: total ? Math.round(count * 100 / total) : 0 };
        });
    });

    constructor() {
        this.orderReviewService.getSummary().subscribe({
            next: response => this.summary.set(response.data ?? null)
        });
        this.load();
    }

    load(): void {
        this.loading.set(true);
        this.orderReviewService.search({
            page: this.page(),
            pageSize: this.pageSize(),
            asc: false,
            searchParams: { rating: this.rating() }
        }).subscribe({
            next: response => {
                this.loading.set(false);
                this.reviews.set(response.items ?? []);
                this.totalRecords.set(response.totalRecords);
            },
            error: () => {
                this.loading.set(false);
                this.toastService.error('Không tải được danh sách đánh giá');
            }
        });
    }

    filterRating(star: number | null): void {
        this.rating.set(this.rating() === star ? null : star);
        this.page.set(1);
        this.load();
    }

    changePage(page: number): void {
        this.page.set(page);
        this.load();
    }

    changePageSize(size: number): void {
        this.pageSize.set(size);
        this.page.set(1);
        this.load();
    }
}
