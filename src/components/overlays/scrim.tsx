/**
 * `.scrim` from `styles.css`: the dimmed backdrop behind an overlay. The prototype sets its z-index per
 * overlay (sheet 75, drawer 85, palette 89, dialog 94), just under the overlay it belongs to.
 */
export function Scrim({ zIndex, onClick }: { zIndex: number; onClick: () => void }) {
  return <div className="scrim" style={{ zIndex }} onClick={onClick} />;
}
