/** Nothing runs: say so big, and what the plan holds next. */
export default function IdleHead({ next }: { next: string | null }) {
  return (
    <div className="flex flex-col gap-1.5 pb-1 pt-3.5">
      <p className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">Nothing running</p>
      {next ? <p className="text-[15px] tabular-nums text-ink-soft">{next}</p> : null}
    </div>
  );
}
