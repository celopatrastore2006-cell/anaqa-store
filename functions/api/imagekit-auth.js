export async function onRequestGet(context) {
    const privateKey = context.env.IMAGEKIT_PRIVATE_KEY;

    if (!privateKey) {
        return new Response(
            JSON.stringify({ error: "ImageKit key is missing" }),
            {
                status: 500,
                headers: { "Content-Type": "application/json" }
            }
        );
    }

    const token = crypto.randomUUID();
    const expire = Math.floor(Date.now() / 1000) + 30 * 60;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(privateKey),
        { name: "HMAC", hash: "SHA-1" },
        false,
        ["sign"]
    );

    const signatureBuffer = await crypto.subtle.sign(
        "HMAC",
        key,
        encoder.encode(token + expire)
    );

    const signature = Array.from(new Uint8Array(signatureBuffer))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");

    return new Response(
        JSON.stringify({ token, expire, signature }),
        {
            headers: {
                "Content-Type": "application/json",
                "Cache-Control": "no-store"
            }
        }
    );
}