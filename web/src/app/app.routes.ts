import { Routes } from '@angular/router';
import { signedIn, signedOut, adminGuard } from './core/auth/auth-guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'parcels' },
  // Sačuvani linkovi i ranije poslata upozorenja.
  { path: 'app', pathMatch: 'full', redirectTo: 'parcels' },
  { path: 'app', redirectTo: '' },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.adminRoutes),
  },
  {
    path: 'design',
    loadComponent: () => import('./gallery/gallery').then(m => m.Gallery),
    loadChildren: () => import('./gallery/gallery.routes').then(m => m.galleryRoutes),
  },
  {
    // Javne stranice, i za posetioca i za prijavljenog korisnika.
    path: '',
    loadComponent: () => import('./features/legal/legal-frame').then(m => m.LegalFrame),
    children: [
      {
        path: 'privacy', title: 'Politika privatnosti · Noro',
        loadComponent: () => import('./features/legal/privacy').then(m => m.Privacy),
      },
      {
        path: 'terms', title: 'Uslovi korišćenja · Noro',
        loadComponent: () => import('./features/legal/terms').then(m => m.Terms),
      },
    ],
  },
  {
    // Ekrani bez prijave.
    // Putanje reset-password i verify-email su u linkovima iz emaila (API, WEB_URL).
    path: '',
    loadComponent: () => import('./features/account/account-frame').then(m => m.AccountFrame),
    children: [
      {
        path: 'login', title: 'Prijava · Noro', canActivate: [signedOut],
        loadComponent: () => import('./features/account/login').then(m => m.Login),
      },
      {
        path: 'register', title: 'Novi nalog · Noro', canActivate: [signedOut],
        loadComponent: () => import('./features/account/register').then(m => m.Register),
      },
      {
        path: 'forgot-password', title: 'Zaboravljena lozinka · Noro', canActivate: [signedOut],
        loadComponent: () => import('./features/account/forgot-password').then(m => m.ForgotPassword),
      },
      {
        path: 'reset-password', title: 'Nova lozinka · Noro',
        loadComponent: () => import('./features/account/reset-password').then(m => m.ResetPassword),
      },
      {
        path: 'verify-email', title: 'Potvrda emaila · Noro',
        loadComponent: () => import('./features/account/verify-email').then(m => m.VerifyEmail),
      },
    ],
  },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./core/shell/shell').then(m => m.Shell),
    children: [
      {
        path: 'parcels', title: 'Parcele · Noro',
        loadComponent: () => import('./features/parcels/parcels').then(m => m.Parcels),
      },
      {
        path: 'parcels/new', title: 'Nova parcela · Noro',
        loadComponent: () => import('./features/parcels/new-parcel').then(m => m.NewParcel),
      },
      {
        path: 'parcels/import', title: 'Uvoz parcela · Noro',
        loadComponent: () => import('./features/parcels/parcel-import').then(m => m.ParcelImport),
      },
      {
        path: 'alerts', title: 'Upozorenja · Noro',
        loadComponent: () => import('./features/alerts/alerts').then(m => m.Alerts),
      },
      {
        path: 'account',
        loadComponent: () => import('./features/account/settings').then(m => m.Settings),
        children: [
          {
            path: '', title: 'Nalog · Noro',
            loadComponent: () => import('./features/account/account-settings').then(m => m.AccountSettings),
          },
          {
            path: 'appearance', title: 'Izgled · Noro',
            loadComponent: () => import('./features/account/appearance').then(m => m.Appearance),
          },
          {
            path: 'plan', title: 'Paket i potrošnja · Noro',
            loadComponent: () => import('./features/account/plan-settings').then(m => m.PlanSettings),
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: 'parcels' },
];
