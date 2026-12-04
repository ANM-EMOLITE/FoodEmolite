import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

export interface HasUnsavedChanges {
    hasUnsavedChanges(): boolean;
}

@Injectable({ providedIn: 'root' })
export class UnsavedChangesService {
    readonly isOpen = signal(false);
    private resolver: ((leave: boolean) => void) | null = null;

    confirm(): Promise<boolean> {
        this.resolver?.(false);
        this.isOpen.set(true);
        return new Promise(resolve => this.resolver = resolve);
    }

    answer(leave: boolean): void {
        this.isOpen.set(false);
        this.resolver?.(leave);
        this.resolver = null;
    }
}

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = component =>
    !component?.hasUnsavedChanges?.() || inject(UnsavedChangesService).confirm();

/** Gọi trong constructor: hỏi lại khi tải lại / đóng tab mà còn thay đổi chưa lưu. */
export function trackUnsavedChanges(hasChanges: () => boolean): void {
    const handler = (event: BeforeUnloadEvent) => {
        if (!hasChanges()) return;
        event.preventDefault();
        event.returnValue = '';
    };

    window.addEventListener('beforeunload', handler);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('beforeunload', handler));
}
