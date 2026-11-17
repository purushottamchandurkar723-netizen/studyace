/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export function getHackingShieldHeaders(): Record<string, string> {
  const timestamp = Date.now().toString();
  const salt = 'padhlo_shield_2026_secure';
  let hash = 0;
  const raw = timestamp + salt;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  const signature = Math.abs(hash).toString(36) + '_' + timestamp;
  return {
    'x-hacking-shield-token': signature,
    'x-client-security': 'obfuscated'
  };
}

export async function secureFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  const shieldHeaders = getHackingShieldHeaders();
  
  Object.entries(shieldHeaders).forEach(([key, value]) => {
    headers.set(key, value);
  });

  return fetch(url, {
    ...options,
    headers
  });
}
