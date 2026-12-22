import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';

import { ParcelDiorama } from './parcel-diorama';

it('po isteku indikatora kruži kroz primere i poštuje pauzu i ručni izbor', async () => {
  const fixture = TestBed.createComponent(ParcelDiorama);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const toggle = root.querySelector('button')!;
  const finish = async () => {
    root.querySelector('.track i')!.dispatchEvent(new Event('animationend'));
    await fixture.whenStable();
  };
  if (toggle.getAttribute('aria-label')?.startsWith('Pokreni')) toggle.click();
  for (const file of ['field', 'river', 'forest']) {
    await finish();
    expect(root.querySelector('img')?.getAttribute('src')).toBe(`/dioramas/${file}.svg`);
  }
  toggle.click();
  await finish();
  expect(root.querySelector('img')?.getAttribute('src')).toBe('/dioramas/forest.svg');
  toggle.click();
  await finish();
  expect(root.querySelector('img')?.getAttribute('src')).toBe('/dioramas/field.svg');
  root.querySelectorAll('input')[2]!.click();
  await finish();
  expect(root.querySelector('img')?.getAttribute('src')).toBe('/dioramas/river.svg');
});
