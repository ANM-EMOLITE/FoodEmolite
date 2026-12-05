import { Component, ElementRef, ViewChild, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

const MAX_DIGITS = 15;
const format = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

@Component({
  selector: 'app-money-input',
  templateUrl: './money-input.html',
  host: { class: 'block' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyInputComponent), multi: true }]
})
export class MoneyInputComponent implements ControlValueAccessor {
  readonly placeholder = input('');
  readonly suffix = input('đ');

  @ViewChild('field', { static: true }) private field!: ElementRef<HTMLInputElement>;

  readonly display = signal('');
  readonly disabled = signal(false);

  private onChange: (value: number | null) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: number | string | null): void {
    const digits = value === null || value === undefined || value === '' ? '' : String(Math.trunc(Math.abs(Number(value)) || 0));
    this.display.set(format(digits));
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  onInput(): void {
    const el = this.field.nativeElement;
    const digitsBeforeCaret = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, '').length;
    const digits = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITS);
    const text = format(digits);

    el.value = text;
    this.display.set(text);

    let caret = 0;
    for (let seen = 0; caret < text.length && seen < digitsBeforeCaret; caret++) {
      if (/\d/.test(text[caret])) seen++;
    }
    el.setSelectionRange(caret, caret);

    this.onChange(digits ? Number(digits) : null);
  }
}
