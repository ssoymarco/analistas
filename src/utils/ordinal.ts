// «6.º», «6th», «6e»…: el lugar en la tabla, escrito como se acostumbra en cada idioma.
export function ordinal(n: number, language: string): string {
  const lang = (language || 'es').slice(0, 2);
  if (lang === 'en') {
    const v = n % 100;
    const suffix = v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
    return `${n}${suffix}`;
  }
  if (lang === 'fr') return n === 1 ? '1er' : `${n}e`;
  if (lang === 'de' || lang === 'tr') return `${n}.`;
  return `${n}.º`; // es, pt, it
}
