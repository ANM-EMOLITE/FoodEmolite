import { Component, ElementRef, EventEmitter, HostListener, inject, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';

export interface DateRangeValue {
    from: string;
    to: string;
    presetKey?: string;
    presetLabel?: string;
}

interface DateRangePreset {
    key: string;
    label: string;
    range: () => [Date, Date];
}

interface CalendarDay {
    value: string;
    label: number;
    isCurrentMonth: boolean;
    isToday: boolean;
}

@Component({
    selector: 'app-date-range-picker',
    standalone: true,
    imports: [CommonModule, LucideAngularModule],
    templateUrl: './date-range-picker.html'
})
export class DateRangePickerComponent {
    private readonly elementRef = inject(ElementRef);

    @Input() from = '';
    @Input() to = '';
    @Input() placeholder = '';

    @Output() rangeChange = new EventEmitter<DateRangeValue>();

    isOpen = false;
    calendarMonth = new Date().getMonth();
    calendarYear = new Date().getFullYear();

    draftFrom = '';
    draftTo = '';
    hoverValue = '';

    readonly weekDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    readonly presets: DateRangePreset[] = [
        { key: 'today', label: 'Hôm nay', range: () => [this.today(), this.today()] },
        { key: 'yesterday', label: 'Hôm qua', range: () => [this.addDays(this.today(), -1), this.addDays(this.today(), -1)] },
        { key: 'last7', label: '7 ngày qua', range: () => [this.addDays(this.today(), -6), this.today()] },
        { key: 'thisWeek', label: 'Tuần này', range: () => [this.startOfWeek(this.today()), this.addDays(this.startOfWeek(this.today()), 6)] },
        {
            key: 'lastWeek', label: 'Tuần trước', range: () => {
                const start = this.addDays(this.startOfWeek(this.today()), -7);
                return [start, this.addDays(start, 6)];
            }
        },
        { key: 'last30', label: '30 ngày qua', range: () => [this.addDays(this.today(), -29), this.today()] },
        {
            key: 'thisMonth', label: 'Tháng này', range: () => {
                const t = this.today();
                return [new Date(t.getFullYear(), t.getMonth(), 1), new Date(t.getFullYear(), t.getMonth() + 1, 0)];
            }
        },
        {
            key: 'lastMonth', label: 'Tháng trước', range: () => {
                const t = this.today();
                return [new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth(), 0)];
            }
        },
        {
            key: 'thisYear', label: 'Năm nay', range: () => {
                const t = this.today();
                return [new Date(t.getFullYear(), 0, 1), new Date(t.getFullYear(), 11, 31)];
            }
        }
    ];

    @HostListener('document:mousedown', ['$event'])
    onDocumentClick(event: MouseEvent): void {
        if (this.isOpen && !this.elementRef.nativeElement.contains(event.target)) {
            this.close();
        }
    }

    toggle(): void {
        if (this.isOpen) {
            this.close();
            return;
        }

        this.draftFrom = this.from;
        this.draftTo = this.to;
        this.hoverValue = '';

        const base = this.from ? this.parse(this.from) : this.today();
        this.calendarMonth = base.getMonth();
        this.calendarYear = base.getFullYear();
        this.isOpen = true;
    }

    close(): void {
        this.isOpen = false;
        this.draftFrom = '';
        this.draftTo = '';
        this.hoverValue = '';
    }

    get secondMonth(): number {
        return (this.calendarMonth + 1) % 12;
    }

    get secondYear(): number {
        return this.calendarMonth === 11 ? this.calendarYear + 1 : this.calendarYear;
    }

    shiftMonth(step: number): void {
        const d = new Date(this.calendarYear, this.calendarMonth + step, 1);
        this.calendarMonth = d.getMonth();
        this.calendarYear = d.getFullYear();
    }

    selectPreset(preset: DateRangePreset): void {
        const [from, to] = preset.range();
        this.rangeChange.emit({ from: this.toValue(from), to: this.toValue(to), presetKey: preset.key, presetLabel: preset.label });
        this.close();
    }

    isActivePreset(preset: DateRangePreset): boolean {
        const [from, to] = preset.range();
        return this.from === this.toValue(from) && this.to === this.toValue(to);
    }

    selectDay(value: string): void {
        if (!this.draftFrom || this.draftTo) {
            this.draftFrom = value;
            this.draftTo = '';
            return;
        }

        const [from, to] = value < this.draftFrom ? [value, this.draftFrom] : [this.draftFrom, value];
        this.rangeChange.emit({ from, to });
        this.close();
    }

    isEdge(value: string): boolean {
        const [from, to] = this.previewRange();
        return value === from || value === to;
    }

    isInRange(value: string): boolean {
        const [from, to] = this.previewRange();
        return !!from && !!to && value > from && value < to;
    }

    getCalendarDays(month: number, year: number): CalendarDay[] {
        const firstDay = new Date(year, month, 1);
        const start = this.addDays(firstDay, -((firstDay.getDay() + 6) % 7));
        const todayValue = this.toValue(this.today());

        return Array.from({ length: 42 }).map((_, i) => {
            const date = this.addDays(start, i);
            const value = this.toValue(date);
            return { value, label: date.getDate(), isCurrentMonth: date.getMonth() === month, isToday: value === todayValue };
        });
    }

    display(value: string): string {
        if (!value) return '--/--/----';
        const d = this.parse(value);
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }

    private previewRange(): [string, string] {
        const from = this.isOpen ? this.draftFrom : this.from;
        let to = this.isOpen ? this.draftTo : this.to;

        if (this.isOpen && from && !to && this.hoverValue) {
            to = this.hoverValue;
        }

        if (from && to && to < from) return [to, from];
        return [from, to];
    }

    private today(): Date {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }

    private startOfWeek(date: Date): Date {
        return this.addDays(date, -((date.getDay() + 6) % 7));
    }

    private addDays(date: Date, days: number): Date {
        const d = new Date(date);
        d.setDate(d.getDate() + days);
        return d;
    }

    private parse(value: string): Date {
        const [y, m, d] = value.split('-').map(Number);
        return new Date(y, m - 1, d);
    }

    private toValue(date: Date): string {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }
}
