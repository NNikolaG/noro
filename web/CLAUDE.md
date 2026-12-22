# web/: Noro veb aplikacija

Angular 22, bez SSR-a, SCSS, Vitest. Standard: [Angular style guide](https://angular.dev/style-guide). Opšta pravila repoa su u `../CLAUDE.md`, domeni u `../docs/arhitektura.md`. Design language (tokeni, kontrole, ponašanje) je u `DESIGN.md` i ima prednost u svim vizuelnim pitanjima.

## Komande

```
npm ci            # zavisnosti (Node iz .nvmrc)
npm start         # http://localhost:4200, /api ide na API u Dockeru (proxy.conf.json)
npm test          # Vitest
npm run lint      # ESLint: Angular pravila, pristupačnost šablona i granice slojeva
npm run build     # produkcijski build u dist/
npm run api:types # tipovi iz ../contracts/openapi.yaml, posle izmene ugovora
npm run legal     # stranice /privacy i /terms iz ../docs/pravno, posle izmene teksta
```

## Struktura

```
src/
├── app/
│   ├── core/          # jedna instanca za celu aplikaciju: prijava, paket, parcele, greške, okvir (shell)
│   │   └── api/       # generisani tipovi iz ../contracts/openapi.yaml; ne menjaju se ručno
│   ├── features/      # po jedan folder za funkcionalnost, lenje učitane rute
│   │   └── <domen>/   # parcels, alerts, account (nalog i paket), admin, legal
│   ├── gallery/       # katalog dizajn sistema, na ruti /design
│   └── ui/            # komponente dizajn sistema (noro-*), bez poslovne logike i bez poziva API-ja
├── styles/
│   ├── tokens/        # _reference.scss (sirove vrednosti), _semantic.scss (uloge, svetla i tamna tema)
│   └── _controls.scss # osnovne kontrole dizajn sistema
└── styles.scss        # samo uvozi styles/
```

Pravila:

1. Folderi se prave kad zatrebaju; nema praznih foldera.
2. Folder po funkcionalnosti, ne po vrsti fajla (nema `components/`, `services/`, `models/`).
3. Imena fajlova po style guide-u za v20+: `parcel-list.ts`, `parcel-list.html`, `parcel-list.scss`, `parcel-list.spec.ts`; servis `parcels-api.ts`. Bez sufiksa `.component`.
4. `features/<domen>` uvozi iz `core/` i `ui/`; `ui/` ne uvozi ništa iz `features/` ni `core/`; feature ne uvozi drugi feature.
5. Boje, razmaci, tipografija i trajanja samo kroz semantičke tokene (`var(--noro-...)`); `--noro-ref-*` se koristi samo u `styles/tokens/_semantic.scss`.
6. Tekst za korisnika je na srpskom (latinica), `lang="sr-Latn"`.
7. Mapa: MapLibre GL JS, omotan u `ui/parcel-map`. Parcele se crtaju kao GeoJSON iz API-ja, a podloga je OpenStreetMap; satelitska se uključuje kroz `environment.imagery` (`../docs/satelitska-podloga.md`).

## Angular pravila (generisao Angular CLI)

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

## Components

- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection
