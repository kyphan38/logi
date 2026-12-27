'use client';

/** A short row of choices, 44px high. The picked one has the ink outline. */
export default function Choices<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((i) => (
        <button
          key={i.value}
          type="button"
          aria-pressed={value === i.value}
          onClick={() => onChange(i.value)}
          className={`min-h-11 rounded-md border px-3.5 text-[15px] tabular-nums transition active:scale-[0.97] ${
            value === i.value ? 'border-ink text-ink' : 'border-line-strong text-ink-soft'
          }`}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}
