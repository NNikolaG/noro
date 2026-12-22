import { TestBed } from '@angular/core/testing';
import { PanelResizer } from './panel-resizer';

describe('PanelResizer', () => {
  it('mirrors the right panel, clamps the width and resets on Enter', async () => {
    const fixture = TestBed.createComponent(PanelResizer);
    const ref = fixture.componentRef;
    ref.setInput('controls', 'details');
    ref.setInput('label', 'Detalji');
    ref.setInput('min', 16);
    ref.setInput('max', 20);
    ref.setInput('initial', 17);
    ref.setInput('width', 17);
    ref.setInput('end', true);
    fixture.componentInstance.resized.subscribe(value => ref.setInput('width', value));
    await fixture.whenStable();
    const handle = fixture.nativeElement.querySelector('[role=separator]');
    for (const [key, expected] of [['ArrowLeft', 18], ['End', 20], ['ArrowLeft', 20],
      ['ArrowRight', 19], ['Home', 16], ['Enter', 17]] as const) {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
      expect(handle.getAttribute('aria-valuenow')).toBe(String(expected));
    }
  });
});
