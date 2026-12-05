import { Directive, ElementRef, HostListener, Input, OnDestroy, Renderer2, inject } from '@angular/core';
import { placeTooltip } from '../../common/utils/tooltip-position';

@Directive({
    selector: '[appTooltip]',
    standalone: true
})
export class TooltipDirective implements OnDestroy {
    @Input('appTooltip') text: string | null | undefined = '';

    private readonly el = inject(ElementRef<HTMLElement>);
    private readonly renderer = inject(Renderer2);
    private tooltipEl: HTMLElement | null = null;

    @HostListener('mouseenter')
    onMouseEnter(): void {
        this.show();
    }

    @HostListener('mouseleave')
    onMouseLeave(): void {
        this.hide();
    }

    @HostListener('window:scroll')
    onWindowScroll(): void {
        this.hide();
    }

    private show(): void {
        if (this.tooltipEl || !this.text) {
            return;
        }

        const tooltip = this.renderer.createElement('div') as HTMLElement;
        this.renderer.addClass(tooltip, 'app-tooltip');
        this.renderer.appendChild(tooltip, this.renderer.createText(this.text));
        this.renderer.appendChild(document.body, tooltip);

        const hostRect = this.el.nativeElement.getBoundingClientRect();
        placeTooltip(tooltip, hostRect.left + hostRect.width / 2, hostRect.top, hostRect.bottom);

        this.tooltipEl = tooltip;
    }

    private hide(): void {
        if (this.tooltipEl) {
            this.renderer.removeChild(document.body, this.tooltipEl);
            this.tooltipEl = null;
        }
    }

    ngOnDestroy(): void {
        this.hide();
    }
}
