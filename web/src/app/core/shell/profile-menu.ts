import { Menu, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { booleanAttribute, Component, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';

import { Avatar } from '../../ui/avatar/avatar';
import { Icon } from '../../ui/icon';
import { adminHome } from '../auth/admin-access';
import { Auth } from '../auth/auth';
import { Theme } from '../theme';

/** Profil u dnu navigacije: ceo red otvara meni sa podešavanjima, temom i odjavom. */
@Component({
  selector: 'noro-profile-menu',
  imports: [Avatar, Icon, Menu, MenuItem, MenuTrigger],
  templateUrl: './profile-menu.html',
  styleUrl: './profile-menu.scss',
})
export class ProfileMenu {
  /** U administraciji nema stavke koja vodi na nju. */
  readonly admin = input(false, { transform: booleanAttribute });
  /** Izabrana je stavka koja otvara drugi ekran. */
  readonly opened = output<void>();
  private readonly router = inject(Router);
  protected readonly auth = inject(Auth);
  protected readonly theme = inject(Theme);
  protected readonly adminHome = adminHome;

  protected choose(value: string) {
    if (value === 'logout') {
      void this.auth.logout().catch(() => undefined);
    } else if (value.startsWith('/')) {
      this.opened.emit();
      void this.router.navigateByUrl(value);
    } else {
      this.theme.change(value);
    }
  }
}
