/** m:ss with digits that don't shift. The font's fixed-width colon is too wide, so it opts out. */
export function Clock({ seconds }: { seconds: number }) {
  return (
    <span className="tabular-nums">
      {Math.floor(seconds / 60)}
      <span className="[font-variant-numeric:normal]">:</span>
      {String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
