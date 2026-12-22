import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Schema } from './admin-api';
import { adminPage } from './admin-data';
import { day, roles } from './labels';
import { ListFilters } from './list-filters';
import { LoadStatus } from './load-status';
import { PageControls } from './page-controls';

@Component({
  selector: 'noro-users',
  imports: [RouterLink, ListFilters, LoadStatus, PageControls],
  templateUrl: './users.html',
  styleUrl: './content.scss',
})
export class Users {
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly page = adminPage<Schema['AdminUser']>('users', this.filters);
  protected readonly day = day;
  protected readonly roles = roles;
}
