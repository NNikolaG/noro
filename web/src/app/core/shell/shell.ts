import { adminHome } from '../auth/admin-access';
import { Menu, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DOCUMENT, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ActionMenu } from '../../ui/action-menu/action-menu';
import { Avatar } from '../../ui/avatar/avatar';
import { HectaresPipe } from '../../ui/hectares';
import { Icon } from '../../ui/icon';
import { type Command, CommandPalette } from '../../ui/command-palette/command-palette';
import { isModifierShortcut, modifierLabel } from '../../ui/shortcut';
import { SatelliteSource } from '../../ui/satellite-source';
import { Tooltip } from '../../ui/tooltip/tooltip';
import { DayPipe } from '../../ui/day';
import { Auth } from '../auth/auth';
import { EmailReminder } from '../auth/email-reminder';
import { PlanStore } from '../billing/plan-store';
import { ParcelsStore } from '../parcels/parcels-store';
import { Theme } from '../theme';
import { Workspace } from './workspace';
import { PageToolbar } from './page-toolbar';

@Component({
  selector: 'noro-shell',
  providers: [Workspace, ParcelsStore, PlanStore],
  imports: [
    ActionMenu, Avatar, EmailReminder, HectaresPipe, Icon, NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet,
    Menu, MenuItem, MenuTrigger, CommandPalette, Tooltip, DayPipe, SatelliteSource,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  host: {
    '[class.collapsed]': 'collapsed()',
    '(document:keydown)': 'shortcut($event)',
  },
})
export class Shell {
  protected readonly adminHome = adminHome;
  private readonly router = inject(Router);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly drawer = viewChild.required<ElementRef<HTMLDialogElement>>('drawer');
  protected readonly auth = inject(Auth);
  protected readonly plan = inject(PlanStore);
  protected readonly theme = inject(Theme);
  protected readonly workspace = inject(Workspace);
  protected readonly toolbar = inject(PageToolbar);
  protected readonly modifier = modifierLabel();
  protected readonly collapsed = signal(true);
  private readonly store = inject(ParcelsStore);
  protected readonly hasParcels = computed(() => this.store.all().length > 0);
  protected readonly alertDays = computed(() => this.store.alerts.items().map(alert => alert.date));
  protected readonly recent = computed(() => this.workspace.recent().flatMap(({ id, day }) => {
    const parcel = this.store.find(id);
    if (!parcel) return [];
    // Bez upozorenja kartica samo opisuje parcelu: ne tvrdimo da promene nema, jer spisak ne zna dokle je pregledana.
    const open = this.store.alerts.items().filter(alert => alert.parcel.id === id && alert.feedback === null);
    const alert = open.find(item => item.status === 'confirmed') ?? open.find(item => item.status === 'candidate');
    const state = alert ? (alert.status === 'confirmed' ? 'alert' : 'candidate') : parcel.pausedBy ? 'paused' : 'none';
    return [{ id, day, parcel, state, since: alert?.date }];
  }));
  protected readonly usage = computed(() => {
    const plan = this.plan.current();
    if (!plan) return '';
    return `${plan.name} · praćene parcele: ${plan.parcels}${plan.parcelLimit === null ? '' : ` od ${plan.parcelLimit}`}`;
  });
  /** Rok stoji u navigaciji samo kad paket stvarno ističe; obnavljanje se vidi na ekranu Paket. */
  protected readonly ending = computed(() => {
    const plan = this.plan.current();
    const expiry = this.plan.expiry();
    return plan && expiry && !plan.renews ? { name: plan.name, date: expiry.date } : null;
  });
  protected readonly additions = [
    { value: '/parcels/new', label: 'Nacrtaj na mapi' },
    { value: '/parcels/import', label: 'Uvezi iz datoteke' },
  ];
  /** Broj stoji samo tamo gde nešto čeka korisnika (upozorenja), kao inbox; ukupan broj parcela je šum. */
  protected readonly links = computed(() => [
    { value: '/parcels', label: 'Parcele', count: null, icon: 'parcels' as const },
    { value: '/alerts', label: 'Upozorenja', count: this.store.unanswered(), icon: 'alerts' as const },
  ]);
  protected readonly commands = computed<readonly Command[]>(() => [
    ...this.links().map(({ value, label, icon }) => ({ value, label, icon, group: 'Navigacija' })),
    { value: '/design', label: 'Dizajn sistem', icon: 'catalog', group: 'Navigacija' },
    ...this.store.all().map(parcel => ({
      value: '/parcels?id=' + parcel.id, label: parcel.name,
      detail: [parcel.type, parcel.place].filter(Boolean).join(' · '), icon: this.links()[0].icon, group: 'Parcele',
    })),
    { value: '/parcels/new', label: 'Nacrtaj novu parcelu', group: 'Radni prostor' },
    { value: '/parcels/import', label: 'Uvezi parcele iz datoteke (KML, KMZ, GeoJSON, shapefile)', group: 'Radni prostor' },
    { value: 'refresh', label: 'Osveži parcele i upozorenja', group: 'Radni prostor' },
    ...this.theme.options
      .filter(option => option.value !== this.theme.value())
      .map(option => ({ value: option.value, label: 'Tema: ' + option.label, icon: 'theme' as const, group: 'Podešavanja' })),
    { value: '/account', label: 'Nalog: ime, lozinka i uređaji', icon: 'account', group: 'Nalog' },
    { value: '/account/appearance', label: 'Izgled i tema', icon: 'theme', group: 'Podešavanja' },
    { value: '/account/plan', label: 'Paket i potrošnja', group: 'Podešavanja' },
    { value: 'logout', label: 'Odjavi se', icon: 'logout', group: 'Nalog' },
  ]);

  protected choose(value: string | undefined) {
    if (!value) return;
    if (value === 'refresh') {
      this.store.reload();
    } else if (value === 'logout') {
      void this.auth.logout().catch(() => undefined);
    } else if (value.startsWith('/')) {
      this.drawer().nativeElement.close();
      void this.router.navigateByUrl(this.workspace.destination(value));
    } else {
      this.theme.change(value);
    }
  }

  protected shortcut(event: KeyboardEvent) {
    if (!isModifierShortcut(event, '\\')) return;
    const drawer = this.drawer().nativeElement;
    if (!drawer.open && drawer.ownerDocument.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (this.window?.matchMedia('(max-width: 52rem)').matches) {
      if (drawer.open) drawer.close();
      else drawer.showModal();
    } else {
      this.collapsed.update(collapsed => !collapsed);
    }
  }

  protected focusContent() {
    this.main().nativeElement.focus({ preventScroll: true });
  }
}
