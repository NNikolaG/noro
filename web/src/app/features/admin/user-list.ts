import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from '../../ui/avatar/avatar';
import type { Schema } from './admin-api';
import { ago, date, day, roles, userState } from './labels';

@Component({
  selector: 'noro-user-list',
  imports: [Avatar, RouterLink],
  templateUrl: './user-list.html',
  styleUrl: './list.scss',
})
export class UserList {
  readonly rows = input.required<readonly Schema['AdminUser'][]>();
  protected readonly ago = ago;
  protected readonly date = date;
  protected readonly day = day;
  protected readonly roles = roles;
  protected readonly state = userState;
}
