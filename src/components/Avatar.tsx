export default function Avatar({
  initials,
  color,
  size = "",
}: {
  initials: string;
  color: string;
  size?: string;
}) {
  return (
    <span className={`avatar ${size}`} style={{ background: color }}>
      {initials}
    </span>
  );
}
