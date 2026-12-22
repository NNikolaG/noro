import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { AuthApi, type AccountExport } from '../../core/auth/auth-api';
import { ExportData } from './export-data';

describe('ExportData', () => {
  it('keeps focus and blocks duplicate exports until a failed request can be retried', async () => {
    const request = new Subject<HttpResponse<AccountExport>>();
    const exportData = vi.fn(() => request);
    TestBed.configureTestingModule({
      providers: [{ provide: AuthApi, useValue: { exportData } satisfies Partial<AuthApi> }],
    });
    const fixture = TestBed.createComponent(ExportData);
    const root: HTMLElement = fixture.nativeElement;
    document.body.append(root);
    await fixture.whenStable();
    const button = root.querySelector('button')!;
    button.focus();
    button.click();
    button.click();
    fixture.detectChanges();
    expect(exportData).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    request.error(new Error('offline'));
    await vi.waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
    expect(document.activeElement).toBe(button);
    root.remove();
  });

  it('saves the account export under the name the API gives', async () => {
    const body = { exported_at: '2026-12-12T22:00:00Z', parcels: [] } as unknown as AccountExport;
    const headers = new HttpHeaders({ 'Content-Disposition': 'attachment; filename="noro-izvoz-2026-12-12.json"' });
    TestBed.configureTestingModule({
      providers: [{
        provide: AuthApi,
        useValue: { exportData: () => of(new HttpResponse({ body, headers })) } satisfies Partial<AuthApi>,
      }],
    });
    let saved: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(file => { saved = file as Blob; return 'blob:izvoz'; });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this); });

    const fixture = TestBed.createComponent(ExportData);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    await vi.waitFor(() => expect(clicked).toHaveLength(1));

    expect(clicked[0].download).toBe('noro-izvoz-2026-12-12.json');
    expect(JSON.parse(await saved!.text())).toEqual(body);
  });
});
