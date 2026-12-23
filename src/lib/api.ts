const CONNECTION_ERROR = "Could not connect. Please check your internet and try again.";
const SERVER_ERROR = "Something went wrong. Please try again.";

/** Sends JSON to our own server. Returns an error message, or null when it worked. */
export async function postJson(path: string, body: object): Promise<string | null> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    const answer = await response.json().catch(() => null);
    return answer?.message ?? SERVER_ERROR;
  } catch {
    return CONNECTION_ERROR;
  }
}
