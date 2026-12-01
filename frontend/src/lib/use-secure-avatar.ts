"use client";

import { useEffect, useState } from "react";

import { avatarUrlParaCliente } from "@/lib/avatar";
import { fetchAndCacheAvatar, getCachedAvatarUrl } from "@/lib/use-avatar-cache";
import { useAuthSession } from "@/lib/use-auth-session";

export function useSecureAvatarUrl(avatarUrl: string | null | undefined): string | null {
  const { token } = useAuthSession();
  const url = avatarUrlParaCliente(avatarUrl);
  const protectedUrl = url?.startsWith("/api/avatar?") ? url : null;
  const id = protectedUrl ? new URLSearchParams(protectedUrl.split("?")[1]).get("id") : null;
  const [resolved, setResolved] = useState<{ id: string | null; token: string; objectUrl: string } | null>(() => {
    if (!protectedUrl || !token) return null;
    const cached = getCachedAvatarUrl(protectedUrl, token);
    return cached ? { id, token, objectUrl: cached } : null;
  });

  useEffect(() => {
    if (!protectedUrl || !token) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    async function load(source: string, canRetry: boolean) {
      const objectUrl = await fetchAndCacheAvatar(source, token);
      if (!active) return;
      if (objectUrl) setResolved({ id, token, objectUrl });
      else if (canRetry) retry = setTimeout(() => void load(source, false), 1000);
    }
    void load(protectedUrl, true);
    return () => { active = false; clearTimeout(retry); };
  }, [id, protectedUrl, token]);

  if (!protectedUrl) return url;
  return resolved && resolved.id === id && resolved.token === token ? resolved.objectUrl : null;
}
