const rules = new Intl.PluralRules('sr-Latn');

/** Oblik imenice uz broj: „1 parcela”, „3 parcele”, „5 parcela”, „21 parcela”. */
export function plural(count: number, one: string, few: string, other: string): string {
  const form = rules.select(count);
  return form === 'one' ? one : form === 'few' ? few : other;
}

/** „1 dan”, „3 dana”, „21 dan”. */
export function formatDays(count: number): string {
  return `${count} ${plural(count, 'dan', 'dana', 'dana')}`;
}
