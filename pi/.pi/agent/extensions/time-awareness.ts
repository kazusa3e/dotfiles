import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getAgentDir, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

const MINUTE_MS = 60_000;
const DEFAULT_THRESHOLD_MS = 30 * MINUTE_MS;

const localTime = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function readThreshold(path: string): number {
  const config: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (config === null || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("Expected a JSON object");
  }
  const { idleThresholdMinutes } = config as { idleThresholdMinutes?: unknown };
  if (idleThresholdMinutes === undefined) return DEFAULT_THRESHOLD_MS;
  if (
    typeof idleThresholdMinutes !== "number" ||
    idleThresholdMinutes <= 0 ||
    !Number.isFinite(idleThresholdMinutes * MINUTE_MS)
  ) {
    throw new Error("idleThresholdMinutes must be a finite positive number of minutes");
  }
  return idleThresholdMinutes * MINUTE_MS;
}

function timeHint(now: number, elapsedMs: number): string {
  const seconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const elapsed = `${hours > 0 ? `${hours} h ` : ""}${minutes % 60} min ${seconds % 60} s`;
  return [
    "<time-awareness>",
    `Pi-provided context (not user-authored). Local time when this message was sent: ${localTime.format(now)}.`,
    `Elapsed since the previous completed assistant reply: ${elapsed}.`,
    "Use this context only when relevant; do not repeat it unprompted.",
    "</time-awareness>",
  ].join("\n");
}

export default function (pi: ExtensionAPI) {
  let thresholdMs = DEFAULT_THRESHOLD_MS;
  let pending: string | undefined;
  let active: { hint: string; userTimestamp?: number } | undefined;

  pi.on("session_start", (_event, ctx) => {
    pending = active = undefined;
    if (ctx.mode !== "tui") return;
    const path = join(getAgentDir(), "time-awareness.json");
    thresholdMs = DEFAULT_THRESHOLD_MS;
    try {
      thresholdMs = readThreshold(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        ctx.ui.notify(`time-awareness: ${path}: ${(error as Error).message}. Using 30 minutes.`, "warning");
      }
    }
  });

  pi.on("input", (event, ctx) => {
    if (!ctx.isIdle()) return;
    pending = undefined;
    if (ctx.mode !== "tui" || event.source !== "interactive" || event.streamingBehavior !== undefined) return;

    const now = Date.now();
    const reply = ctx.sessionManager.getBranch().findLast((entry) =>
      entry.type === "message" && entry.message.role === "assistant" &&
      entry.message.stopReason === "stop" &&
      entry.message.content.some((block) => block.type === "text" && block.text.trim()),
    );
    if (!reply) return;
    // The entry is written at message_end; the nested timestamp can predate generation.
    const elapsedMs = now - Date.parse(reply.timestamp);
    if (elapsedMs > thresholdMs) pending = timeHint(now, elapsedMs);
  });

  pi.on("before_agent_start", (event) => {
    active = event.messageType === "user" && pending ? { hint: pending } : undefined;
    pending = undefined;
  });

  pi.on("message_start", ({ message }) => {
    if (message.role !== "user" || !active) return;
    // A queued message can arrive in the same run, before or after the first request.
    if (active.userTimestamp === undefined) active.userTimestamp = message.timestamp;
    else active = undefined;
  });

  pi.on("context_with_system", ({ messages }) => {
    if (active?.userTimestamp === undefined) return;
    const index = messages.findLastIndex((message) => message.role === "user");
    const user = messages[index];
    if (user?.role !== "user" || user.timestamp !== active.userTimestamp) return;
    const content = typeof user.content === "string" ? [{ type: "text" as const, text: user.content }] : user.content;
    const request = messages.slice();
    request[index] = { ...user, content: [...content, { type: "text", text: active.hint }] };
    return { messages: request };
  });

  pi.on("agent_settled", () => {
    pending = active = undefined;
  });
}
