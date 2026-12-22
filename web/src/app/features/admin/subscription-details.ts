import { injectAccess } from '../../core/auth/admin-access';
import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Schema } from './admin-api';
import { Avatar } from '../../ui/avatar/avatar';
import { Icon } from '../../ui/icon';
import { formatDays } from '../../ui/plural';
import { adminData, routeId } from './admin-data';
import { CopyId } from './copy-id';
import { date, sources, statuses, statusTones } from './labels';
import { LoadStatus } from './load-status';

@Component({
  selector: 'noro-subscription-details',
  imports: [Avatar, CopyId, Icon, RouterLink, LoadStatus],
  templateUrl: './subscription-details.html',
  styleUrls: ['./content.scss', './details.scss'],
})
export class SubscriptionDetails {
  protected readonly can = injectAccess();
  private readonly id = routeId();
  protected readonly subscription = adminData<Schema['AdminSubscription']>(() => `subscriptions/${encodeURIComponent(this.id())}`);
  protected readonly date = date;
  protected readonly sources = sources;
  protected readonly statuses = statuses;
  protected readonly tones = statusTones;

  /** Koliko je perioda prošlo. Bez roka nema šta da se meri. */
  protected readonly period = computed(() => {
    const item = this.subscription.hasValue() ? this.subscription.value() : null;
    if (!item?.ends_at) return null;
    const [now, start, end] = [Date.now(), Date.parse(item.starts_at), Date.parse(item.ends_at)];
    const days = Math.ceil((end - now) / 86_400_000);
    return {
      elapsed: end > start ? Math.min(1, Math.max(0, (now - start) / (end - start))) : 1,
      label: days > 0 ? `Još ${formatDays(days)}` : 'Period je završen',
    };
  });
}
