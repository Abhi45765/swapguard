import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import presets from "@/data/presets.json";
import { loadFixture } from "@/lib/fixtures";

describe("fixtures", () => {
  it("loads a fixture with meta.dataMode for every preset mint", () => {
    expect(presets.length).toBeGreaterThanOrEqual(3);
    for (const preset of presets) {
      const fixture = loadFixture(preset.mint);
      expect(fixture, preset.mint).not.toBeNull();
      const synthetic = "synthetic" in preset && preset.synthetic === true;
      expect(fixture?.meta.dataMode).toBe(synthetic ? "synthetic" : "recorded");
      const raw = JSON.parse(
        readFileSync(
          path.join(process.cwd(), "fixtures", `${preset.mint}.json`),
          "utf8",
        ),
      ) as { meta: { dataMode: string } };
      expect(raw.meta.dataMode).toBeTruthy();
    }
  });

  it("returns null when the mint has no fixture", () => {
    expect(loadFixture("NotARealMint111111111111111111111111111")).toBeNull();
  });

  it("loads the USDC and SOL input fixtures", () => {
    expect(
      loadFixture("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")?.meta
        .dataMode,
    ).toBe("recorded");
    expect(
      loadFixture("So11111111111111111111111111111111111111112")?.meta.dataMode,
    ).toBe("recorded");
  });
});
