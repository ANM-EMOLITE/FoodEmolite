import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { Observable } from 'rxjs';
import {
  StoreFoodResponse,
  UpdateStoreFoodRequest
} from '../../../../common/models/store-food.model';
import { BaseResponse } from '../../../../common/models/base-response.model';
import { StoreFoodService } from '../../../../common/services/store-food.service';
import { StoreFoodCategoryService } from '../../../../common/services/store-food-category.service';
import { ToastService } from '../../../../common/services/toast.service';
import { URL_ENDPOINT } from '../../../../common/constants/url-endpoint';
import { HasUnsavedChanges, trackUnsavedChanges } from '../../../../common/guard/unsaved-changes.guard';
import { DropdownComponent, DropdownOption } from '../../../../shared/component/dropdown/dropdown';
import { CheckboxComponent } from '../../../../shared/component/checkbox/checkbox';
import { ConfirmPopupComponent } from '../../../../shared/component/confirm-popup/confirm-popup';
import { ImageCropperComponent } from '../../../../shared/component/image-cropper/image-cropper';
import { MoneyInputComponent } from '../../../../shared/component/money-input/money-input';
import { TooltipDirective } from '../../../../shared/directive/tooltip.directive';
import { CanDirective } from '../../../../shared/directive/can.directive';
import { AuthService } from '../../../../common/services/auth.service';

@Component({
  selector: 'app-page-agent-food-edit',
  imports: [CanDirective, TooltipDirective, FormsModule, DropdownComponent, CheckboxComponent, LucideAngularModule, ConfirmPopupComponent, ImageCropperComponent, MoneyInputComponent],
  templateUrl: './agent-food-edit.html'
})
export class PageAgentFoodEditComponent implements HasUnsavedChanges {
  readonly authService = inject(AuthService);
  private readonly storeFoodService = inject(StoreFoodService);
  private readonly categoryService = inject(StoreFoodCategoryService);
  private readonly toastService = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly food = signal<StoreFoodResponse | null>(null);
  readonly categoryOptions = signal<DropdownOption[]>([]);
  readonly isSubmitting = signal(false);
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
  readonly isDeleteOpen = signal(false);
  private saved = false;
  private initialState = '';

