import { injectAccess } from '../../core/auth/admin-access';
import { Component, computed, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Avatar } from '../../ui/avatar/avatar';
import { plural } from '../../ui/plural';
import type { Schema } from './admin-api';
import { adminPage } from './admin-data';
import { steps, timeline } from './audit-timeline';
import { accessChanges, date, day } from './labels';
import { ListFilters } from './list-filters';
import { LoadStatus } from './load-status';
import { PageControls } from './page-controls';

const clock = new Intl.DateTimeFormat('sr-Latn', { timeStyle: 'short' });

@Component({
  selector: 'noro-audit-log',
  imports: [Avatar, NgTemplateOutlet, RouterLink, ListFilters, LoadStatus, PageControls],
  templateUrl: './audit-log.html',
  styleUrls: ['./content.scss', './audit-log.scss'],
})
export class AuditLog {
  protected readonly can = injectAccess();
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly page = adminPage<Schema['AdminAuditEntry']>('audit-log', this.filters);
  protected readonly date = date;

  protected readonly time = (value: string) => clock.format(new Date(value));
  protected readonly plural = plural;
  protected readonly steps = steps;
  protected readonly changes = accessChanges;
  protected readonly days = computed(() => {
    const rows = this.page.rows();
    return rows && timeline(rows);
  });

  /** Različite radnje u grupi, redom kojim su počele. */
  protected summary(visit: readonly Schema['AdminAuditEntry'][]) {
    return [...new Set(visit.map(entry => this.actions.get(entry.action) ?? entry.action).reverse())].join(', ').toLocaleLowerCase('sr-Latn');
  }

  protected heading(value: string) {
    const start = (moment: Date) => new Date(moment.getFullYear(), moment.getMonth(), moment.getDate()).getTime();
    const past = Math.round((start(new Date()) - start(new Date(value))) / 86_400_000);
    return past === 0 ? 'Danas' : past === 1 ? 'Juče' : day(value);
  }

  protected readonly actions = new Map([
    ['overview', 'Pregled statistike'], ['users', 'Lista korisnika'], ['user', 'Pregled naloga'],
    ['subscriptions', 'Lista pretplata'], ['subscription', 'Pregled pretplate'],
    ['audit_log', 'Dnevnik pristupa'], ['grant', 'Dodeljena uloga superadministratora'],
    ['access_update', 'Izmena pristupa'], ['sessions_revoke', 'Odjava sa svih uređaja'],
    ['revoke', 'Ukinuta uloga superadministratora'],
  ]);
}
