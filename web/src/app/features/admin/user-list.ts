import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from '../../ui/avatar/avatar';
import { Icon } from '../../ui/icon';
import { plural } from '../../ui/plural';
import type { Schema } from './admin-api';
import { ago, date, roles, userState } from './labels';

@Component({
  selector: 'noro-user-list',
  imports: [Avatar, Icon, RouterLink],
  templateUrl: './user-list.html',
  styleUrls: ['./content.scss', './list.scss'],
})
export class UserList {
  readonly rows = input.required<readonly Schema['AdminUser'][]>();
  protected readonly ago = ago;
  protected readonly date = date;
  protected readonly roles = roles;
  protected readonly state = userState;

  protected parcels({ plan }: Schema['AdminUser']) {
    const used = plan.usage.parcels;
    const limit = plan.limits.parcels;
    if (!used) return 'Bez parcela';
    return `${limit === null ? used : `${used} od ${limit}`} ${plural(limit ?? used, limit === null ? 'parcela' : 'parcele', 'parcele', 'parcela')}`;
  }
}
