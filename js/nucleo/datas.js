const dois = (n) => String(n).padStart(2, '0');

/** 2026-12-30_00-04, na hora do computador. */
export function carimbo(d = new Date()) {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}_${dois(d.getHours())}-${dois(d.getMinutes())}`;
}

export function dataHora(iso) {
  return new Date(iso).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
}
