import { presetChipLabel } from "@/lib/ui";

export type Preset = {
  id: string;
  symbol: string;
  query: string;
  expected: string;
};

export function PresetChips({
  presets,
  disabled,
  onPick,
}: {
  presets: Preset[];
  disabled: boolean;
  onPick: (preset: Preset) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Example questions">
      {presets.map((preset) => (
        <button
          key={preset.id}
          type="button"
          disabled={disabled}
          className="min-h-11 rounded-full border border-zinc-400 bg-white px-4 py-2 text-left text-sm font-medium hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-900 dark:hover:bg-zinc-800"
          onClick={() => onPick(preset)}
        >
          {presetChipLabel(preset)}
        </button>
      ))}
    </div>
  );
}
