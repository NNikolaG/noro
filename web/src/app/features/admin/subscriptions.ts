import { Component, signal } from '@angular/core';
import type { Schema } from './admin-api';
import { adminPage } from './admin-data';
import { ListFilters } from './list-filters';
import { LoadStatus } from './load-status';
import { PageControls } from './page-controls';
import { SubscriptionList } from './subscription-list';

@Component({
  selector: 'noro-subscriptions',
  imports: [ListFilters, LoadStatus, PageControls, SubscriptionList],
  templateUrl: './subscriptions.html',
  styleUrl: './content.scss',
})
export class Subscriptions {
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly page = adminPage<Schema['AdminSubscription']>('subscriptions', this.filters);
}
