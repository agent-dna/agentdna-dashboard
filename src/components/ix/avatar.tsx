/** First letter in a circle. Decorative: always show the person's name next to it. */
export function Avatar({ name }: { name: string }) {
  return (
    <span className="av" aria-hidden="true">
      {name.charAt(0)}
    </span>
  );
}
