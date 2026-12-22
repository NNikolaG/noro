import { Component, input } from '@angular/core';
import { Avatar } from '../../ui/avatar/avatar';
import { RouterLink } from '@angular/router';
import type { Schema } from './admin-api';
import { date, sources, statuses } from './labels';

@Component({
  selector: 'noro-subscription-list',
  imports: [Avatar, RouterLink],
  templateUrl: './subscription-list.html',
  styleUrl: './content.scss',
})
export class SubscriptionList {
  readonly rows = input.required<readonly Schema['AdminSubscription'][]>();
  readonly empty = input('Nema pretplata za izabrane uslove.');
  readonly showOwner = input(true);
  protected readonly date = date;
  protected readonly sources = sources;
  protected readonly statuses = statuses;
}
