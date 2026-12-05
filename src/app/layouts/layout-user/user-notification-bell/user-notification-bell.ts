import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { URL_ENDPOINT } from '../../../common/constants/url-endpoint';
import { UserNotificationService } from '../../../common/services/user-notification.service';

@Component({
  selector: 'app-user-notification-bell',
  imports: [LucideAngularModule, DatePipe],
  templateUrl: './user-notification-bell.html'
})
export class UserNotificationBellComponent {
  readonly notificationService = inject(UserNotificationService);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly isOpen = signal(false);

  formatMoney(value: number): string {
    return value.toLocaleString('vi-VN') + 'đ';
  }

  toggle(): void {
    if (this.isOpen()) {
      this.close();
      return;
    }

    this.isOpen.set(true);
    this.notificationService.load();
  }

  openHistory(): void {
    this.close();
    this.router.navigate(['/', URL_ENDPOINT.USER, URL_ENDPOINT.USER_HISTORY]);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isOpen() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.notificationService.markRead();
  }
}
