/**
 * wordpressApi.ts — Mobile app
 *
 * Fetches articles from somosanalistas.com WordPress (headless CMS)
 * and normalizes them to the app's NewsArticle type.
 *
 * CORS: the WP REST API already returns Access-Control-Allow-Origin headers.
 */

import type { NewsArticle, NewsBlock } from '../data/types';

const WP_BASE = 'https://somosanalistas.com/wp-json/wp/v2';

// ── Raw WP types ─────────────────────────────────────────────────────────────

interface WPEmbedMedia {
  source_url: string;
  media_details?: { sizes?: { large?: { source_url: string }; medium_large?: { source_url: string } } };
}

interface WPEmbedTerm {
  id: number;
  name: string;
  taxonomy: string;
}

interface WPEmbedAuthor {
  name: string;
}

interface WPRawPost {
  id: number;
  date: string;
  date_gmt?: string;
  link?: string;
  slug: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  _embedded?: {
    'wp:featuredmedia'?: WPEmbedMedia[];
    'wp:term'?: WPEmbedTerm[][];
    author?: WPEmbedAuthor[];
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Strip HTML tags and decode common entities */
function stripHtml(html: string): string {
  const entities: Record<string, string> = {
    '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"',
    '&#039;': "'", '&nbsp;': ' ', '&ndash;': '–', '&mdash;': '—',
    '&laquo;': '«', '&raquo;': '»', '&#8230;': '…', '&hellip;': '…',
  };
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&[^;]+;/g, m => entities[m] ?? decodeNumericEntity(m))
    .replace(/\s+/g, ' ')
    .trim();
}

/** «&#8220;» o «&#x201C;» → «“». Lo que no es una entidad numérica se deja igual. */
function decodeNumericEntity(m: string): string {
  const n = m.match(/^&#(x[0-9a-f]+|\d+);$/i);
  if (!n) return m;
  const code = n[1][0].toLowerCase() === 'x' ? parseInt(n[1].slice(1), 16) : parseInt(n[1], 10);
  try {
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
  } catch {
    return '';
  }
}

// ── El cuerpo en bloques (Noticias v2) ───────────────────────────────────────
// Mismas reglas con las que el prototipo pasó la nota real del sitio a bloques:
// un párrafo todo en negritas es un subtítulo (el primero, la entradilla); los
// párrafos vacíos se saltan; cada imagen lleva su proporción, su pie y, si venía dentro de un enlace, a dónde lleva; un video
// incrustado se vuelve el botón «Ver el video».

const BLOCK_RE = /<(p|h[1-6]|blockquote|figure|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>|<a\b[^>]*>\s*<img\b[^>]*>\s*<\/a>|<img\b[^>]*>|<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi;
const VIDEO_HOSTS: Record<string, string> = {
  youtube: 'YouTube', 'youtu.be': 'YouTube', vimeo: 'Vimeo', spotify: 'Spotify', tiktok: 'TikTok',
  twitter: 'X', 'x.com': 'X', instagram: 'Instagram', facebook: 'Facebook',
};

function attr(tag: string, name: string): string {
  const m = tag.match(new RegExp(`\\s${name}=["']([^"']*)["']`, 'i'));
  return m ? m[1].trim() : '';
}

function imageBlock(html: string, caption = ''): NewsBlock | null {
  const tag = html.match(/<img\b[^>]*>/i)?.[0];
  if (!tag) return null;
  const src = toHttps(attr(tag, 'src'));
  if (!src) return null;
  const w = parseFloat(attr(tag, 'width')), h = parseFloat(attr(tag, 'height'));
  const ratio = w > 0 && h > 0 ? Math.round((w / h) * 1000) / 1000 : undefined;
  // Una imagen envuelta en un enlace (un banner puesto en la nota) se puede tocar. El enlace que WordPress
  // pone hacia la propia foto («enlazar al archivo») no cuenta.
  const href = toHttps(html.match(/<a\b[^>]*\shref=["']([^"']+)["'][^>]*>\s*(?:<(?!\/a)[^>]+>\s*)*<img\b/i)?.[1] ?? '').replace(/&amp;/g, '&');
  const link = /^https:\/\//i.test(href) && href !== src && !/\.(jpe?g|png|gif|webp|avif)(\?|#|$)/i.test(href) ? href : '';
  return { k: 'img', src, ...(caption ? { caption } : {}), ...(ratio ? { ratio } : {}), ...(link ? { link } : {}) };
}

/** «Ver el video» y dónde se abre; la dirección de YouTube va a la página del video, no al reproductor incrustado. */
function videoBlock(html: string): NewsBlock | null {
  const src = attr(html.match(/<iframe\b[^>]*>/i)?.[0] ?? '', 'src')
    || (html.match(/https?:\/\/[^\s"'<]+/i)?.[0] ?? '');
  const provider = html.match(/is-provider-([a-z0-9-]+)/i)?.[1] ?? '';
  const key = Object.keys(VIDEO_HOSTS).find(k => provider.includes(k.replace(/\..*$/, '')) || src.includes(k));
  if (!key && !src) return null;
  let url = toHttps(src);
  const yt = url.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/i);
  if (yt) url = `https://www.youtube.com/watch?v=${yt[1]}`;
  const host = key ? VIDEO_HOSTS[key] : (url.match(/^https?:\/\/(?:www\.)?([^/]+)/i)?.[1] ?? '');
  return host ? { k: 'vid', host, ...(url ? { url } : {}) } : null;
}

/** El HTML de WordPress en bloques, y la entradilla si la nota abre con un párrafo en negritas. */
export function htmlToBlocks(html: string): { blocks: NewsBlock[]; lead?: string } {
  const blocks: NewsBlock[] = [];
  let lead: string | undefined;
  for (const m of html.matchAll(BLOCK_RE)) {
    const whole = m[0], tag = (m[1] ?? whole.slice(1, whole.search(/[\s>]/))).toLowerCase(), inner = m[2] ?? '';
    if (tag === 'img' || tag === 'a') { const b = imageBlock(whole); if (b) blocks.push(b); continue; }
    if (tag === 'iframe') { const b = videoBlock(whole); if (b) blocks.push(b); continue; }
    if (tag === 'figure') {
      if (/<iframe\b|wp-block-embed/i.test(inner) || /wp-block-embed/i.test(whole)) {
        const b = videoBlock(whole); if (b) blocks.push(b); continue;
      }
      const b = imageBlock(inner, stripHtml(inner.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1] ?? ''));
      if (b) blocks.push(b);
      continue;
    }
    if (tag === 'ul' || tag === 'ol') {
      for (const li of inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        const text = stripHtml(li[1]);
        if (text) blocks.push({ k: 'p', text: `• ${text}` });
      }
      continue;
    }
    if (tag === 'blockquote') {
      const text = stripHtml(inner.replace(/<\/p>\s*<p[^>]*>/gi, ' '));
      if (text) blocks.push({ k: 'q', text });
      continue;
    }
    if (/^h[1-6]$/.test(tag)) {
      const text = stripHtml(inner);
      if (text) blocks.push({ k: 'h', text });
      continue;
    }
    // Párrafo: con una imagen dentro, la imagen; todo en negritas, subtítulo.
    if (/<img\b/i.test(inner)) { const b = imageBlock(inner); if (b) blocks.push(b); }
    const text = stripHtml(inner);
    if (!text) continue;
    const bold = /^\s*<(strong|b)\b[^>]*>[\s\S]*<\/\1>\s*$/i.test(inner)
      && stripHtml(inner.replace(/<(strong|b)\b[^>]*>[\s\S]*?<\/\1>/gi, '')) === '';
    if (bold && !blocks.length && lead === undefined) lead = text;
    else blocks.push({ k: bold ? 'h' : 'p', text });
  }
  return lead === undefined ? { blocks } : { blocks, lead };
}

/**
 * Convert WordPress HTML content to plain text with paragraph breaks.
 * Preserves \n\n between paragraphs so NewsDetailScreen can split them.
 */
function htmlToPlainText(html: string): string {
  return html
    // ── Preserve <img> tags as [IMG:url] markers BEFORE any stripping ────────
    // We use \ssrc= (space before "src") to avoid matching "srcset=" attributes.
    // toHttps() ensures iOS ATS never blocks the resulting URL.
    .replace(/<img\b[^>]*>/gi, (imgTag) => {
      const m = imgTag.match(/\ssrc=["']([^"']+)["']/i);
      if (!m) return '';
      const url = toHttps(m[1].trim());
      return url ? `\n\n[IMG:${url}]\n\n` : '';
    })
    // Block-level elements → paragraph break
    .replace(/<\/(p|div|h[1-6]|blockquote|li)>/gi, '\n\n')
    // Line breaks
    .replace(/<br\s*\/?>/gi, '\n')
    // Strip remaining tags
    .replace(/<[^>]+>/g, '')
    // Decode entities
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&#8230;/g, '…')
    .replace(/&hellip;/g, '…')
    .replace(/&[^;]+;/g, '')
    // Clean up excessive blank lines
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Relative time label in Spanish */
function timeLabel(isoDate: string): { label: string; minutesAgo: number } {
  const diffMin = Math.floor((Date.now() - new Date(isoDate).getTime()) / 60_000);
  let label: string;
  if (diffMin < 1)        label = 'Ahora mismo';
  else if (diffMin < 60)  label = `Hace ${diffMin}m`;
  else {
    const h = Math.floor(diffMin / 60);
    if (h < 24)           label = `Hace ${h}h`;
    else {
      const d = Math.floor(h / 24);
      if (d === 1)        label = 'Ayer';
      else if (d < 7)     label = `Hace ${d} días`;
      else                label = `Hace ${Math.floor(d / 7)} sem`;
    }
  }
  return { label, minutesAgo: diffMin };
}

/** Force HTTPS — iOS App Transport Security blocks plain HTTP image loads */
function toHttps(url: string): string {
  return url ? url.replace(/^http:\/\//i, 'https://') : '';
}

/** Pick best image URL from WP media embed */
function pickImage(media?: WPEmbedMedia): string {
  if (!media) return '';
  const sizes = media.media_details?.sizes;
  const url =
    sizes?.large?.source_url ??
    sizes?.medium_large?.source_url ??
    media.source_url ??
    '';
  return toHttps(url);
}

/** Normalize a raw WP post → NewsArticle */
function normalize(raw: WPRawPost): NewsArticle {
  const cats = (raw._embedded?.['wp:term']?.flat() ?? [])
    .filter(t => t.taxonomy === 'category')
    .map(t => t.name);

  const { label, minutesAgo } = timeLabel(raw.date);
  const image = pickImage(raw._embedded?.['wp:featuredmedia']?.[0]);
  const author = raw._embedded?.author?.[0]?.name ?? 'Analistas';
  const category = cats[0] ?? 'Fútbol';
  const plainContent = htmlToPlainText(raw.content.rendered);
  const tags = (raw._embedded?.['wp:term']?.flat() ?? [])
    .filter(t => t.taxonomy === 'post_tag')
    .map(t => stripHtml(t.name))
    .filter(Boolean);
  const { blocks, lead } = htmlToBlocks(raw.content.rendered);
  const gmt = raw.date_gmt ? `${raw.date_gmt.replace(/Z$/, '')}Z` : undefined;

  return {
    id:       String(raw.id),
    title:    stripHtml(raw.title.rendered),
    summary:  stripHtml(raw.excerpt.rendered).slice(0, 200),
    content:  plainContent,
    image,
    source:   author,
    time:     label,
    category,
    timeAgo:  minutesAgo,
    // All WP articles appear in all sections (no personalization yet)
    sections: ['para-ti', 'siguiendo', 'ultimas'],
    date:     gmt ?? raw.date,
    ...(raw.link ? { link: toHttps(raw.link) } : {}),
    ...(tags.length ? { tags } : {}),
    ...(lead ? { lead } : {}),
    blocks,
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Fetch latest N articles from WordPress.
 * Returns empty array on error so the app gracefully falls back.
 */
export async function getWPNews(count = 20): Promise<NewsArticle[]> {
  try {
    const params = new URLSearchParams({
      _embed:   '1',
      per_page: String(count),
      orderby:  'date',
      order:    'desc',
      status:   'publish',
    });
    const res = await fetch(`${WP_BASE}/posts?${params}`);
    if (!res.ok) throw new Error(`WP ${res.status}`);
    const raw: WPRawPost[] = await res.json();
    return raw.map(normalize);
  } catch (err) {
    console.warn('[wordpressApi] fetch failed:', err);
    return [];
  }
}

/**
 * News for the Noticias tab: the WordPress feed, or an empty list
 * when it can't be reached.
 */
export async function getNews(): Promise<NewsArticle[]> {
  try {
    const articles = await getWPNews(20);
    if (articles.length > 0) return articles;
  } catch (err) {
    console.warn('[getNews] WordPress unavailable:', err);
  }
  // Sin conexión con el sitio no hay noticias que mostrar (antes salían unas de muestra).
  return [];
}
