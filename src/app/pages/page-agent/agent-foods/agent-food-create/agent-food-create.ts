import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { Observable } from 'rxjs';
import { StoreFoodService } from '../../../../common/services/store-food.service';
import { StoreFoodCategoryService } from '../../../../common/services/store-food-category.service';
import { ProfileService } from '../../../../common/services/profile.service';
import { ToastService } from '../../../../common/services/toast.service';
import { URL_ENDPOINT } from '../../../../common/constants/url-endpoint';
import { BaseResponse } from '../../../../common/models/base-response.model';
import { CreateStoreFoodRequest } from '../../../../common/models/store-food.model';
import { DropdownComponent, DropdownOption } from '../../../../shared/component/dropdown/dropdown';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../../common/guard/unsaved-changes.guard';
import { ImageCropperComponent } from '../../../../shared/component/image-cropper/image-cropper';
import { MoneyInputComponent } from '../../../../shared/component/money-input/money-input';
import { CheckboxComponent } from '../../../../shared/component/checkbox/checkbox';
import { TooltipDirective } from '../../../../shared/directive/tooltip.directive';

@Component({
  selector: 'app-page-agent-food-create',
  imports: [TooltipDirective, CheckboxComponent, FormsModule, DropdownComponent, LucideAngularModule, ImageCropperComponent, MoneyInputComponent],
  templateUrl: './agent-food-create.html'
})
export class PageAgentFoodCreateComponent implements HasUnsavedChanges {
  private readonly storeFoodService = inject(StoreFoodService);
  private readonly categoryService = inject(StoreFoodCategoryService);
  private readonly profileService = inject(ProfileService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  readonly storeRefCode = signal('');
  readonly categoryOptions = signal<DropdownOption[]>([]);
  readonly isSubmitting = signal(false);
  private saved = false;
  private readonly initialState: string;

  constructor() {
    this.initialState = this.serializeState();
    trackUnsavedChanges(() => this.hasUnsavedChanges());

    this.profileService.getMyProfile().subscribe(profile => {
      const refCode = profile.data?.store?.refCode;

      if (!refCode) {
        this.toastService.error('Không tìm thấy cửa hàng của đại lý');
        return;
      }

      this.storeRefCode.set(refCode);
      this.categoryService.getByStoreRefCode(refCode).subscribe({
        next: response => this.categoryOptions.set((response.data ?? []).map(x => ({ label: x.categoryName, value: x.id }))),
        error: () => this.toastService.error('Không tải được danh mục món')
      });
    });
  }

  hasUnsavedChanges(): boolean {
    return !this.saved && this.serializeState() !== this.initialState;
  }

  private serializeState(): string {
    return JSON.stringify([{ ...this.form(), thumbnailFile: !!this.form().thumbnailFile }, this.bulkText(), this.bulkCategoryId()]);
  }

  thumbnailPreview = signal<string | null>(null);

  cropFile = signal<File | null>(null);

  readonly errors = signal<{ foodName?: string; category?: string }>({});

  clearError(key: 'foodName' | 'category'): void {
    if (this.errors()[key]) this.errors.update(e => ({ ...e, [key]: undefined }));
  }

  private validate(): boolean {
    const errors = {
      foodName: this.form().foodName?.trim() ? undefined : 'Vui lòng nhập tên món',
      category: this.form().storeFoodCategoryId ? undefined : 'Vui lòng chọn danh mục'
    };
    this.errors.set(errors);
    return !errors.foodName && !errors.category;
  }
  productCodeError = signal<string | null>(null);
  isCheckingCode = signal(false);

  checkProductCode(onValid?: () => void): void {
    const code = (this.form().productCode ?? '').trim();

    this.productCodeError.set(null);

    if (!code) {
      onValid?.();
      return;
    }

    this.isCheckingCode.set(true);

    this.storeFoodService.checkProductCode(code).subscribe({
      next: response => {
        this.isCheckingCode.set(false);

        if (response.isSuccess && response.data) {
          this.productCodeError.set(`Mã "${code}" đã tồn tại`);
          return;
        }

        onValid?.();
      },
      error: () => {
        this.isCheckingCode.set(false);
        onValid?.();
      }
    });
  }

  mode = signal<'single' | 'bulk'>('single');
  bulkText = signal('');
  bulkCategoryId = signal<number>(0);

  bulkNames = computed(() => this.parseFoodNames(this.bulkText()));

  private parseFoodNames(text: string): string[] {
    const trimmed = text.trim();

    if (!trimmed) return [];

    let lines: string[];

    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : parsed?.foodNames;
      lines = Array.isArray(list) ? list.map(x => String(x)) : trimmed.split(/\r?\n/);
    } catch {
      lines = trimmed.split(/\r?\n/);
    }

    const numberPattern = /^\s*\d+\s*[.)\-:]\s*/;
    const hasNumbered = lines.some(line => numberPattern.test(line));

    const names = lines
      .filter(line => !hasNumbered || numberPattern.test(line))
      .map(line => line.replace(numberPattern, '').trim())
      .filter(line => line.length > 0);

