// Lo que Noticias guarda en el teléfono:
//   · las notas guardadas (el marcador): la nota completa, para poder leerla
//     aunque ya no venga entre las últimas que manda el sitio;
//   · la última lista que llegó, para abrir la pestaña sin conexión;
//   · la reacción a cada nota (misma clave que usaba la pantalla anterior).
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NewsArticle } from '../../data/types';

const SAVED_KEY = 'v2.news.saved';
const LAST_KEY = 'v2.news.last';
const reactionKey = (id: string) => `news_reaction_${id}`;

// ── Guardadas ────────────────────────────────────────────────────────────────

let saved: NewsArticle[] = [];
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(SAVED_KEY)
    .then(raw => {
      const list = raw ? (JSON.parse(raw) as NewsArticle[]) : [];
      if (Array.isArray(list) && list.length) {
        // Lo que se guardó mientras se leía el disco va primero.
        const ids = new Set(saved.map(a => a.id));
        saved = [...saved, ...list.filter(a => a && a.id && !ids.has(a.id))];
        emit();
      }
    })
    .catch(() => {});
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** Las notas guardadas (en el orden en que se guardaron, la última primero). */
export function useSavedNews(): NewsArticle[] {
  return useSyncExternalStore(subscribe, () => saved, () => saved);
}

/** Guarda o quita una nota. Devuelve si quedó guardada. */
export function toggleSaved(article: NewsArticle): boolean {
  load();
  const on = !saved.some(a => a.id === article.id);
  saved = on ? [article, ...saved] : saved.filter(a => a.id !== article.id);
  emit();
  AsyncStorage.setItem(SAVED_KEY, JSON.stringify(saved)).catch(() => {});
  return on;
}

// ── La lista de notas (la pestaña la pide; la nota la usa para «Sigue leyendo») ──

let feed: NewsArticle[] = [];
let feedTried = false;
const feedListeners = new Set<() => void>();

function subscribeFeed(l: () => void) {
  feedListeners.add(l);
  // Si se abre una nota antes que la pestaña (desde la búsqueda), se usa la última lista guardada.
  if (!feedTried && !feed.length) {
    feedTried = true;
    readLastList().then(list => { if (!feed.length && list.length) setFeed(list); });
  }
  return () => { feedListeners.delete(l); };
}

export function setFeed(list: NewsArticle[]): void {
  feed = list;
  feedListeners.forEach(l => l());
}

export function useFeed(): NewsArticle[] {
  return useSyncExternalStore(subscribeFeed, () => feed, () => feed);
}

// ── Última lista ─────────────────────────────────────────────────────────────

export async function readLastList(): Promise<NewsArticle[]> {
  try {
    const raw = await AsyncStorage.getItem(LAST_KEY);
    const list = raw ? (JSON.parse(raw) as NewsArticle[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function writeLastList(list: NewsArticle[]): void {
  AsyncStorage.setItem(LAST_KEY, JSON.stringify(list)).catch(() => {});
}

// ── Reacciones ───────────────────────────────────────────────────────────────

export async function readReaction(id: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(reactionKey(id));
  } catch {
    return null;
  }
}

export function writeReaction(id: string, emoji: string | null): void {
  (emoji ? AsyncStorage.setItem(reactionKey(id), emoji) : AsyncStorage.removeItem(reactionKey(id))).catch(() => {});
}
