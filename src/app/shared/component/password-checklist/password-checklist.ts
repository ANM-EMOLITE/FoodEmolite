import { Component, Input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { PASSWORD_RULES } from '../../../common/utils/password-rules';

@Component({
  selector: 'app-password-checklist',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './password-checklist.html'
})
export class PasswordChecklistComponent {
  @Input() password = '';

  readonly rules = PASSWORD_RULES;
}
