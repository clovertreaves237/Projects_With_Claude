// Exports without dependencies (approved 2026-12-17): text files are built here and downloaded;
// PDF goes through the browser's print dialog ("Save as PDF"), with only the chosen element printed
// and the document title set to the file name (browsers use it as the default PDF name).

export function downloadFile(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// CSV that Excel opens correctly: UTF-8 BOM, CRLF line ends, every cell quoted.
export function toCsv(rows) {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return `﻿${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}

// A review (written or a draft) as PDF, CSV or Excel. Excel is a real .xlsx workbook written without a library
// (lib/xlsx.js, P-07, 2026-12-18). review = { period, date, wins, gaps_found, level_changes, next_actions, metrics, body }
export function exportReview(r, type, fileName) {
  const name = safeName(fileName, `${r.period}-review-${r.date}`);
  const listOf = (x) => (Array.isArray(x) ? x : x ? [x] : []).map((v) => (typeof v === 'string' ? v : JSON.stringify(v)));
  const sections = [['Wins', r.wins], ['Gaps found', r.gaps_found], ['Level changes', r.level_changes], ['Next actions', r.next_actions]];
  const metrics = Object.entries(r.metrics ?? {}).map(([k, v]) => [k.replace(/_/g, ' '), String(v)]);
  if (type === 'pdf') {
    return printReport({ eyebrow: `${r.period} review · ${r.date}`, title: `${r.period[0].toUpperCase()}${r.period.slice(1)} review, ${r.date}`, sections: [
      ...(metrics.length ? [{ heading: 'Facts', rows: metrics }] : []),
      ...sections.map(([h, x]) => (listOf(x).length ? { heading: h, items: listOf(x) } : { heading: h, text: 'None recorded' })),
      ...(r.body?.trim() ? [{ heading: 'Notes', text: r.body }] : []),
    ] }, name);
  }
  const rows = [['Section', 'Item'], ['Period', r.period], ['Date', r.date], ...metrics.map(([k, v]) => [`Fact: ${k}`, v]),
    ...sections.flatMap(([h, x]) => listOf(x).map((v) => [h, v])), ...(r.body?.trim() ? [['Notes', r.body]] : [])];
  if (type === 'xlsx') return import('./xlsx.js').then(({ downloadXlsx }) => downloadXlsx(name, rows, `${r.period} review`));
  return downloadFile(`${name}.csv`, toCsv(rows), 'text/csv');
}

// A file name that is safe on every OS, from free text.
export const safeName = (s, fallback = 'export') => String(s ?? '').normalize('NFKD').replace(/[^\w\s.-]/g, '').trim().replace(/\s+/g, '-').slice(0, 80) || fallback;

// Print a plain, paper-friendly report (black on white, no dark bands) and nothing else.
// report = { eyebrow, title, sections: [{ heading, text } | { heading, items: [...] } | { heading, rows: [[k, v], ...] }] }
// Built with textContent only, so record text can never inject markup. Removed after printing.
export function printReport(report, fileName) {
  document.querySelectorAll('.print-report').forEach((x) => x.remove()); // a report left over if afterprint never fired
  const el = document.createElement('article');
  el.className = 'print-report';
  const add = (parent, tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = String(text ?? ''); if (cls) n.className = cls; parent.appendChild(n); return n; };
  if (report.eyebrow) add(el, 'p', report.eyebrow, 'pr-eyebrow');
  add(el, 'h1', report.title);
  for (const s of report.sections ?? []) {
    add(el, 'h2', s.heading);
    if (s.items) { const ul = add(el, 'ul'); for (const i of s.items) add(ul, 'li', i); }
    else if (s.rows) { const t = add(el, 'table'); for (const [k, v] of s.rows) { const tr = add(t, 'tr'); add(tr, 'th', k); add(tr, 'td', v); } }
    else add(el, 'p', s.text || 'Not recorded yet');
  }
  add(el, 'p', `Exported from Clovert Dev Radar · ${new Date().toLocaleString()}`, 'pr-foot');
  document.body.appendChild(el);
  const title = document.title;
  document.documentElement.classList.add('printing');
  if (fileName) document.title = fileName;
  const done = () => {
    el.remove();
    document.documentElement.classList.remove('printing');
    document.title = title;
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}
