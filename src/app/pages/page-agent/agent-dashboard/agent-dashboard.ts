import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import {
    ApexAxisChartSeries,
    ApexChart,
    ApexDataLabels,
    ApexLegend,
    ApexNonAxisChartSeries,
    ApexPlotOptions,
    ApexStroke,
    ApexTooltip,
    ApexXAxis,
    ApexYAxis,
    NgApexchartsModule
} from 'ng-apexcharts';

import { RevenueService } from '../../../common/services/revenue.service';
import { ActivityLogService } from '../../../common/services/activity-log.service';
import { ActivityLogResponse } from '../../../common/models/activity-log.model';
import { ActivityLink, getActivityLink } from '../../../common/utils/activity-link';
import { AgentDashboardResponse } from '../../../common/models/revenue.model';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { TooltipDirective } from '../../../shared/directive/tooltip.directive';
import { DateRangePickerComponent, DateRangeValue } from '../../../shared/component/date-range-picker/date-range-picker';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, merge } from 'rxjs';
import { RealtimeService } from '../../../common/services/realtime.service';
import { CanDirective } from '../../../shared/directive/can.directive';
import { AuthService } from '../../../common/services/auth.service';

type TrendMetric = 'revenue' | 'orders' | 'customers';
type TrendChartType = 'bar' | 'line';

interface TrendChartOptions {
    series: ApexAxisChartSeries;
    chart: ApexChart;
    xaxis: ApexXAxis;
    yaxis: ApexYAxis;
    stroke: ApexStroke;
    dataLabels: ApexDataLabels;
    tooltip: ApexTooltip;
    legend: ApexLegend;
    plotOptions: ApexPlotOptions;
    colors: string[];
}

interface DonutChartOptions {
    series: ApexNonAxisChartSeries;
    chart: ApexChart;
    labels: string[];
    colors: string[];
    legend: ApexLegend;
    dataLabels: ApexDataLabels;
    plotOptions: ApexPlotOptions;
    tooltip: ApexTooltip;
}

interface KpiCard {
    title: string;
    icon: string;
    value: string;
    sub?: string;
    change?: { text: string; trend: 'up' | 'down' | 'flat' };
    link?: string;
    status?: string;
}

const COLORS = {
    previous: '#f59e0b',
    current: '#8b5cf6',
    PAID: '#10b981',
    UNPAID: '#f59e0b',
    CANCELLED: '#ef4444'
} as const;

const COMPARE_LABELS: Record<string, string> = {
    today: 'hôm qua',
    yesterday: 'ngày trước đó',
    last7: '7 ngày trước đó',
    thisWeek: 'tuần trước',
    lastWeek: 'tuần trước đó',
    last30: '30 ngày trước đó',
    thisMonth: 'tháng trước',
    lastMonth: 'tháng trước đó',
    thisYear: 'năm trước'
};

@Component({
    selector: 'app-agent-dashboard',
    standalone: true,
    imports: [CanDirective, CommonModule, NgApexchartsModule, LucideAngularModule, DateRangePickerComponent, TooltipDirective],
    templateUrl: './agent-dashboard.html'
})
export class AgentDashboardComponent implements OnInit {
    readonly authService = inject(AuthService);
    private readonly realtimeService = inject(RealtimeService);
    private readonly revenueService = inject(RevenueService);
    private readonly router = inject(Router);
    private readonly activityLogService = inject(ActivityLogService);

    readonly activities = signal<ActivityLogResponse[]>([]);
    readonly activityLoading = signal(false);
    private activityPage = 1;
    private activityHasMore = true;

    readonly loading = signal(false);
    readonly data = signal<AgentDashboardResponse | null>(null);

    readonly fromDate = signal(this.toDateValue(this.addDays(new Date(), -6)));
    readonly toDate = signal(this.toDateValue(new Date()));

    readonly trendMetric = signal<TrendMetric>('revenue');
    readonly trendChartType = signal<TrendChartType>('bar');

    readonly dailyNewestFirst = signal(true);

    readonly dailyRows = computed(() => {
        const rows = this.data()?.daily ?? [];
        return this.dailyNewestFirst() ? [...rows].reverse() : rows;
    });

    readonly trendTabs: { label: string; value: TrendMetric }[] = [
        { label: 'Doanh thu', value: 'revenue' },
        { label: 'Đơn hàng', value: 'orders' },
        { label: 'Khách hàng', value: 'customers' }
    ];

    readonly compareLabel = signal('7 ngày trước đó');

    readonly compareText = computed(() => {
        const d = this.data();
        if (!d) return '';
        return `So sánh với ${this.compareLabel()} (${this.formatDate(d.previousFromDate)} - ${this.formatDate(d.previousToDate)})`;
    });

