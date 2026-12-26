export async function onRequestPost(context) {
  try {
    const bodyText = await context.request.text();
    const upstream = await fetch("https://mcp.masjidbox.com/public", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream"
      },
      body: bodyText
    });

    const respText = await upstream.text();
    return new Response(respText, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || "Relay request failed" }), {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }
}