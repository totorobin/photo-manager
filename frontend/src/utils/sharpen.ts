/**
 * Unsharp mask on RGBA pixels, in place: each colour channel gets its difference
 * with a 3x3 blur added back, which restores the edges lost by a downscale.
 * The alpha channel is left untouched.
 */
export function sharpen(data: Uint8ClampedArray, width: number, height: number, amount: number): void {
  const src = new Uint8ClampedArray(data);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = Math.min(height - 1, Math.max(0, y + dy));
          for (let dx = -1; dx <= 1; dx++) {
            const nx = Math.min(width - 1, Math.max(0, x + dx));
            sum += src[(ny * width + nx) * 4 + c];
          }
        }
        const i = (y * width + x) * 4 + c;
        const blur = sum / 9;
        data[i] = src[i] + amount * (src[i] - blur);
      }
    }
  }
}
