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
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <label className="sr-only" htmlFor="swap-question">
        Swap question
      </label>
      <input
        id="swap-question"
        value={value}
        maxLength={300}
        disabled={disabled}
        autoComplete="off"
        placeholder="Can I safely swap 500 USDC into JUP?"
        className="min-h-11 w-full rounded-lg border border-zinc-400 bg-white px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:opacity-60 dark:border-zinc-600 dark:bg-zinc-950"
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="submit"
        disabled={disabled}
        className="min-h-11 shrink-0 rounded-lg bg-zinc-900 px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
      >
        Send
      </button>
    </form>
  );
}
