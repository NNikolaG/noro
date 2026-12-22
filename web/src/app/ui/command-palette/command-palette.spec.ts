import { Listbox } from '@angular/aria/listbox';
import { TestBed } from '@angular/core/testing';
import { CommandPalette } from './command-palette';

describe('CommandPalette', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    // jsdom ne izračunava položaje elemenata i nema scrollIntoView.
    vi.spyOn(Listbox.prototype, 'scrollActiveItemIntoView').mockImplementation(() => {});
    const fixture = TestBed.createComponent(CommandPalette);
    fixture.componentRef.setInput('commands', [
      { value: 'pause', label: 'Pauziraj praćenje' },
      { value: 'tokens', label: 'Prikaži tokene' },
    ]);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector('input')!;
    const dialog = root.querySelector('dialog')!;
    const search = async (query: string) => {
      input.value = query;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    return { fixture, root, dialog, search };
  }

  it('matches words across the name and detail in either order', async () => {
    const { fixture, root, search } = await setup();
    fixture.componentRef.setInput('commands', [
      { value: 'forest', label: 'Crni bor', detail: 'Šuma · Kolašin' },
      { value: 'meadow', label: 'Gornja livada', detail: 'Livada · Kolašin' },
    ]);
    await search('kolasin   CRNI suma');
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(1);
    await search('livada bor');
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(0);
  });

  it('respects an already open dialog and ignores modified shortcuts', async () => {
    const { dialog } = await setup();
    dialog.showModal = vi.fn(() => { dialog.open = true; });
    const trigger = (shiftKey = false) => {
      const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, shiftKey, cancelable: true });
      document.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(trigger(true)).toBe(false);
    const other = document.createElement('dialog');
    other.open = true;
    dialog.after(other);
    expect(trigger()).toBe(false);
    other.remove();
    expect(trigger()).toBe(true);
    expect(dialog.open).toBe(true);
    dialog.close = vi.fn();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, repeat: true }));
    expect(dialog.close).not.toHaveBeenCalled();
    expect(trigger()).toBe(true);
    expect(dialog.close).toHaveBeenCalledOnce();
  });
});