    readonly kpiCards = computed<KpiCard[]>(() => {
        const d = this.data();
        const cur = d?.current;
        const prev = d?.previous;

        return [
            {
                title: 'Tổng đơn hàng',
                icon: 'shopping-cart',
                value: `${cur?.totalOrders ?? 0}`,
                change: this.buildChange(cur?.totalOrders ?? 0, prev?.totalOrders ?? 0)
            },
            {
                title: 'Chưa thanh toán',
                icon: 'clock',
                value: `${cur?.unpaidOrders ?? 0} đơn`,
                sub: this.formatCurrency(cur?.unpaidAmount ?? 0),
                link: this.authService.can('order.view') ? URL_ENDPOINT.AGENT_ORDERS : undefined,
                status: 'UNPAID'
            },
            {
                title: 'Đã huỷ',
                icon: 'circle-x',
                value: `${cur?.cancelledOrders ?? 0} đơn`,
                sub: this.formatCurrency(cur?.cancelledAmount ?? 0),
                link: this.authService.can('order.view') ? URL_ENDPOINT.AGENT_ORDERS : undefined,
                status: 'CANCELLED'
            },
            {
                title: 'Doanh thu',
                icon: 'wallet',
                value: this.formatCurrency(cur?.revenue ?? 0),
                change: this.buildChange(cur?.revenue ?? 0, prev?.revenue ?? 0)
            }
        ];
    });

    readonly statusItems = computed(() => {
        const cur = this.data()?.current;
        return [
            { label: 'Chưa thanh toán', value: cur?.unpaidOrders ?? 0, color: COLORS.UNPAID },
            { label: 'Đã thanh toán', value: cur?.paidOrders ?? 0, color: COLORS.PAID },
            { label: 'Đã huỷ', value: cur?.cancelledOrders ?? 0, color: COLORS.CANCELLED }
        ];
    });

    readonly hasStatusData = computed(() => this.statusItems().some(x => x.value > 0));

    readonly trendOptions = computed<TrendChartOptions>(() => this.buildTrendOptions());

    readonly donutOptions = computed<DonutChartOptions>(() => {
        const items = this.statusItems();
        return {
            series: items.map(x => x.value),
            labels: items.map(x => x.label),
            colors: items.map(x => x.color),
            chart: { type: 'donut', height: 240, fontFamily: 'inherit' },
            legend: { show: false },
            dataLabels: { enabled: false },
            tooltip: { y: { formatter: (v: number) => `${v} đơn` } },
            plotOptions: {
                pie: {
                    donut: {
                        size: '68%',
                        labels: {
                            show: true,
                            value: { color: '#1f1633', fontSize: '16px', fontWeight: 700, formatter: (v: string) => `${v} đơn` },
                            total: {
                                show: true,
                                label: 'Tổng đơn',
                                color: '#4b5563',
                                fontSize: '14px',
                                fontWeight: 600,
                                formatter: () => `${this.data()?.current.totalOrders ?? 0}`
                            }
                        }
                    }
                }
            }
        };
    });

    constructor() {
        merge(this.realtimeService.newOrder$, this.realtimeService.storeOrderStatusChanged$, this.realtimeService.foodQuantityChanged$)
            .pipe(debounceTime(500), takeUntilDestroyed())
            .subscribe(() => { this.load(true); this.loadActivities(); });
    }

    ngOnInit(): void {
        this.load();
        this.loadActivities();
    }

    load(silent = false): void {
        if (!silent) this.loading.set(true);

        this.revenueService
            .getAgentDashboard({ fromDate: this.fromDate() || null, toDate: this.toDate() || null })
            .subscribe({
                next: (res) => this.data.set(res.isSuccess ? res.data ?? null : null),
                error: () => this.loading.set(false),
                complete: () => this.loading.set(false)
            });
    }

    onRangeChange(range: DateRangeValue): void {
        this.fromDate.set(range.from);
        this.toDate.set(range.to);
        this.compareLabel.set(COMPARE_LABELS[range.presetKey ?? ''] ?? 'kỳ trước');
        this.load();
    }

    goTo(path: string | undefined, status?: string): void {
        if (!path) return;
        this.router.navigate(['/', URL_ENDPOINT.AGENT, path], status ? { queryParams: { status } } : {});
    }

    loadActivities(): void {
        if (this.activityLoading() || !this.activityHasMore || !this.authService.can('activity.view')) return;

        this.activityLoading.set(true);

        this.activityLogService.searchStoreLogs({
            page: this.activityPage,
            pageSize: 20,
            sortBy: 'createdAt',
            asc: false,
            searchParams: { includeOrders: true }
        }).subscribe({
            next: response => {
                const items = response.items ?? [];
                this.activities.update(list => [...list, ...items]);
                this.activityHasMore = this.activityPage < response.totalPages;
                this.activityPage++;
                this.activityLoading.set(false);
            },
            error: () => this.activityLoading.set(false)
        });
    }

