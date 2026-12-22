import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Theme } from '../../core/theme';
import { Icon } from '../../ui/icon';
import { ParcelDiorama } from '../../ui/parcel-diorama';

/**
 * Okvir za ekrane bez prijave. Znak, tema i primeri ostaju na mestu dok se menja samo obrazac, a
 * naslov je na svakom ekranu na istoj visini.
 */
@Component({
  selector: 'noro-account-frame',
  imports: [Icon, ParcelDiorama, RouterOutlet],
  templateUrl: './account-frame.html',
  styleUrl: './account-frame.scss',
})
export class AccountFrame {
  protected readonly theme = inject(Theme);
  protected readonly themeIcons = { system: 'desktop', light: 'sun', dark: 'moon' } as const;
}
