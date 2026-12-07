export async function encodeWithinTarget(
  encode: (quality: number) => Promise<Blob>,
  quality: number,
  target: number | undefined,
  lossless: boolean,
) {
  const initial = await encode(quality);
  if (target === undefined || initial.size <= target || lossless)
    return initial;
  const floor = await encode(0.01);
  if (floor.size > target) return floor.size < initial.size ? floor : initial;
  let best = floor;
  let low = 0.01;
  let high = quality;
  for (let step = 0; step < 7; step++) {
    const candidateQuality = (low + high) / 2;
    const candidate = await encode(candidateQuality);
    if (candidate.size <= target) {
      best = candidate;
      low = candidateQuality;
    } else {
      high = candidateQuality;
    }
  }
  return best;
}
