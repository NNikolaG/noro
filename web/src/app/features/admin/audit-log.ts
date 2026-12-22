import { injectAccess } from '../../core/auth/admin-access';
import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Schema } from './admin-api';
import { adminPage } from './admin-data';
import { date, roles, permissionLabels } from './labels';
import { ListFilters } from './list-filters';
import { LoadStatus } from './load-status';
import { PageControls } from './page-controls';

@Component({
  selector: 'noro-audit-log',
  imports: [RouterLink, ListFilters, LoadStatus, PageControls],
  templateUrl: './audit-log.html',
  styleUrl: './content.scss',
})
export class AuditLog {
  protected readonly can = injectAccess();
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly page = adminPage<Schema['AdminAuditEntry']>('audit-log', this.filters);
  protected readonly date = date;

  protected describe(access: Schema['AdminAccess']) {
    return [
      roles[access.role], access.suspended ? 'Suspendovan' : 'Aktivan',
      ...access.permissions.map(key => permissionLabels[key] ?? key),
    ].join(' · ');
  }

  protected readonly actions = new Map([
    ['overview', 'Pregled statistike'], ['users', 'Lista korisnika'], ['user', 'Pregled naloga'],
    ['subscriptions', 'Lista pretplata'], ['subscription', 'Pregled pretplate'],
    ['audit_log', 'Dnevnik pristupa'], ['grant', 'Dodeljena uloga superadministratora'],
    ['access_update', 'Izmena pristupa'], ['sessions_revoke', 'Odjava sa svih uređaja'],
    ['revoke', 'Ukinuta uloga superadministratora'],
  ]);
}
