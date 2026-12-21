import type { Environment } from './environment-config';

/** Razvoj: Paddle sandbox. Probna kartica 4242 4242 4242 4242, bilo koji budući datum, CVC 100. */
export const environment: Environment = {
  imagery: null,
  paddle: {
    environment: 'sandbox',
    token: 'test_1313ab487151612c224db45b4f5',
    plans: [
      { name: 'Čuvar', year: 'pri_01ma328qxc372pcf0aqafg9cbp', month: 'pri_01ma3292zdnn0kxnm74v9pfe81' },
      { name: 'Imanje', year: 'pri_01ma327kr5t6b0pzc12ay65sxb', month: 'pri_01ma327zw3qb2sa8rdde3yf74p' },
    ],
  },
};
