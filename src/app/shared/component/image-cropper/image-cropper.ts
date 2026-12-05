import { Component, ElementRef, OnDestroy, OnInit, ViewChild, computed, input, output, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

const MAX_ZOOM = 4;
const OUTPUT_MAX = 1024;

@Component({
  selector: 'app-image-cropper',
  imports: [LucideAngularModule],
  templateUrl: './image-cropper.html'
})
export class ImageCropperComponent implements OnInit, OnDestroy {
  readonly file = input.required<File>();
  readonly round = input(false);
  readonly title = input('Chỉnh ảnh');

  readonly cropped = output<File>();
  readonly cancelled = output<void>();

  @ViewChild('viewport', { static: true }) private viewport!: ElementRef<HTMLElement>;

  readonly maxZoom = MAX_ZOOM;
  readonly src = signal('');
  readonly natural = signal({ width: 0, height: 0 });
  readonly size = signal(0);
  readonly zoom = signal(1);
  readonly offset = signal({ x: 0, y: 0 });
  readonly isSaving = signal(false);

  readonly scale = computed(() => {
    const { width, height } = this.natural();
    return width && height ? Math.max(this.size() / width, this.size() / height) * this.zoom() : 1;
  });

  readonly transform = computed(() => `translate(${this.offset().x}px, ${this.offset().y}px) scale(${this.scale()})`);

  private image = new Image();
  private drag: { pointerId: number; x: number; y: number; ox: number; oy: number } | null = null;

  ngOnInit(): void {
    this.src.set(URL.createObjectURL(this.file()));
    this.image.onload = () => {
      this.size.set(this.viewport.nativeElement.clientWidth);
      this.natural.set({ width: this.image.naturalWidth, height: this.image.naturalHeight });
      const scale = this.scale();
      this.offset.set(this.clamp((this.size() - this.image.naturalWidth * scale) / 2, (this.size() - this.image.naturalHeight * scale) / 2));
    };
    this.image.src = this.src();
  }

  ngOnDestroy(): void {
    URL.revokeObjectURL(this.src());
  }

  onPointerDown(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ox: this.offset().x, oy: this.offset().y };
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.drag || this.drag.pointerId !== event.pointerId) return;
    this.offset.set(this.clamp(this.drag.ox + event.clientX - this.drag.x, this.drag.oy + event.clientY - this.drag.y));
  }

  onPointerUp(): void {
    this.drag = null;
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    const rect = this.viewport.nativeElement.getBoundingClientRect();
    this.setZoom(this.zoom() * (event.deltaY < 0 ? 1.1 : 1 / 1.1), event.clientX - rect.left, event.clientY - rect.top);
  }

  setZoom(value: number, anchorX = this.size() / 2, anchorY = this.size() / 2): void {
    const oldScale = this.scale();
    this.zoom.set(Math.min(Math.max(value, 1), MAX_ZOOM));
    const ratio = this.scale() / oldScale;
    const { x, y } = this.offset();
    this.offset.set(this.clamp(anchorX - (anchorX - x) * ratio, anchorY - (anchorY - y) * ratio));
  }

  save(): void {
    const scale = this.scale();
    const source = this.size() / scale;
    const outSize = Math.round(Math.min(OUTPUT_MAX, source));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = outSize;
    canvas.getContext('2d')!.drawImage(this.image, -this.offset().x / scale, -this.offset().y / scale, source, source, 0, 0, outSize, outSize);

    const file = this.file();
    const type = file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg';
    const name = file.name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg');

    this.isSaving.set(true);
    canvas.toBlob(blob => {
      this.isSaving.set(false);
      if (blob) this.cropped.emit(new File([blob], name, { type }));
    }, type, 0.92);
  }

  private clamp(x: number, y: number): { x: number; y: number } {
    const scale = this.scale();
    const { width, height } = this.natural();
    return {
      x: Math.min(0, Math.max(this.size() - width * scale, x)),
      y: Math.min(0, Math.max(this.size() - height * scale, y))
    };
  }
}
