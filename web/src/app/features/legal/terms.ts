import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Tekst je iz docs/pravno/uslovi-koriscenja.md; vidi scripts/legal.mjs. */
@Component({
  selector: 'noro-terms',
  imports: [RouterLink],
  templateUrl: './terms.html',
  styleUrl: './legal.scss',
})
export class Terms {}
