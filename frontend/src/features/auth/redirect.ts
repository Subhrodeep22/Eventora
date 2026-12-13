export function getSafeRedirectDestination(state: unknown): string {
  if (!state || typeof state !== 'object') {
    return '/';
  }

  const candidate = (state as { from?: unknown }).from;
  if (
    typeof candidate !== 'string' ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('\\')
  ) {
    return '/';
  }

  return candidate;
}
