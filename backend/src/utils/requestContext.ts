import type { Request } from 'express';

export interface RequestContext {
  ipAddress: string | null;
  userAgent: string | null;
}

const MAX_USER_AGENT_LENGTH = 255;

/**
 * Mengambil ip_address dan user_agent dari HTTP request untuk audit.
 * Tidak membaca body, header Authorization, maupun cookie, sehingga password,
 * token, dan isi cookie tidak pernah ikut tersimpan di AUDIT_LOGS.
 */
export function getRequestContext(req: Request): RequestContext {
  const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
  const rawUserAgent = req.get('user-agent');
  const userAgent = rawUserAgent ? rawUserAgent.slice(0, MAX_USER_AGENT_LENGTH) : null;

  return { ipAddress, userAgent };
}