  constructor() {
    trackUnsavedChanges(() => this.hasUnsavedChanges());

    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.storeFoodService.getDetail(id).subscribe({
      next: response => {
        if (!response.isSuccess || !response.data) {
          this.toastService.error(response.message || 'Không tìm thấy món ăn');
          this.close();
          return;
        }

        this.fillForm(response.data);
        this.categoryService.getByStoreRefCode(response.data.storeRefCode).subscribe(categories => {
          this.categoryOptions.set((categories.data ?? []).map(x => ({ label: x.categoryName, value: x.id })));
        });
      },
      error: () => {
        this.toastService.error('Không lấy được chi tiết món ăn');
        this.close();
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return !this.saved && !!this.initialState && this.serializeState() !== this.initialState;
  }

  private serializeState(): string {
    return JSON.stringify({ ...this.form(), thumbnailFile: !!this.form().thumbnailFile });
  }

  thumbnailPreview = signal<string | null>(null);

  cropFile = signal<File | null>(null);

  form = signal<UpdateStoreFoodRequest>({
    foodName: '',
    productCode: '',
    thumbnailFile: null,
    thumbnailUrl: null,
    description: '',
    price: 0,
    costPrice: 0,
    isAvailable: true,
    storeFoodCategoryId: null,
    optionGroups: []
  });

  private fillForm(food: StoreFoodResponse): void {
    this.food.set(food);
    this.form.set({
      foodName: food.foodName,
      productCode: food.productCode,
      thumbnailFile: null,
      thumbnailUrl: food.thumbnailUrl,
      description: food.description,
      price: food.price,
      costPrice: food.costPrice ?? 0,
      isAvailable: food.isAvailable,
      isPayLater: food.isPayLater ?? false,
      storeFoodCategoryId: food.storeFoodCategoryId ?? null,
      optionGroups: (food.optionGroups ?? []).map(group => ({
        id: group.id,
        groupName: group.groupName,
        isRequired: group.isRequired,
        minSelect: group.isRequired ? 1 : 0,
        maxSelect: 1,
        sortOrder: group.sortOrder,
        isDeleted: false,
        options: (group.options ?? []).map(option => ({
          id: option.id,
          optionName: option.optionName,
          additionalPrice: option.additionalPrice,
          isAvailable: option.isAvailable,
          sortOrder: option.sortOrder,
          isDeleted: false
        }))
      }))
    });

    this.thumbnailPreview.set(food.thumbnailUrl);
    this.initialState = this.serializeState();
  }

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
          id: null,
          groupName: '',
          isRequired: false,
          minSelect: 0,
          maxSelect: 1,
          sortOrder: value.optionGroups.length,
          isDeleted: false,
          options: []
        }
      ]
    }));
  }

  removeOptionGroup(groupIndex: number): void {
    this.form.update(value => {
      const optionGroups = [...value.optionGroups];

      optionGroups[groupIndex] = {
        ...optionGroups[groupIndex],
        isDeleted: true,
        options: optionGroups[groupIndex].options.map(option => ({
          ...option,
          isDeleted: true
        }))
      };

      return {
        ...value,
        optionGroups
      };
    });
  }

  addOption(groupIndex: number): void {
    this.form.update(value => {
      const optionGroups = [...value.optionGroups];
      const group = { ...optionGroups[groupIndex] };

      group.options = [
        ...group.options,
        {
          id: null,
          optionName: '',
          additionalPrice: 0,
          isAvailable: true,
          sortOrder: group.options.length,
          isDeleted: false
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
      const options = [...group.options];

      options[optionIndex] = {
        ...options[optionIndex],
        isDeleted: true
      };

      group.options = options;
      optionGroups[groupIndex] = group;

      return {
        ...value,
        optionGroups
      };
    });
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

  addDefaultOptions(): void {
    this.form.update(value => ({
      ...value,
      optionGroups: [
        ...value.optionGroups,
        {
          id: null,
          groupName: 'Độ ngọt',
          isRequired: true,
          minSelect: 1,
          maxSelect: 1,
          sortOrder: value.optionGroups.length,
          isDeleted: false,
          options: [
            { id: null, optionName: '0%', additionalPrice: 0, isAvailable: true, sortOrder: 0, isDeleted: false },
            { id: null, optionName: '25%', additionalPrice: 0, isAvailable: true, sortOrder: 1, isDeleted: false },
            { id: null, optionName: '50%', additionalPrice: 0, isAvailable: true, sortOrder: 2, isDeleted: false },
            { id: null, optionName: '75%', additionalPrice: 0, isAvailable: true, sortOrder: 3, isDeleted: false },
            { id: null, optionName: '100%', additionalPrice: 0, isAvailable: true, sortOrder: 4, isDeleted: false }
          ]
        },
        {
          id: null,
          groupName: 'Lượng đá',
          isRequired: true,
          minSelect: 1,
          maxSelect: 1,
          sortOrder: value.optionGroups.length + 1,
          isDeleted: false,
          options: [
            { id: null, optionName: 'Ít đá', additionalPrice: 0, isAvailable: true, sortOrder: 0, isDeleted: false },
            { id: null, optionName: 'Không đá', additionalPrice: 0, isAvailable: true, sortOrder: 1, isDeleted: false },
            { id: null, optionName: 'Nhiều đá', additionalPrice: 0, isAvailable: true, sortOrder: 2, isDeleted: false },
            { id: null, optionName: 'Bình thường', additionalPrice: 0, isAvailable: true, sortOrder: 3, isDeleted: false }
          ]
        }
      ]
    }));
  }

  submit(): void {
    if (!this.validate()) return;

    this.normalizeOptionGroups();

    const request = this.form();

    this.save(this.storeFoodService.update(this.food()!.id, {
      ...request,
      optionGroups: request.optionGroups.filter(group =>
        group.id !== null ||
        group.isDeleted ||
        group.groupName.trim() ||
        group.options.some(option =>
          option.id !== null ||
          option.isDeleted ||
          option.optionName.trim()
        )
      )
    }), 'Cập nhật món ăn thất bại');
  }

  delete(): void {
    this.isDeleteOpen.set(false);
    this.save(this.storeFoodService.delete(this.food()!.id), 'Xóa món ăn thất bại');
  }

  private save(request$: Observable<BaseResponse<unknown>>, errorMessage: string): void {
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
        this.toastService.error(errorMessage);
      }
    });
  }

  close(): void {
    this.router.navigate(['/', URL_ENDPOINT.AGENT, URL_ENDPOINT.AGENT_FOODS]);
  }
}