"use client";

/**
 * Cache global en memoria para avatars descargados.
 * Mantiene los Object URLs disponibles durante la sesión para evitar parpadeos,
 * peticiones duplicadas y problemas al cambiar de pestañas o páginas.
 */

const urlCache = new Map<string, string>();
const pendingRequests = new Map<string, Promise<string | null>>();

function cacheKey(url: string, token: string) {
  return JSON.stringify([token, url]);
}

export function getCachedAvatarUrl(url: string, token: string): string | null {
  return urlCache.get(cacheKey(url, token)) ?? null;
}

export async function fetchAndCacheAvatar(
  url: string,
  token: string,
): Promise<string | null> {
  if (!token || !url.startsWith("/api/avatar?")) return null;
  const key = cacheKey(url, token);
  const cached = urlCache.get(key);
  if (cached) {
    return cached;
  }

  const inflight = pendingRequests.get(key);
  if (inflight) {
    return inflight;
  }

  const request = (async () => {
    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        // Closing one view must not cancel a download shared by other views.
        signal: AbortSignal.timeout(10_000),
        cache: "no-store",
        redirect: "error",
      });
      if (!response.ok) {
        return null;
      }
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) {
        return null;
      }
      const objectUrl = URL.createObjectURL(blob);
      urlCache.set(key, objectUrl);
      return objectUrl;
    } catch {
      return null;
    } finally {
      pendingRequests.delete(key);
    }
  })();

  pendingRequests.set(key, request);
  return request;
}
