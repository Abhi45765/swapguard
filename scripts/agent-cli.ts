import { loadLocalEnv } from "./load-env";

loadLocalEnv();

async function main(): Promise<void> {
const message = process.argv.slice(2).join(" ").trim();
if (!message) {
  console.error("Usage: npm run agent:cli -- \"Can I safely swap 500 USDC into SAFEX?\"");
  process.exit(1);
}

const { runAgent } = await import("../src/lib/agent");
const response = await runAgent(message);
console.log(`dataMode: ${response.dataMode}`);
if (response.error) console.log(`error: ${response.error}`);
console.log(`verdict: ${response.assessment?.verdict ?? "none"}`);
console.log("trace:");
for (const event of response.trace) {
  console.log(`${event.step}. [${event.kind}] ${event.title}${event.detail ? ` — ${event.detail}` : ""}`);
}
console.log(`explanation (${response.explanation.source}, verified=${response.explanation.numbersVerified}, checked=${response.explanation.numbersChecked}):`);
console.log(response.explanation.text);
console.log(`receipts: ${response.assessment?.receipts.length ?? 0}`);
for (const receipt of response.assessment?.receipts ?? []) {
  console.log(`- ${receipt.id} ${receipt.field}=${String(receipt.value)} (${receipt.dataMode})`);
}
}

main().catch((error: unknown) => {
  const reason = error instanceof Error ? error.message : "agent failed";
  console.error(reason);
  process.exit(1);
});
