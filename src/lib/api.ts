import type { browserProblems } from "./problems.ts";

const CONNECTION_ERROR = "Could not connect. Please check your internet and try again.";
const SERVER_ERROR = "Something went wrong. Please try again.";

type Result<Data> = {
  data: Data;
  /** It is saved, but something else did not work. Show this instead of the usual message. */
  warning?: string;
  error?: undefined;
} | {
  warning?: undefined;
  data?: undefined;
  error: string;
  /** Only from the login: the role this person has to register again. */
  rejectedRole?: string;
};

/** Calls our own server and returns its data, or an error message to show. */
async function call<Data>(path: string, options?: RequestInit): Promise<Result<Data>> {
  try {
    const response = await fetch(path, options);
    const answer = await response.json().catch(() => null);
    if (response.ok && answer) return { data: answer, warning: answer.warning };
    return { error: answer?.message ?? SERVER_ERROR, rejectedRole: answer?.rejectedRole };
  } catch {
    return { error: CONNECTION_ERROR };
  }
}

export const getJson = <Data>(path: string) => call<Data>(path);

export function postJson<Data = object>(path: string, body: object = {}) {
  return call<Data>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Tells the admins about an error in this browser. Nobody waits for it, and a failure stays silent. */
export function reportFromBrowser(kind: (typeof browserProblems)[number], detail: string) {
  const line = detail.replace(/\s+/g, " ").trim().slice(0, 300);
  void postJson("/api/problem", { kind, detail: line });
}

/** Sends answers and files together. Files are added under their field names. */
export function postForm<Data = object>(path: string, data: object, files: Record<string, File>) {
  const form = new FormData();
  form.set("data", JSON.stringify(data));
  for (const [name, file] of Object.entries(files)) form.set(name, file);
  return call<Data>(path, { method: "POST", body: form });
}
