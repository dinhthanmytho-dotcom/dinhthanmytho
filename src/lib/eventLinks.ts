import type { Article, FestivalEvent, MediaItem } from '../types.ts';

function normalizeText(value?: string): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function extractYear(dateStr?: string): number | null {
  if (!dateStr) return null;
  const match = dateStr.match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : null;
}

/**
 * Resolve the festival/event linked to an article.
 * Priority: explicit eventId -> exact eventName -> smart title/year match for legacy articles.
 */
export function findRelatedEventForArticle(
  article: Article,
  festivals: FestivalEvent[]
): FestivalEvent | null {
  if (festivals.length === 0) return null;

  if (article.eventId) {
    const byId = festivals.find((f) => f.id === article.eventId);
    if (byId) return byId;
  }

  const artEventNorm = normalizeText(article.eventName);
  if (artEventNorm) {
    const byName = festivals.find((f) => normalizeText(f.title) === artEventNorm);
    if (byName) return byName;
  }

  const haystack = normalizeText(
    [article.title, article.summary, article.keywords].filter(Boolean).join(' ')
  );
  const pubYear = extractYear(article.publishedDate);

  const scored = festivals
    .map((f) => {
      const fTitle = normalizeText(f.title);
      if (!fTitle || fTitle.length < 4) return { f, score: 0 };
      let score = 0;
      if (haystack.includes(fTitle)) score += 10;
      if (article.articleType === 'le_hoi' && pubYear && f.year === pubYear) score += 4;
      if (score >= 10 && pubYear && f.year === pubYear) score += 2;
      return { f, score };
    })
    .filter((entry) => entry.score >= 10)
    .sort((a, b) => b.score - a.score || b.f.year - a.f.year);

  return scored[0]?.f || null;
}

/**
 * Resolve all public media items (images/videos/docs) belonging to a festival event.
 */
export function findRelatedMediaForEvent(
  event: FestivalEvent,
  mediaItems: MediaItem[]
): MediaItem[] {
  const evTitleNorm = normalizeText(event.title);
  return mediaItems.filter((m) => {
    if (event.id && m.eventId && m.eventId === event.id) return true;
    if (evTitleNorm && normalizeText(m.eventName) === evTitleNorm) return true;
    if (m.category === 'le_hoi' && event.year && m.capturedYear === event.year) return true;
    return false;
  });
}

/**
 * Resolve media items connected to an article through its linked festival/event or festival year.
 */
export function findRelatedMediaForArticle(
  article: Article,
  relatedEvent: FestivalEvent | null,
  mediaItems: MediaItem[]
): MediaItem[] {
  if (relatedEvent) {
    return findRelatedMediaForEvent(relatedEvent, mediaItems);
  }

  if (article.eventId) {
    const byId = mediaItems.filter((m) => m.eventId === article.eventId);
    if (byId.length > 0) return byId;
  }

  const artEventNorm = normalizeText(article.eventName);
  if (artEventNorm) {
    const byName = mediaItems.filter((m) => normalizeText(m.eventName) === artEventNorm);
    if (byName.length > 0) return byName;
  }

  if (article.articleType === 'le_hoi') {
    const pubYear = extractYear(article.publishedDate);
    if (pubYear) {
      return mediaItems.filter(
        (m) => m.category === 'le_hoi' && m.capturedYear === pubYear
      );
    }
  }

  return [];
}

/**
 * Resolve published articles connected to a festival event.
 * Priority: explicit eventId -> eventName -> title/year smart match.
 */
export function findRelatedArticlesForEvent(
  event: FestivalEvent,
  articles: Article[]
): Article[] {
  const evTitleNorm = normalizeText(event.title);
  const scored = articles
    .map((a) => {
      let score = 0;
      if (event.id && a.eventId === event.id) score += 100;
      else if (evTitleNorm && normalizeText(a.eventName) === evTitleNorm) score += 80;
      else {
        const haystack = normalizeText(
          [a.title, a.summary, a.keywords].filter(Boolean).join(' ')
        );
        if (evTitleNorm && evTitleNorm.length >= 4 && haystack.includes(evTitleNorm)) {
          score += 50;
        }
        const pubYear = extractYear(a.publishedDate);
        if (a.articleType === 'le_hoi' && event.year && pubYear === event.year) {
          score += 20;
        }
      }
      return { a, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((x, y) => y.score - x.score);

  return scored.map((entry) => entry.a).slice(0, 6);
}
