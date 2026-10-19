import { router } from 'expo-router';

/** Opens the full-text reader, optionally at a paragraph, with find pre-filled or a brief outline. */
export function openReader(bookId: string, para?: number, extra: { q?: string; flash?: boolean } = {}) {
  router.push({
    pathname: '/reader/[bookId]',
    params: {
      bookId,
      ...(para !== undefined && { para: String(para) }),
      ...(extra.q && { q: extra.q }),
      ...(extra.flash && { flash: '1' }),
    },
  });
}
