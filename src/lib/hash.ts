export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Canonical form used for the eligible-pool hash: IDs sorted (code-unit order), newline-joined. */
export function canonicalIdList(ids: string[]): string {
  return [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).join('\n');
}
