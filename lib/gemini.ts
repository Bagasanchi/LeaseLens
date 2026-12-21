// Calls Gemini for a contract review, with a retry and a fallback model.

// Gemini attempts, in order. Overload (5xx) on the main model gets one quick
// retry; after that, or after a quota limit, a timeout or any other failure,
// the fallback model is tried with the backup key when one is set.
// GEMINI_API_KEY_BACKUP: optional second key (ideally from another Google Cloud
// project, so it has its own quota). GEMINI_FALLBACK_MODEL: defaults to gemini-3.7-flash.
export async function callGemini(body: string, mainKey: string, env: Record<string, string | undefined> = process.env): Promise<Response> {
  const model = env.GEMINI_MODEL || "gemini-3.8-flash";
  const fallbackModel = env.GEMINI_FALLBACK_MODEL || "gemini-3.7-flash";
  const backupKey = env.GEMINI_API_KEY_BACKUP || mainKey;
  const deadline = AbortSignal.timeout(140000);
  const attempt = (apiKey: string, name: string) => fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(name) + ":generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      // Each attempt gets 60 s, so a slow main model still leaves time for the fallback.
      signal: AbortSignal.any([deadline, AbortSignal.timeout(Number(env.GEMINI_ATTEMPT_TIMEOUT_MS ?? 60000))]),
      body,
    },
  );
  const overloaded = (status: number) => [500, 502, 503, 504].includes(status);

  let res: Response | null = null;
  try {
    res = await attempt(mainKey, model);
    if (res.ok) return res;
    console.error("contract-review: Gemini", model, "answered", res.status);
    if (overloaded(res.status)) {
      await new Promise((resolve) => setTimeout(resolve, Number(env.GEMINI_RETRY_WAIT_MS ?? 2000)));
      res = await attempt(mainKey, model);
      if (res.ok) return res;
      console.error("contract-review: Gemini", model, "answered", res.status, "again");
    }
  } catch (err) {
    if (deadline.aborted) throw err;
    console.error("contract-review: Gemini", model, "timed out after 60 s");
  }
  if (fallbackModel === model && backupKey === mainKey && res) return res;
  console.error("contract-review: switching to", fallbackModel, backupKey === mainKey ? "with the main key" : "with the backup key");
  return attempt(backupKey, fallbackModel);
}
