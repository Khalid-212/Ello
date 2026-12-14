type MixSlice = {
  key: "phone" | "web" | "messages";
  label: string;
  value: number;
};

export function CallMixChart({
  phone,
  webTest,
  messages,
}: {
  phone: number;
  webTest: number;
  messages: number;
}) {
  const slices: MixSlice[] = [
    { key: "phone", label: "Incoming", value: phone },
    { key: "web", label: "Line tests", value: webTest },
    { key: "messages", label: "Messages", value: messages },
  ];
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);

  if (total === 0) {
    return <p className="dash-empty">No call mix yet. Activity shows here.</p>;
  }

  return (
    <div className="mix">
      <div className="mix-track" aria-hidden="true">
        {slices
          .filter((slice) => slice.value > 0)
          .map((slice) => (
            <span
              key={slice.key}
              className={`mix-${slice.key}`}
              style={{ width: `${(slice.value / total) * 100}%` }}
            />
          ))}
      </div>
      <ul className="mix-legend">
        {slices.map((slice) => (
          <li key={slice.key}>
            <span className={`mix-swatch mix-${slice.key}`} aria-hidden="true" />
            <span>{slice.label}</span>
            <strong>{slice.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
