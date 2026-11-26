import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'agent_sidebar_collapsed';

@Injectable({
  providedIn: 'root'
})
export class SidebarStateService {
  readonly collapsed = signal(localStorage.getItem(STORAGE_KEY) === '1');

  toggle(): void {
    this.setCollapsed(!this.collapsed());
  }

  setCollapsed(value: boolean): void {
    this.collapsed.set(value);
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
  }
}
