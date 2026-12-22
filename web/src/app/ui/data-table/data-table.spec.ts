import { TestBed } from '@angular/core/testing';
import { DataTable } from './data-table';

describe('DataTable', () => {
  function setup() {
    const fixture = TestBed.createComponent(DataTable<string>);
    const rows = Object.freeze(['Šuma', 'Seča', 'Staza']);
    fixture.componentRef.setInput('label', 'Promene');
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', [
      { label: 'Naziv', text: (row: string) => row },
      { label: 'Dužina', text: (row: string) => String(row.length) },
    ]);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const values = () => Array.from(root.querySelectorAll('td:first-child'), cell => cell.textContent);
    return { fixture, root, values, rows };
  }

  it('sorts Serbian text in both directions without mutating the input', () => {
    const { fixture, root, values, rows } = setup();
    const buttons = root.querySelectorAll('button');
    expect(values()).toEqual(rows);
    buttons[0].click();
    fixture.detectChanges();
    expect(values()).toEqual(['Seča', 'Staza', 'Šuma']);
    buttons[0].click();
    fixture.detectChanges();
    expect(values()).toEqual(['Šuma', 'Staza', 'Seča']);
  });

  it('sorts before paging and resets the current page on sort and filter changes', () => {
    const { fixture, root, values } = setup();
    fixture.componentRef.setInput('pageSize', 2);
    fixture.detectChanges();
    const next = root.querySelector<HTMLButtonElement>('nav button:last-child')!;
    next.click();
    fixture.detectChanges();
    expect(values()).toEqual(['Staza']);
    next.click();
    fixture.detectChanges();
    expect(values()).toEqual(['Staza']);
    root.querySelector('th button')!.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    expect(values()).toEqual(['Seča', 'Staza']);
    next.click();
    fixture.detectChanges();
    fixture.componentRef.setInput('rows', ['Seča']);
    fixture.detectChanges();
    expect(values()).toEqual(['Seča']);
    expect(root.querySelector('nav')).toBeNull();
  });
});
