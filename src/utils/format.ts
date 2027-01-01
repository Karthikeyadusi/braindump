const UNITS = ["B", "KB", "MB", "GB"] as const;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;

  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  let rounded = Math.round(value * 10) / 10;
  if (rounded >= 1024 && unitIndex < UNITS.length - 1) {
    rounded = Math.round((rounded / 1024) * 10) / 10;
    unitIndex += 1;
  }

  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1);
  return `${formatted} ${UNITS[unitIndex]}`;
}
