import { Component, computed, DestroyRef, ElementRef, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form, FormField } from '@angular/forms/signals';
import { finalize, type Observable } from 'rxjs';
import { injectAccess, type Permission } from '../../../core/auth/admin-access';
import { Auth } from '../../../core/auth/auth';
import { problemMessage, toApiError } from '../../../core/http/problem';
import { Icon } from '../../../ui/icon';
import { AdminApi, type Schema } from '../admin-api';
import { permissionLabels as labels, roles } from '../labels';

type Access = Schema['AdminAccess'];
type Action = 'edit' | 'status' | 'sessions';

const permissions = Object.keys(labels) as Permission[];

function current({ role, permissions, suspended }: Access): Access {
  return { role, permissions, suspended };
}

@Component({
  imports: [FormField, Icon],
  selector: 'noro-user-access',
  styleUrl: './user-access.scss',
  templateUrl: './user-access.html',
})
export class UserAccess {
  readonly user = input.required<Schema['User']>();
  readonly updated = output<Schema['AdminUser']>();
  readonly refresh = output<void>();
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(AdminApi);
  private readonly auth = inject(Auth);
  private readonly can = injectAccess();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('confirmation');
  protected readonly roles = roles;
  protected readonly labels = labels;
  protected readonly permissions = permissions;
  protected readonly self = computed(() => this.user().id === this.auth.user()?.id);
  protected readonly manage = computed(() => !this.self() && this.auth.user()?.role === 'superadmin');
  protected readonly revoke = computed(() => !this.self() && this.can('sessions.revoke') &&
    (this.manage() || (this.user().role === 'user' && !this.user().permissions.length)));
  protected readonly action = signal<Action>('edit');
  protected readonly pending = signal(false);
  protected readonly conflict = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly review = signal(false);
  private readonly draft = linkedSignal(() => this.initial());
  protected readonly fields = form(this.draft);
  protected readonly superadmin = computed(() => this.draft().role === 'superadmin');
  protected readonly proposed = computed<Access>(() => {
    const previous = current(this.user());
    if (this.action() === 'status') return { ...previous, suspended: !previous.suspended };
    const { role, grants } = this.draft();
    return {
      role, suspended: previous.suspended,
      permissions: role === 'superadmin' ? [] : permissions.filter(key =>
        grants[key] && (key !== 'sessions.revoke' || grants['users.read'])),
    };
  });
  protected readonly changed = computed(() => {
    const before = this.user();
    const after = this.proposed();
    return before.role !== after.role || before.permissions.length !== after.permissions.length ||
      after.permissions.some(key => !before.permissions.includes(key));
  });

  private initial() {
    const grants = Object.fromEntries(permissions.map(key =>
      [key, this.user().permissions.includes(key)])) as Record<Permission, boolean>;
    return { role: this.user().role, grants };
  }

  protected open(action: Action) {
    this.draft.set(this.initial());
    this.action.set(action);
    this.review.set(action !== 'edit');
    this.conflict.set(false);
    this.error.set('');
    this.message.set('');
    this.dialog().nativeElement.showModal();
  }

  protected confirm() {
    if (this.pending() || this.conflict()) return;
    const action = this.action();
    if (action === 'sessions' ? !this.revoke() : !this.manage()) return;
    if (action === 'edit' && !this.changed()) return;
    const user = this.user();
    const request: Observable<void | Schema['AdminUser']> = action === 'sessions'
      ? this.api.revokeSessions(user.id)
      : this.api.updateAccess(user.id, { ...this.proposed(), expected: current(user) });
    this.pending.set(true);
    this.error.set('');
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.pending.set(false))).subscribe({
      next: account => {
        this.dialog().nativeElement.close();
        if (account) this.updated.emit(account);
        this.message.set(account ? 'Pristup je ažuriran.' : 'Sve sesije su završene.');
      },
      error: cause => {
        const { problem } = toApiError(cause);
        this.conflict.set(problem.status === 409);
        this.error.set(this.conflict() ? 'Pristup se u međuvremenu promenio. Učitaj trenutno stanje.' : problemMessage(problem));
      },
    });
  }
}
