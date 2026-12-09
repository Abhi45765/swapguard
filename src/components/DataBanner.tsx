export function DataBanner({ text }: { text: string }) {
  return (
    <p
      className="rounded-lg border border-sky-700/30 bg-sky-50 px-3 py-2 text-sm font-medium text-sky-950 dark:border-sky-300/30 dark:bg-sky-950 dark:text-sky-100"
      role="status"
    >
      {text}
    </p>
  );
}
