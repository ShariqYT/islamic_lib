/** Square crop in source pixels; horizontal and vertical positions are percentages. */
export function squareCrop(width: number, height: number, zoom: number, horizontal: number, vertical: number) {
  if (![width, height, zoom, horizontal, vertical].every(Number.isFinite) || width <= 0 || height <= 0 || zoom < 1) throw new Error("Invalid image dimensions.");
  const side = Math.min(width, height) / zoom;
  const clamp = (value: number) => Math.min(100, Math.max(0, value)) / 100;
  return { x: (width - side) * clamp(horizontal), y: (height - side) * clamp(vertical), side };
}
