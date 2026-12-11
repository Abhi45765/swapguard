export function DataBanner({ text }: { text: string }) {
  return (
    <p className="rounded-2xl bg-white/8 px-4 py-3 text-sm text-[#d5def6]" role="status">
      {text}
    </p>
  );
}
