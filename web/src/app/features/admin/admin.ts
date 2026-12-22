import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { adminHome, injectAccess } from '../../core/auth/admin-access';
import { Auth } from '../../core/auth/auth';
import { ProfileMenu } from '../../core/shell/profile-menu';
import { Icon } from '../../ui/icon';

const sections = [
  { path: '/admin', label: 'Pregled', permission: 'overview.read', icon: 'catalog' },
  { path: '/admin/users', label: 'Korisnici', permission: 'users.read', icon: 'account' },
  { path: '/admin/subscriptions', label: 'Pretplate', permission: 'subscriptions.read', icon: 'calendar' },
  { path: '/admin/audit-log', label: 'Dnevnik', permission: 'audit.read', icon: 'list' },
] as const;

@Component({
  selector: 'noro-admin',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon, ProfileMenu],
  styleUrl: './admin.scss',
  templateUrl: './admin.html',
})
export class Admin {
  protected readonly auth = inject(Auth);
  private readonly can = injectAccess();
  protected readonly home = computed(() => adminHome(this.auth.user()));
  protected readonly sections = computed(() => sections.filter(section => this.can(section.permission)));
}
