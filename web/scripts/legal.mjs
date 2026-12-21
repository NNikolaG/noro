/**
 * Pravi šablone javnih pravnih stranica iz docs/pravno. Pokreće se ručno posle izmene teksta
 * (`npm run legal`), a rezultat se komituje, kao i tipovi iz ugovora; build ne čita docs/.
 *
 * Podržan je samo Markdown koji ti dokumenti koriste. Uvodna napomena (`>`) i interne napomene
 * se izostavljaju, a od nepopunjenog polja ostaje samo naziv, bez predloga i primera.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const documents = { 'politika-privatnosti.md': 'privacy', 'uslovi-koriscenja.md': 'terms' };
const internal = /\s*\[(?:ADVOKAT|KNJIGOVOĐA|EU PREDSTAVNIK|POPUNITI)\b[^\]]*\]/gu;
const leaks = /ADVOKAT|KNJIGOVOĐA|POPUNITI|predlog:|docs\/|\.md\)/u;

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '{': '&#123;', '}': '&#125;', '@': '&#64;' };
const escape = text => text.replace(/[&<>"{}@]/g, char => escapes[char]);

function link(href, label) {
  const page = documents[href];
  if (page) return `<a routerLink="/${page}">${label}</a>`;
  if (!href.startsWith('https://')) throw new Error(`Nepoznat link: ${href}`);
  return `<a href="${escape(href)}" target="_blank" rel="noopener">${label}</a>`;
}

function inline(text) {
  const token = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)|\[(\p{Lu}[^\]]*)\]|(https:\/\/[^\s)]*[^\s).,;])/gu;
  let html = '';
  let end = 0;
  for (const match of text.matchAll(token)) {
    const [all, code, strong, label, href, field, url] = match;
    html += escape(text.slice(end, match.index));
    if (code) html += `<code>${escape(code)}</code>`;
    else if (strong) html += `<strong>${inline(strong)}</strong>`;
    else if (label) html += link(href, inline(label));
    else if (field) html += `<span class="field">[${escape(field.split(/[,:]/u)[0])}]</span>`;
    else html += link(url, escape(url));
    end = match.index + all.length;
  }
  return html + escape(text.slice(end));
}

const cells = row => row.replace(/^\||\|$/g, '').split('|').map(cell => inline(cell.trim()));

function table(rows, label) {
  const [head, , ...body] = rows;
  return [
    `<div class="table" role="region" tabindex="0" aria-label="${escape(label)}">`,
    '<table>',
    `<thead><tr>${cells(head).map(cell => `<th scope="col">${cell}</th>`).join('')}</tr></thead>`,
    '<tbody>',
    ...body.map(row => `<tr>${cells(row).map(cell => `<td>${cell}</td>`).join('')}</tr>`),
    '</tbody>',
    '</table>',
    '</div>',
  ].join('\n');
}

const kinds = [
  ['quote', /^>/],
  ['heading', /^#{1,3} /],
  ['table', /^\|/],
  ['ul', /^- /],
  ['ol', /^\d+\. /],
  ['p', /^(?![*+] )[^\s#>|]/],
];

function convert(source) {
  const lines = source.replace(internal, '').split('\n');
  const html = [];
  let title = '';
  for (let index = 0; index < lines.length;) {
    if (!lines[index].trim()) { index++; continue; }
    const kind = kinds.find(([, pattern]) => pattern.test(lines[index]))?.[0];
    if (!kind) throw new Error(`Nepodržan red: ${lines[index]}`);
    const block = [];
    do block.push(lines[index++]);
    while (kind !== 'heading' && lines[index]?.trim() && kinds.find(([, pattern]) => pattern.test(lines[index]))?.[0] === kind);

    if (kind === 'heading') {
      const [, marks, text] = /^(#+) (.+)$/u.exec(block[0]);
      title = text;
      // Na numerisane tačke upućuje aplikacija (npr. /terms#tacka-9).
      const number = /^(\d+)\. /.exec(text)?.[1];
      html.push(`<h${marks.length}${number ? ` id="tacka-${number}"` : ''}>${inline(text)}</h${marks.length}>`);
    } else if (kind === 'table') {
      html.push(table(block, title));
    } else if (kind === 'ul' || kind === 'ol') {
      html.push(`<${kind}>`, ...block.map(item => `<li>${inline(item.replace(/^(?:-|\d+\.) /, ''))}</li>`), `</${kind}>`);
    } else if (kind === 'p') {
      html.push(`<p>${block.map(inline).join('<br>\n')}</p>`);
    }
  }
  return html.join('\n') + '\n';
}

for (const [name, page] of Object.entries(documents)) {
  const html = convert(readFileSync(new URL(`../../docs/pravno/${name}`, import.meta.url), 'utf8'));
  const leak = leaks.exec(html);
  if (leak) throw new Error(`${name}: interna napomena bi postala javna („${leak[0]}”).`);
  writeFileSync(
    new URL(`../src/app/features/legal/${page}.html`, import.meta.url),
    `<!-- Napravljeno iz docs/pravno/${name} komandom npm run legal; ne menja se ručno. -->\n${html}`,
  );
}
