import { TestBed } from '@angular/core/testing';
import type { InitializePaddleOptions, Paddle, PaddleEventData, PricePreviewParams } from '@paddle/paddle-js';
import { firstValueFrom } from 'rxjs';

import type { User } from '../auth/auth-api';
import { LOAD_PADDLE, PADDLE_CONFIG, WebCheckout } from './web-checkout';

const user: User = {
  id: '0193b3a0-7c5e-7a10-9f2a-6c1d2e3f4a5b', name: 'Petar Petrović', email: 'petar@example.com',
  role: 'user', permissions: [], suspended: false, email_verified: true, created_at: '2026-12-12T09:30:00Z',
};

const config = {
  environment: 'sandbox' as const,
  token: 'test_token',
  plans: [{ code: 'cuvar', year: 'pri_year', month: 'pri_month' }],
};

/** Paddle.js bez mreže: cene po stavci i zabeleženo otvaranje prozora za plaćanje. */
function fakePaddle() {
  const opened: unknown[] = [];
  const paddle = {
    PricePreview: (params: PricePreviewParams) => Promise.resolve({
      data: {
        details: {
          // Paddle vraća samo cene koje postoje; mesečna ovde fali.
          lineItems: params.items.filter(item => item.priceId === 'pri_year').map(item => ({
            price: { id: item.priceId },
            formattedTotals: { total: '€39.00' },
          })),
        },
      },
    }),
    Checkout: { open: (options: unknown) => opened.push(options) },
  } as unknown as Paddle;
  return { paddle, opened };
}

describe('WebCheckout', () => {
  let options: InitializePaddleOptions | undefined;
  let load: ReturnType<typeof vi.fn<(value: InitializePaddleOptions) => Promise<Paddle | undefined>>>;

  function setup(paddle: Paddle) {
    load = vi.fn((value: InitializePaddleOptions) => {
      options = value;
      return Promise.resolve(paddle);
    });
    TestBed.configureTestingModule({
      providers: [{ provide: PADDLE_CONFIG, useValue: config }, { provide: LOAD_PADDLE, useValue: load }],
    });
    return TestBed.inject(WebCheckout);
  }

  it('prices offers through Paddle and ties the checkout to the signed-in account', async () => {
    const { paddle, opened } = fakePaddle();
    const checkout = setup(paddle);

    expect(await firstValueFrom(checkout.offers())).toEqual([
      { code: 'cuvar', billing: 'year', priceId: 'pri_year', total: '€39.00' },
    ]);
    await checkout.open('pri_year', user);

    expect(load).toHaveBeenCalledTimes(1);
    expect(options).toMatchObject({ environment: 'sandbox', token: 'test_token' });
    // Bez user_id webhook ne zna kome pretplata pripada i korisnik ne dobija paket.
    expect(opened).toEqual([{
      items: [{ priceId: 'pri_year', quantity: 1 }],
      customer: { email: user.email },
      customData: { user_id: user.id },
    }]);

    const completed = vi.fn();
    checkout.completed.subscribe(completed);
    options?.eventCallback?.({ name: 'checkout.closed' } as unknown as PaddleEventData);
    options?.eventCallback?.({ name: 'checkout.completed' } as unknown as PaddleEventData);
    expect(completed).toHaveBeenCalledTimes(1);
  });

  it('loads Paddle.js again after a failed load', async () => {
    const { paddle } = fakePaddle();
    const checkout = setup(paddle);
    load.mockResolvedValueOnce(undefined);

    await expect(checkout.open('pri_year', user)).rejects.toThrow();
    await checkout.open('pri_year', user);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
