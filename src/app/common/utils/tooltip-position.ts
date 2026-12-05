export function placeTooltip(tooltip: HTMLElement, anchorX: number, anchorTop: number, anchorBottom: number, gap = 8): void {
    const rect = tooltip.getBoundingClientRect();
    const below = anchorTop - rect.height - gap < 4;
    const left = Math.min(Math.max(anchorX - rect.width / 2, 4), window.innerWidth - rect.width - 4);

    tooltip.style.top = `${below ? anchorBottom + gap : anchorTop - rect.height - gap}px`;
    tooltip.style.left = `${left}px`;
    tooltip.style.setProperty('--arrow-x', `${Math.min(Math.max(anchorX - left, 12), rect.width - 12)}px`);
    tooltip.classList.toggle('app-tooltip--below', below);
}
