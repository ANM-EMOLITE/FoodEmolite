import { Directive, effect, inject, input, TemplateRef, untracked, ViewContainerRef } from '@angular/core';
import { AuthService } from '../../common/services/auth.service';

/** Chỉ hiện phần tử khi có ít nhất một trong các quyền: `*appCan="'staff.create'"`. Chủ cửa hàng luôn thấy. */
@Directive({
  selector: '[appCan]'
})
export class CanDirective {
  readonly appCan = input.required<string | readonly string[]>();

  constructor() {
    const authService = inject(AuthService);
    const template = inject(TemplateRef);
    const container = inject(ViewContainerRef);

    effect(() => {
      const codes = this.appCan();
      const allowed = authService.can(...(typeof codes === 'string' ? [codes] : codes));

      untracked(() => {
        if (!allowed) {
          container.clear();
        } else if (container.length === 0) {
          container.createEmbeddedView(template);
        }
      });
    });
  }
}
