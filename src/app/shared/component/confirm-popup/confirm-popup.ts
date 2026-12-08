import { Component, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-confirm-popup',
  imports: [LucideAngularModule],
  templateUrl: './confirm-popup.html'
})
export class ConfirmPopupComponent {
  title = input.required<string>();
  message = input.required<string>();
  confirmText = input('Xác nhận');
  cancelText = input('Huỷ');
  isSubmitting = input(false);
  tone = input<'danger' | 'primary'>('danger');

  confirmed = output<void>();
  cancelled = output<void>();
}