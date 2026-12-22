import { injectAccess } from '../../core/auth/admin-access';
import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from '../../ui/avatar/avatar';
import { HectaresPipe } from '../../ui/hectares';
import { Icon } from '../../ui/icon';
import type { Schema } from './admin-api';
import { adminData, adminPage, routeId } from './admin-data';
import { date } from './labels';
import { LoadStatus } from './load-status';
import { PageControls } from './page-controls';
import { UserAccess } from './user-access/user-access';
import { SubscriptionList } from './subscription-list';

@Component({
  selector: 'noro-user-details',
  imports: [Avatar, Icon, RouterLink, HectaresPipe, LoadStatus, PageControls, SubscriptionList, UserAccess],
  templateUrl: './user-details.html',
  styleUrl: './content.scss',
})
export class UserDetails {
  protected readonly can = injectAccess();
  private readonly id = routeId();
  protected readonly account = adminData<Schema['AdminUser']>(() => `users/${encodeURIComponent(this.id())}`);
  protected readonly history = adminPage<Schema['AdminSubscription']>('subscriptions', computed(() => ({ user_id: this.id() })));
  protected readonly date = date;
}
