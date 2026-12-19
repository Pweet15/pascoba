// PasCoba server-side Clothsy AI try-on integration.
// The API key lives ONLY in the CLOTHSY_API_KEY environment variable on the
// server. It is never sent to the browser or committed to the repo.
// Flow (per https://clothsyai.fabricvton.com/docs/api):
//   1. POST /api/v1/images  (multipart)      -> { id }
//   2. POST /api/v1/tryons  (JSON, consent)  -> { id, pollUrl }
//   3. GET  pollUrl until status success     -> { resultUrl }
const BASE = "https://api.clothsyai.fabricvton.com/api/v1";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.CLOTHSY_API_KEY;
  if (!key) {
    return res.status(503).json({
      code: "API_KEY_PENDING",
      error: "Clothsy API key not configured yet (hackathon key request pending).",
    });
  }
  const { photoBase64, contentType, garmentPath, title, consent } = req.body || {};
  if (!photoBase64 || !garmentPath) return res.status(400).json({ error: "photo and garment required" });
  if (consent !== true) return res.status(403).json({ error: "consent required" });
  const auth = { Authorization: `Bearer ${key}` };
  try {
    // 1. Upload the shopper photo
    const bytes = Buffer.from(photoBase64, "base64");
    if (bytes.length > 4 * 1024 * 1024) return res.status(413).json({ error: "photo larger than 4 MB" });
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: contentType || "image/jpeg" }), "shopper.jpg");
    const up = await fetch(`${BASE}/images`, { method: "POST", headers: auth, body: form });
    const upData = await up.json().catch(() => ({}));
    if (!up.ok) return res.status(up.status).json({ error: upData.code || "photo upload failed" });

    // 2. Create the try-on (garment served from this deployment's public catalog)
    const origin = `https://${req.headers.host}`;
    const create = await fetch(`${BASE}/tryons`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        personImageId: upData.id,
        garmentImageUrl: `${origin}/${garmentPath}`,
        title: (title || "Garment").slice(0, 120),
        consent: true,
      }),
    });
    const created = await create.json().catch(() => ({}));
    if (!create.ok && create.status !== 202) {
      return res.status(create.status).json({ error: created.code || "try-on could not be started" });
    }
    if (created.resultUrl) return res.status(200).json({ resultUrl: created.resultUrl });

    // 3. Poll until finished (bounded so the function returns in time)
    const pollUrl = created.pollUrl
      ? `https://api.clothsyai.fabricvton.com${created.pollUrl}`
      : `${BASE}/tryons/${created.id}`;
    for (let i = 0; i < 18; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const poll = await fetch(pollUrl, { headers: auth });
      const data = await poll.json().catch(() => ({}));
      if (data.status === "success" && data.resultUrl) return res.status(200).json({ resultUrl: data.resultUrl });
      if (data.status === "failed") return res.status(502).json({ error: "try-on failed; credit refunded by Clothsy" });
    }
    return res.status(202).json({ error: "still generating — please retry in a moment", id: created.id });
  } catch (e) {
    return res.status(500).json({ error: "server error: " + e.message });
  }
}
