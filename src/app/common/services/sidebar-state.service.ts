import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'agent_sidebar_collapsed';

@Injectable({
  providedIn: 'root'
})
export class SidebarStateService {
  readonly collapsed = signal(localStorage.getItem(STORAGE_KEY) === '1');

  private readonly mobileQuery = window.matchMedia('(max-width: 767px)');
  readonly isMobile = signal(this.mobileQuery.matches);
  readonly mobileOpen = signal(false);

  constructor() {
    this.mobileQuery.addEventListener('change', event => {
      this.isMobile.set(event.matches);
      if (!event.matches) this.mobileOpen.set(false);
    });
  }

  toggle(): void {
    this.setCollapsed(!this.collapsed());
  }

  setCollapsed(value: boolean): void {
    this.collapsed.set(value);
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
  }
}
