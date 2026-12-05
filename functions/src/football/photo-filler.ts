/**
 * football/photo-filler.ts
 *
 * Two clean-ups of a detail doc before it is written (owner decisions, 5-dic-2026):
 *
 * - The provider's stand-in photo (a grey silhouette, always the same file) is
 *   dropped: `imageUrl` stays empty and the app draws its own silhouette. It is
 *   recognised by the file's fingerprint (md5 starting `430d67fd`, as in the
 *   prototype's fb_fotos.py). The image server costs no API calls; each photo is
 *   checked once per instance and remembered.
 * - Names that arrive with `&apos;` (O'Shea, M'Bala) are decoded.
 */
import { createHash } from 'crypto';
import type { FbMatchDetailDoc } from '../shared/football/model';

const FILLER = new Set(['430d67fd']);
const known = new Map<string, boolean>(); // url → is the filler
const MAX_CHECKS = 60;                     // per doc, so a cold instance stays quick

async function isFiller(url: string): Promise<boolean> {
  const hit = known.get(url);
  if (hit != null) return hit;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3000);
    const res = await fetch(url, { signal: ctl.signal });
    clearTimeout(timer);
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    const filler = FILLER.has(createHash('md5').update(buf).digest('hex').slice(0, 8));
    known.set(url, filler);
    return filler;
  } catch {
    return false; // unknown: keep the photo, try again next time
  }
}

const deApos = (s: string) => s.replace(/&apos;|&#0?39;/g, "'");

export async function cleanDetail<T extends Pick<FbMatchDetailDoc, 'lineups' | 'events'>>(doc: T): Promise<T> {
  const players = [doc.lineups?.home, doc.lineups?.away].flatMap(l => (l ? [...l.starters, ...l.bench] : []));
  for (const p of players) {
    p.name = deApos(p.name);
    p.shortName = deApos(p.shortName);
    if (p.replacedName) p.replacedName = deApos(p.replacedName);
    if (p.replacedByName) p.replacedByName = deApos(p.replacedByName);
  }
  for (const e of doc.events ?? []) {
    if (e.player) e.player = deApos(e.player);
    if (e.relatedPlayer) e.relatedPlayer = deApos(e.relatedPlayer);
  }
  const urls = [...new Set(players.map(p => p.imageUrl).filter((u): u is string => !!u))]
    .filter(u => !known.has(u)).slice(0, MAX_CHECKS);
  for (let i = 0; i < urls.length; i += 8) await Promise.all(urls.slice(i, i + 8).map(isFiller));
  for (const p of players) if (p.imageUrl && known.get(p.imageUrl)) delete p.imageUrl;
  return doc;
}
