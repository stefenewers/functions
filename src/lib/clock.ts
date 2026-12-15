// Simulated shift clock: minute 0 is 09:00 ET.
export function clockLabel(minutes: number): string {
  const total = 9 * 60 + Math.floor(minutes);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
