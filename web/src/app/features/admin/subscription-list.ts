import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Schema } from './admin-api';
import { day, sources, statuses } from './labels';

@Component({
  selector: 'noro-subscription-list',
  imports: [RouterLink],
  templateUrl: './subscription-list.html',
  styleUrl: './content.scss',
})
export class SubscriptionList {
  readonly rows = input.required<readonly Schema['AdminSubscription'][]>();
  readonly empty = input('Nema pretplata za izabrane uslove.');
  readonly showOwner = input(true);
  protected readonly day = day;
  protected readonly sources = sources;
  protected readonly statuses = statuses;
}
