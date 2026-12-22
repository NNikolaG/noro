import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from '../../ui/avatar/avatar';
import { Icon } from '../../ui/icon';
import type { Schema } from './admin-api';
import { day, sources, statuses, statusTones } from './labels';

@Component({
  selector: 'noro-subscription-list',
  imports: [Avatar, Icon, NgTemplateOutlet, RouterLink],
  templateUrl: './subscription-list.html',
  styleUrls: ['./content.scss', './list.scss'],
})
export class SubscriptionList {
  readonly rows = input.required<readonly Schema['AdminSubscription'][]>();
  readonly empty = input('Nema pretplata za izabrane uslove.');
  readonly showOwner = input(true);
  protected readonly day = day;
  protected readonly sources = sources;
  protected readonly statuses = statuses;
  protected readonly tones = statusTones;
}