    onActivityScroll(event: Event): void {
        const el = event.target as HTMLElement;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) {
            this.loadActivities();
        }
    }

    activityParts(log: ActivityLogResponse): { before: string; code: string | null; after: string } {
        const match = /"([^"]+)"/.exec(log.description);
        if (!match) return { before: log.description, code: null, after: '' };
        return {
            before: log.description.slice(0, match.index),
            code: match[1],
            after: log.description.slice(match.index + match[0].length)
        };
    }

    activityLink(log: ActivityLogResponse): ActivityLink | null {
        return getActivityLink(log);
    }

    openActivity(log: ActivityLogResponse): void {
        const link = getActivityLink(log);
        if (!link) return;
        this.router.navigate([link.url], link.queryParams ? { queryParams: link.queryParams } : {});
    }

    activityIcon(action: string): string {
        if (action.endsWith('_FOOD')) return 'utensils';
        if (action.endsWith('_CATEGORY')) return 'layout-list';
        if (action.endsWith('_PROMOTION')) return 'ticket-percent';
        if (action.endsWith('_SUPPLIER')) return 'truck';
        if (action.endsWith('_STAFF')) return 'users-round';
        if (action.endsWith('_ROLE')) return 'shield-check';
        if (action.endsWith('_STORE')) return 'store';
        if (action.endsWith('_ORDER_LINK')) return 'link';
        if (action === 'IMPORT_STOCK') return 'package-plus';
        if (action === 'STOCKTAKE') return 'clipboard-check';
        if (action === 'CONFIRM_PAYMENT' || action.endsWith('_ORDER')) return 'shopping-cart';
        return 'history';
    }

    formatDateTime(value: string): string {
        const d = new Date(value);
        const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        return `${time}, ${this.formatDate(value)}`;
    }

    goToUnpaidOrders(): void {
        this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_ORDERS], { queryParams: { status: 'UNPAID' } });
    }

    statusPercent(value: number): string {
        const total = this.data()?.current.totalOrders ?? 0;
        return total > 0 ? `${Math.round(value / total * 1000) / 10}%` : '0%';
    }

    formatCurrency(value: number): string {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    }

    formatNumber(value: number): string {
        return new Intl.NumberFormat('vi-VN').format(value);
    }

    formatDate(value: string): string {
        const d = new Date(value);
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }

    private buildTrendOptions(): TrendChartOptions {
        const d = this.data();
        const metric = this.trendMetric();
        const type = this.trendChartType();
        const pick = (x: { revenue: number; orders: number; customers: number }) =>
            metric === 'revenue' ? x.revenue : metric === 'orders' ? x.orders : x.customers;
        const isMoney = metric === 'revenue';
        const unit = metric === 'orders' ? ' đơn' : metric === 'customers' ? ' khách' : '';

        return {
            series: [
                { name: 'Kỳ trước', data: (d?.previousDaily ?? []).map(pick) },
                { name: 'Kỳ này', data: (d?.daily ?? []).map(pick) }
            ],
            chart: { type, height: 320, toolbar: { show: false }, zoom: { enabled: false }, fontFamily: 'inherit', foreColor: '#9ca3af' },
            colors: [COLORS.previous, COLORS.current],
            stroke: { curve: 'smooth', width: type === 'line' ? 3 : 0 },
            plotOptions: { bar: { columnWidth: '55%', borderRadius: 4 } },
            dataLabels: { enabled: false },
            legend: { position: 'top', horizontalAlign: 'right', labels: { colors: '#d1d5db' } },
            xaxis: {
                categories: (d?.daily ?? []).map(x => this.formatDate(x.date).slice(0, 5)),
                labels: { style: { colors: '#6b7280', fontSize: '12px' } }
            },
            yaxis: {
                min: 0,
                forceNiceScale: true,
                labels: {
                    style: { colors: '#6b7280', fontSize: '12px' },
                    formatter: (v: number) => isMoney ? this.shortMoney(v) : `${Math.round(v)}`
                }
            },
            tooltip: {
                theme: 'dark',
                shared: true,
                intersect: false,
                x: {
                    formatter: (_v: number, opts?: { dataPointIndex: number }) => {
                        const i = opts?.dataPointIndex ?? 0;
                        const cur = d?.daily[i];
                        const prev = d?.previousDaily[i];
                        return `${cur ? this.formatDate(cur.date) : ''}${prev ? ' / ' + this.formatDate(prev.date) : ''}`;
                    }
                },
                y: { formatter: (v: number) => isMoney ? this.formatCurrency(v) : `${v}${unit}` }
            }
        };
    }

    private buildChange(current: number, previous: number): KpiCard['change'] {
        if (current === previous) return { text: 'Giữ nguyên', trend: 'flat' };
        if (previous === 0) return { text: 'Tăng mới', trend: 'up' };
        const pct = Math.round((current - previous) / previous * 1000) / 10;
        return { text: `${pct > 0 ? '+' : ''}${pct}%`, trend: pct > 0 ? 'up' : 'down' };
    }

    private shortMoney(value: number): string {
        if (Math.abs(value) >= 1000000) return `${+(value / 1000000).toFixed(1)}M`;
        if (Math.abs(value) >= 1000) return `${Math.round(value / 1000)}k`;
        return `${Math.round(value)}`;
    }

    private addDays(date: Date, days: number): Date {
        const d = new Date(date);
        d.setDate(d.getDate() + days);
        return d;
    }

    private toDateValue(date: Date): string {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }
}
