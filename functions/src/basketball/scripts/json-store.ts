/**
 * basketball/scripts/json-store.ts
 *
 * BkStore that keeps the documents in memory and dumps them as JSON files
 * (one per document: <dir>/<collection>/<docId>.json). For the local test
 * script only: it never touches Firestore.
 *
 * Mimics Firestore's set(merge:true): nested maps are merged key by key,
 * arrays and scalars are replaced; `replace` writes the whole document.
 */

import * as fs from 'fs';
import * as path from 'path';
import type { BkStore, BkWrite, DocData } from '../store';

function isMap(v: unknown): v is Record<string, unknown> {
  return v != null && typeof v === 'object' && !Array.isArray(v);
}

function deepMerge(base: DocData, patch: DocData): DocData {
  const out: DocData = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    out[k] = isMap(v) && isMap(out[k]) ? deepMerge(out[k] as DocData, v) : clone(v);
  }
  return out;
}

function clone<T>(v: T): T {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}

export class JsonStore implements BkStore {
  readonly docs = new Map<string, DocData>();
  writes = 0;
  private clock: number | null = null;

  constructor(private readonly dir: string) {}

  /** Freeze "now" (ms) for deterministic runs; null = real clock. */
  setNow(ms: number | null): void {
    this.clock = ms;
  }

  now(): number {
    return this.clock ?? Date.now();
  }

  async get(p: string): Promise<DocData | null> {
    const d = this.docs.get(p);
    return d ? clone(d) : null;
  }

  async getAll(paths: string[]): Promise<Array<DocData | null>> {
    return Promise.all(paths.map(p => this.get(p)));
  }

  async query(collection: string, field: string, value: string): Promise<DocData[]> {
    const out: DocData[] = [];
    for (const [p, d] of this.docs) {
      if (p.startsWith(`${collection}/`) && p.split('/').length === 2 && d[field] === value) out.push(clone(d));
    }
    return out;
  }

  async set(writes: BkWrite[]): Promise<void> {
    for (const w of writes) {
      this.writes++;
      const cur = this.docs.get(w.path);
      this.docs.set(w.path, w.replace || !cur ? clone(w.data) : deepMerge(cur, w.data));
    }
  }

  async appendToArray(p: string, field: string, values: string[]): Promise<void> {
    this.writes++;
    const cur = this.docs.get(p) ?? {};
    const arr = Array.isArray(cur[field]) ? [...(cur[field] as string[])] : [];
    for (const v of values) if (!arr.includes(v)) arr.push(v); // arrayUnion semantics
    this.docs.set(p, { ...cur, [field]: arr });
  }

  async acquireLease(): Promise<boolean> {
    return true;
  }

  async releaseLease(): Promise<void> {
    /* single process */
  }

  /** Write every document to disk. */
  dump(): number {
    let n = 0;
    for (const [p, d] of this.docs) {
      const file = path.join(this.dir, `${p}.json`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(d, null, 1));
      n++;
    }
    return n;
  }
}