    return [...new Set(names)];
  }

  submitBulk(): void {
    this.save(this.storeFoodService.createBulk({
      storeFoodCategoryId: this.bulkCategoryId(),
      foodNames: this.bulkNames()
    }));
  }

  private save(request$: Observable<BaseResponse<unknown>>): void {
    if (this.isSubmitting()) return;

    this.isSubmitting.set(true);
    request$.subscribe({
      next: response => {
        this.isSubmitting.set(false);

        if (!response.isSuccess) {
          this.toastService.error(response.message);
          return;
        }

        this.toastService.success(response.message);
        this.saved = true;
        this.close();
      },
      error: () => {
        this.isSubmitting.set(false);
        this.toastService.error('Thêm món ăn thất bại');
      }
    });
  }

  form = signal<CreateStoreFoodRequest>({
    storeRefCode: '',
    foodName: '',
    productCode: '',
    thumbnailFile: null,
    description: '',
    price: 0,
    costPrice: 0,
    quantity: 0,
    storeFoodCategoryId: 0,
    isPayLater: false,
    optionGroups: []
  });

  onThumbnailChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (file) this.cropFile.set(file);
  }

  onThumbnailCropped(file: File): void {
    this.cropFile.set(null);
    this.form.update(value => ({
      ...value,
      thumbnailFile: file
    }));

    this.thumbnailPreview.set(URL.createObjectURL(file));
  }

  addOptionGroup(): void {
    this.form.update(value => ({
      ...value,
      optionGroups: [
        ...value.optionGroups,
        {
          groupName: '',
          isRequired: false,
          minSelect: 0,
          maxSelect: 1,
          sortOrder: value.optionGroups.length,
          options: []
        }
      ]
    }));
  }

  removeOptionGroup(groupIndex: number): void {
    this.form.update(value => ({
      ...value,
      optionGroups: value.optionGroups.filter((_, index) => index !== groupIndex)
    }));
  }

  addOption(groupIndex: number): void {
    this.form.update(value => {
      const optionGroups = [...value.optionGroups];
      const group = { ...optionGroups[groupIndex] };

      group.options = [
        ...group.options,
        {
          optionName: '',
          additionalPrice: 0,
          isAvailable: true,
          sortOrder: group.options.length
        }
      ];

      optionGroups[groupIndex] = group;

      return {
        ...value,
        optionGroups
      };
    });
  }

  removeOption(groupIndex: number, optionIndex: number): void {
    this.form.update(value => {
      const optionGroups = [...value.optionGroups];
      const group = { ...optionGroups[groupIndex] };

      group.options = group.options.filter((_, index) => index !== optionIndex);
      optionGroups[groupIndex] = group;

      return {
        ...value,
        optionGroups
      };
    });
  }

  addDefaultOptions(): void {
    this.form.update(value => ({
      ...value,
      optionGroups: [
        ...value.optionGroups,
        {
          groupName: 'Độ ngọt',
          isRequired: true,
          minSelect: 1,
          maxSelect: 1,
          sortOrder: value.optionGroups.length,
          options: [
            { optionName: '0%', additionalPrice: 0, isAvailable: true, sortOrder: 0 },
            { optionName: '25%', additionalPrice: 0, isAvailable: true, sortOrder: 1 },
            { optionName: '50%', additionalPrice: 0, isAvailable: true, sortOrder: 2 },
            { optionName: '75%', additionalPrice: 0, isAvailable: true, sortOrder: 3 },
            { optionName: '100%', additionalPrice: 0, isAvailable: true, sortOrder: 4 }
          ]
        },
        {
          groupName: 'Lượng đá',
          isRequired: true,
          minSelect: 1,
          maxSelect: 1,
          sortOrder: value.optionGroups.length + 1,
          options: [
            { optionName: 'Ít đá', additionalPrice: 0, isAvailable: true, sortOrder: 0 },
            { optionName: 'Không đá', additionalPrice: 0, isAvailable: true, sortOrder: 1 },
            { optionName: 'Nhiều đá', additionalPrice: 0, isAvailable: true, sortOrder: 2 },
            { optionName: 'Bình thường', additionalPrice: 0, isAvailable: true, sortOrder: 3 }
          ]
        }
      ]
    }));
  }

  private normalizeOptionGroups(): void {
    this.form.update(value => ({
      ...value,
      optionGroups: value.optionGroups.map((group, groupIndex) => ({
        ...group,
        minSelect: group.isRequired ? 1 : 0,
        maxSelect: 1,
        sortOrder: groupIndex,
        options: group.options.map((option, optionIndex) => ({
          ...option,
          sortOrder: optionIndex,
          isAvailable: option.isAvailable ?? true,
          additionalPrice: option.additionalPrice ?? 0
        }))
      }))
    }));
  }

  submit(): void {
    if (!this.validate()) return;

    this.checkProductCode(() => {
      this.normalizeOptionGroups();

      this.save(this.storeFoodService.create({
        ...this.form(),
        storeRefCode: this.storeRefCode()
      }));
    });
  }

  close(): void {
    this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_FOODS]);
  }
}