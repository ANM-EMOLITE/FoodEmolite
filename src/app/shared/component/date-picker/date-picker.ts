import {
    Component,
    ElementRef,
    EventEmitter,
    HostListener,
    Input,
    Output,
    inject
} from '@angular/core';

import { CommonModule } from '@angular/common';

type CalendarView = 'days' | 'months' | 'years';

const POPUP_WIDTH = 280;

@Component({
    selector: 'app-date-picker',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './date-picker.html'
})
export class DatePickerComponent {

    @Input() value: string | null | undefined = '';
    @Input() placeholder: string | undefined = 'Chọn ngày';
    @Input() min: string | null = null;
    @Input() max: string | null = null;
    @Input() startView: CalendarView = 'days';

    @Output() valueChange = new EventEmitter<string>();

    private readonly host = inject(ElementRef<HTMLElement>);

    isOpen = false;
    alignRight = false;
    view: CalendarView = 'days';

    calendarMonth = new Date().getMonth();
    calendarYear = new Date().getFullYear();
    yearPageStart = 0;

    weekDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    months = Array.from({ length: 12 }, (_, i) => i);

    @HostListener('document:click', ['$event'])
    onDocumentClick(event: MouseEvent): void {
        if (this.isOpen && !this.host.nativeElement.contains(event.target as Node)) this.isOpen = false;
    }

    @HostListener('document:keydown.escape')
    close(): void {
        this.isOpen = false;
    }

    toggle(): void {
        this.isOpen = !this.isOpen;

        if (!this.isOpen) return;

        const rect = (this.host.nativeElement as HTMLElement).getBoundingClientRect();
        this.alignRight = rect.left + POPUP_WIDTH > window.innerWidth - 8 && rect.right - POPUP_WIDTH >= 8;

        const base = this.value ? new Date(this.value) : this.max && new Date(this.max) < new Date() ? new Date(this.max) : new Date();

        this.calendarMonth = base.getMonth();
        this.calendarYear = base.getFullYear();
        this.view = this.value ? 'days' : this.startView;
        this.yearPageStart = this.calendarYear - (this.view === 'years' && !this.value ? 20 : 6);
    }

    getCalendarDays(): Array<{
        label: number;
        value: string;
        isCurrentMonth: boolean;
        isToday: boolean;
        disabled: boolean;
    }> {
        const firstDay = new Date(this.calendarYear, this.calendarMonth, 1);
        const startOffset = (firstDay.getDay() + 6) % 7;

        const startDate = new Date(firstDay);
        startDate.setDate(firstDay.getDate() - startOffset);

        const todayValue = this.toDateValue(new Date());

        return Array.from({ length: 42 }).map((_, index) => {
            const date = new Date(startDate);
            date.setDate(startDate.getDate() + index);

            const value = this.toDateValue(date);

            return {
                label: date.getDate(),
                value,
                isCurrentMonth: date.getMonth() === this.calendarMonth,
                isToday: value === todayValue,
                disabled: this.isOutOfRange(value)
            };
        });
    }

    get years(): number[] {
        return Array.from({ length: 12 }, (_, i) => this.yearPageStart + i);
    }

    get todayDisabled(): boolean {
        return this.isOutOfRange(this.toDateValue(new Date()));
    }

    isYearDisabled(year: number): boolean {
        return (!!this.min && year < Number(this.min.slice(0, 4))) || (!!this.max && year > Number(this.max.slice(0, 4)));
    }

    isMonthDisabled(month: number): boolean {
        const key = `${this.calendarYear}-${`${month + 1}`.padStart(2, '0')}`;
        return (!!this.min && key < this.min.slice(0, 7)) || (!!this.max && key > this.max.slice(0, 7));
    }

    switchView(): void {
        if (this.view === 'days') {
            this.view = 'months';
        } else if (this.view === 'months') {
            this.view = 'years';
            this.yearPageStart = this.calendarYear - 6;
        }
    }

    pickYear(year: number): void {
        this.calendarYear = year;
        this.view = 'months';
    }

    pickMonth(month: number): void {
        this.calendarMonth = month;
        this.view = 'days';
    }

    selectDate(value: string): void {
        if (this.isOutOfRange(value)) return;

        this.valueChange.emit(value);
        this.isOpen = false;
    }

    clear(): void {
        this.valueChange.emit('');
        this.isOpen = false;
    }

    selectToday(): void {
        this.selectDate(this.toDateValue(new Date()));
    }

    previous(): void {
        if (this.view === 'years') {
            this.yearPageStart -= 12;
        } else if (this.view === 'months') {
            this.calendarYear--;
        } else if (this.calendarMonth === 0) {
            this.calendarMonth = 11;
            this.calendarYear--;
        } else {
            this.calendarMonth--;
        }
    }

    next(): void {
        if (this.view === 'years') {
            this.yearPageStart += 12;
        } else if (this.view === 'months') {
            this.calendarYear++;
        } else if (this.calendarMonth === 11) {
            this.calendarMonth = 0;
            this.calendarYear++;
        } else {
            this.calendarMonth++;
        }
    }

    get headerLabel(): string {
        if (this.view === 'years') return `${this.yearPageStart} - ${this.yearPageStart + 11}`;
        if (this.view === 'months') return `Năm ${this.calendarYear}`;
        return `Tháng ${this.calendarMonth + 1} / ${this.calendarYear}`;
    }

    formatDateDisplay(): string {
        if (!this.value) return '';

        const date = new Date(this.value);

        if (Number.isNaN(date.getTime())) return this.value;

        return date.toLocaleDateString('vi-VN');
    }

    private isOutOfRange(value: string): boolean {
        return (!!this.min && value < this.min.slice(0, 10)) || (!!this.max && value > this.max.slice(0, 10));
    }

    private toDateValue(date: Date): string {
        const year = date.getFullYear();
        const month = `${date.getMonth() + 1}`.padStart(2, '0');
        const day = `${date.getDate()}`.padStart(2, '0');

        return `${year}-${month}-${day}`;
    }
}
