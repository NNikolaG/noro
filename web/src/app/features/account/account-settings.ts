import { Component, viewChild } from '@angular/core';

import { DeleteAccountForm } from './delete-account-form';
import { EmailForm } from './email-form';
import { ExportData } from './export-data';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';
import { SessionList } from './session-list';

/** Nalog prijavljenog korisnika: ime i email, lozinka i uređaji na kojima je prijavljen, izvoz podataka i brisanje naloga. */
@Component({
  selector: 'noro-account-settings',
  imports: [ProfileForm, EmailForm, PasswordForm, SessionList, ExportData, DeleteAccountForm],
  template: `
    <section aria-labelledby="profile-title">
      <header><h2 id="profile-title">Profil i prijava</h2></header>
      <div class="noro-settings">
        <noro-profile-form />
        <noro-email-form />
        <noro-password-form (changed)="sessions().reload()" />
      </div>
    </section>
    <section aria-labelledby="sessions-title"><noro-session-list /></section>
    <section aria-labelledby="data-title">
      <header><h2 id="data-title">Podaci i nalog</h2></header>
      <div class="noro-settings">
        <noro-export-data />
        <noro-delete-account-form />
      </div>
    </section>
  `,
  styleUrl: './settings.scss',
  styles: '.noro-settings > * { display: block; }',
})
export class AccountSettings {
  protected readonly sessions = viewChild.required(SessionList);
}
