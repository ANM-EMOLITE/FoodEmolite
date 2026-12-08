import { Component, computed, inject, input, OnDestroy, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { OrderResponse } from '../../../../common/models/order.model';
import {
    OrderReview,
    REVIEW_COMMENT_MAX,
    REVIEW_MAX_IMAGE_BYTES,
    REVIEW_MAX_IMAGES,
    REVIEW_RATING_LABELS,
    REVIEW_REASONS_BY_RATING
} from '../../../../common/models/order-review.model';
import { OrderReviewService } from '../../../../common/services/order-review.service';
import { ToastService } from '../../../../common/services/toast.service';
import { compressImage } from '../../../../common/utils/image-compress';

@Component({
    selector: 'app-user-order-review-popup',
    imports: [FormsModule, LucideAngularModule],
    templateUrl: './user-order-review-popup.html'
})
export class UserOrderReviewPopupComponent implements OnDestroy {
    private readonly orderReviewService = inject(OrderReviewService);
    private readonly toastService = inject(ToastService);

    order = input.required<OrderResponse>();
    deviceId = input<string | null>(null);
    review = input<OrderReview | null>(null);
    closed = output<void>();
    submitted = output<OrderReview>();

    readonly stars = [1, 2, 3, 4, 5];
    readonly ratingLabels = REVIEW_RATING_LABELS;
    readonly commentMax = REVIEW_COMMENT_MAX;
    readonly maxImages = REVIEW_MAX_IMAGES;

    rating = signal(0);
    hoverRating = signal(0);
    reasons = signal<string[]>([]);
    comment = signal('');
    images = signal<{ file: File; url: string }[]>([]);
    submitting = signal(false);

    reasonOptions = computed(() => REVIEW_REASONS_BY_RATING[this.rating()] ?? []);
    canSubmit = computed(() =>
        this.rating() > 0
        && (this.reasons().length > 0 || this.comment().trim().length > 0)
        && this.comment().length <= REVIEW_COMMENT_MAX
        && !this.submitting());

    ngOnDestroy(): void {
        this.images().forEach(x => URL.revokeObjectURL(x.url));
    }

    setRating(value: number): void {
        if (value === this.rating()) return;
        this.rating.set(value);
        this.reasons.set([]);
    }

    toggleReason(reason: string): void {
        this.reasons.update(list => list.includes(reason) ? list.filter(x => x !== reason) : [...list, reason]);
    }

    async onFilesSelected(event: Event): Promise<void> {
        const inputEl = event.target as HTMLInputElement;
        const files = Array.from(inputEl.files ?? []);
        inputEl.value = '';

        const room = REVIEW_MAX_IMAGES - this.images().length;
        if (files.length > room) this.toastService.error(`Chỉ được tải tối đa ${REVIEW_MAX_IMAGES} ảnh`);

        const images = files.slice(0, Math.max(room, 0)).filter(file => {
            const ok = file.type.startsWith('image/');
            if (!ok) this.toastService.error(`"${file.name}" không phải ảnh`);
            return ok;
        });

        const compressed = await Promise.all(images.map(file => compressImage(file).catch(() => null)));
        const valid = compressed.filter((file): file is File => !!file && file.size <= REVIEW_MAX_IMAGE_BYTES);
        if (valid.length < images.length) this.toastService.error('Có ảnh không đọc được, vui lòng chọn ảnh khác');

        this.images.update(list => [...list, ...valid.map(file => ({ file, url: URL.createObjectURL(file) }))]);
    }

    removeImage(index: number): void {
        URL.revokeObjectURL(this.images()[index].url);
        this.images.update(list => list.filter((_, i) => i !== index));
    }

    submit(): void {
        if (!this.canSubmit()) return;

        this.submitting.set(true);
        this.orderReviewService.create({
            orderId: this.order().id,
            rating: this.rating(),
            reasons: this.reasons(),
            comment: this.comment().trim(),
            images: this.images().map(x => x.file)
        }, this.deviceId()).subscribe({
            next: response => {
                this.submitting.set(false);
                if (!response.isSuccess || !response.data) {
                    this.toastService.error(response.message || 'Gửi đánh giá thất bại');
                    return;
                }
                this.toastService.success(response.message || 'Cảm ơn bạn đã đánh giá');
                this.submitted.emit(response.data);
            },
            error: () => {
                this.submitting.set(false);
                this.toastService.error('Gửi đánh giá thất bại');
            }
        });
    }
}
