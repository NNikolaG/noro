import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectAccess } from '../../core/auth/admin-access';
import type { Page } from '../../core/http/page';
import { HectaresPipe } from '../../ui/hectares';
import { Icon } from '../../ui/icon';
import { Tooltip } from '../../ui/tooltip/tooltip';
import type { Schema } from './admin-api';
import { adminData } from './admin-data';
import { ago, count, date } from './labels';
import { LoadStatus } from './load-status';
import { SubscriptionList } from './subscription-list';
import { UserList } from './user-list';
import { WeeklyChart } from './weekly-chart';

type Metric = 'users' | 'parcels' | 'alerts';

const recentWeeks = 4;

@Component({
  selector: 'noro-overview',
  imports: [HectaresPipe, Icon, LoadStatus, RouterLink, SubscriptionList, Tooltip, UserList, WeeklyChart],
  templateUrl: './overview.html',
  styleUrls: ['./content.scss', './overview.scss'],
})
export class Overview {
  protected readonly can = injectAccess();
  protected readonly overview = adminData<Schema['AdminOverview']>(() => 'overview');
  protected readonly newest = adminData<Page<Schema['AdminUser']>>(() => 'users', () => ({ limit: '5' }));
  protected readonly metric = signal<Metric>('users');
  protected readonly ago = ago;
  protected readonly count = count;
  protected readonly date = date;

  private readonly summary = computed(() => this.overview.hasValue() ? this.overview.value() : undefined);

  protected readonly metrics = computed(() => {
    const summary = this.summary();
    if (!summary) return [];
    const { confirmed, own_activity, false_alarm, unanswered } = summary.feedback;
    const totals = [
      { key: 'users', label: 'Korisnici', chart: 'Novi korisnici po nedelji', total: summary.users },
      { key: 'parcels', label: 'Parcele', chart: 'Nove parcele po nedelji', total: summary.parcels.total },
      { key: 'alerts', label: 'Upozorenja', chart: 'Upozorenja po nedelji u kojoj je promena uočena',
        total: confirmed + own_activity + false_alarm + unanswered },
    ] as const;
    return totals.map(item => ({
      ...item,
      recent: summary.weeks.slice(-recentWeeks).reduce((sum, week) => sum + week[item.key], 0),
      weeks: summary.weeks.map(week => ({ start: week.start, value: week[item.key] })),
    }));
  });
  protected readonly selected = computed(() => this.metrics().find(item => item.key === this.metric()));

  /** Vlasnikova sopstvena seča je stvarna promena, pa se računa kao tačno upozorenje. */
  protected readonly feedback = computed(() => {
    const feedback = this.summary()?.feedback;
    if (!feedback) return null;
    const { confirmed, own_activity, false_alarm, unanswered } = feedback;
    const answered = confirmed + own_activity + false_alarm;
    return {
      answered,
      accuracy: answered ? Math.round((confirmed + own_activity) / answered * 100) : null,
      parts: [
        { key: 'confirmed', label: 'Promena potvrđena', value: confirmed },
        { key: 'own', label: 'Radio je vlasnik', value: own_activity },
        { key: 'false', label: 'Lažna uzbuna', value: false_alarm },
        { key: 'none', label: 'Bez odgovora', value: unanswered },
      ],
    };
  });

  protected refresh() {
    this.overview.reload();
    this.newest.reload();
  }
}
