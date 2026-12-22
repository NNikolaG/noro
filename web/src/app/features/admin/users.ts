import { Component, signal } from '@angular/core';
import type { Schema } from './admin-api';
import { adminPage } from './admin-data';
import { ListFilters } from './list-filters';
import { LoadStatus } from './load-status';
import { PageControls } from './page-controls';
import { UserList } from './user-list';

@Component({
  selector: 'noro-users',
  imports: [ListFilters, LoadStatus, PageControls, UserList],
  templateUrl: './users.html',
  styleUrl: './content.scss',
})
export class Users {
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly page = adminPage<Schema['AdminUser']>('users', this.filters);
}
