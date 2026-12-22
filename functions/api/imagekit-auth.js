const ALLOWED_ORIGIN = "https://anaqa-store-koat.netlify.app";

export async function onRequest(context) {
    const request = context.request;
    const origin = request.headers.get("Origin");

    const headers = {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Vary": "Origin"
    };

    // السماح لمتجر Netlify فقط
    if (origin && origin !== ALLOWED_ORIGIN) {
        return new Response("Origin not allowed", { status: 403 });
    }

    if (origin === ALLOWED_ORIGIN) {
        headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN;
        headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
        headers["Access-Control-Allow-Headers"] = "Content-Type";
    }

    // معالجة طلب التحقق المسبق CORS
    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers
        });
    }

    if (request.method !== "GET") {
        return new Response("Method not allowed", {
            status: 405,
            headers
        });
    }

    const privateKey = context.env.IMAGEKIT_PRIVATE_KEY;

    if (!privateKey) {
        return new Response(
            JSON.stringify({ error: "ImageKit key is missing" }),
            { status: 500, headers }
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
        { status: 200, headers }
    );
}