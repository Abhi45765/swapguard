export function ChatInput({
  value,
  disabled,
  onChange,
  onSubmit,
}: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <label className="sr-only" htmlFor="swap-question">
        The swap on your mind
      </label>
      <input
        id="swap-question"
        value={value}
        maxLength={300}
        disabled={disabled}
        autoComplete="off"
        placeholder="Can I safely swap 500 USDC into JUP?"
        className="min-h-14 w-full rounded-2xl border border-white/10 bg-[#0c1224] px-4 text-base text-white placeholder:text-[#7f8aab] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8eb6ff] disabled:opacity-60"
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="submit"
        disabled={disabled}
        className="min-h-14 shrink-0 rounded-2xl bg-[#3d7eff] px-6 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(61,126,255,0.35)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
      >
        Check it
      </button>
    </form>
  );
}
