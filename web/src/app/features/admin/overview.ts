import { injectAccess } from '../../core/auth/admin-access';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Schema } from './admin-api';
import { adminData } from './admin-data';
import { LoadStatus } from './load-status';
import { SubscriptionList } from './subscription-list';

@Component({
  selector: 'noro-overview',
  imports: [RouterLink, LoadStatus, SubscriptionList],
  templateUrl: './overview.html',
  styleUrl: './content.scss',
})
export class Overview {
  protected readonly can = injectAccess();
  protected readonly overview = adminData<Schema['AdminOverview']>(() => 'overview');
}
