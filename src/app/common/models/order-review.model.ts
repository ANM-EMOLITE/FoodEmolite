export interface OrderReview {
    id: number;
    orderId: number;
    orderCode: string;
    customerName: string;
    rating: number;
    reasons: string[];
    comment?: string | null;
    imageUrls: string[];
    createdAt: string;
}

export interface OrderReviewSummary {
    totalReviews: number;
    averageRating: number;
    ratingCounts: Record<number, number>;
}

export interface OrderReviewSearchRequest {
    rating?: number | null;
}

export interface CreateOrderReviewRequest {
    orderId: number;
    rating: number;
    reasons: string[];
    comment: string;
    images: File[];
}

export const REVIEW_MAX_IMAGES = 3;
export const REVIEW_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const REVIEW_COMMENT_MAX = 500;

export const REVIEW_RATING_LABELS: Partial<Record<number, string>> = {
    1: 'Rất tệ',
    2: 'Tệ',
    3: 'Bình thường',
    4: 'Tốt',
    5: 'Tuyệt vời'
};

export const REVIEW_REASONS_BY_RATING: Record<number, string[]> = {
    1: ['Món không ngon', 'Sai món', 'Thiếu món', 'Giao quá lâu', 'Giá không hợp lý', 'Phục vụ kém'],
    2: ['Món không ngon', 'Sai món', 'Thiếu món', 'Giao quá lâu', 'Giá không hợp lý', 'Phục vụ kém'],
    3: ['Món tạm được', 'Giao hơi lâu', 'Giá hơi cao', 'Đóng gói chưa tốt', 'Phục vụ bình thường'],
    4: ['Món ngon', 'Giao nhanh', 'Giá hợp lý', 'Đóng gói cẩn thận', 'Phục vụ tốt'],
    5: ['Món ngon', 'Giao nhanh', 'Giá hợp lý', 'Đóng gói cẩn thận', 'Phục vụ tốt']
};
