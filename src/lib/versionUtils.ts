export function parseVersion(v: string) {
  const parts = v.replace('v', '').split('.').map(s => parseInt(s, 10));
  return {
    major: parts[0] || 0,
    minor: parts[1] || 0,
    patch: parts[2] || 0,
  };
}

export function isVersionLessThan(v1: string, v2: string): boolean {
  const p1 = parseVersion(v1);
  const p2 = parseVersion(v2);

  if (p1.major < p2.major) return true;
  if (p1.major > p2.major) return false;

  if (p1.minor < p2.minor) return true;
  if (p1.minor > p2.minor) return false;

  return p1.patch < p2.patch;
}
