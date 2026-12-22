import { injectAccess } from '../../core/auth/admin-access';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Schema } from './admin-api';
import { Icon } from '../../ui/icon';
import { adminData, routeId } from './admin-data';
import { date, sources, statuses } from './labels';
import { LoadStatus } from './load-status';

@Component({
  selector: 'noro-subscription-details',
  imports: [Icon, RouterLink, LoadStatus],
  templateUrl: './subscription-details.html',
  styleUrl: './content.scss',
})
export class SubscriptionDetails {
  protected readonly can = injectAccess();
  private readonly id = routeId();
  protected readonly subscription = adminData<Schema['AdminSubscription']>(() => `subscriptions/${encodeURIComponent(this.id())}`);
  protected readonly date = date;
  protected readonly sources = sources;
  protected readonly statuses = statuses;
}
