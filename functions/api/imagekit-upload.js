const ALLOWED_ORIGIN = "https://anaqa-store-koat.netlify.app";

const OWNER_UID = "ocF065ICSiV525YG3RYQ1X2AWq32";

const FIREBASE_API_KEY = "AIzaSyBdDlrmHKFlI-z4gNHATa1mDWO9s-tiWG8";

export async function onRequest(context) {
    const request = context.request;
    const origin = request.headers.get("Origin");

    const headers = {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Vary": "Origin"
    };

    if (origin && origin !== ALLOWED_ORIGIN) {
        return new Response(
            JSON.stringify({ error: "Origin not allowed" }),
            { status: 403, headers }
        );
    }

    if (origin === ALLOWED_ORIGIN) {
        headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN;
        headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
        headers["Access-Control-Allow-Headers"] =
            "Content-Type, Authorization";
    }

    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers
        });
    }

    if (request.method !== "POST") {
        return new Response(
            JSON.stringify({ error: "Method not allowed" }),
            { status: 405, headers }
        );
    }

    try {
        // التحقق من رمز تسجيل دخول Firebase
        const authorization = request.headers.get("Authorization");

        if (!authorization?.startsWith("Bearer ")) {
            return new Response(
                JSON.stringify({ error: "Authentication required" }),
                { status: 401, headers }
            );
        }

        const idToken = authorization.slice(7);

        const verifyResponse = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    idToken
                })
            }
        );

        if (!verifyResponse.ok) {
            return new Response(
                JSON.stringify({ error: "Invalid login token" }),
                { status: 401, headers }
            );
        }

        const userData = await verifyResponse.json();
        const verifiedUser = userData.users?.[0];

        if (!verifiedUser || verifiedUser.localId !== OWNER_UID) {
            return new Response(
                JSON.stringify({ error: "Owner access only" }),
                { status: 403, headers }
            );
        }

        // التحقق من مفتاح ImageKit الخاص
        const privateKey = context.env.IMAGEKIT_PRIVATE_KEY;

        if (!privateKey) {
            throw new Error("ImageKit private key is missing");
        }

        // استقبال الصورة
        const incomingData = await request.formData();
        const file = incomingData.get("file");
        const fileName = incomingData.get("fileName");

        if (!file || typeof file === "string") {
            throw new Error("Image file is missing");
        }

        if (!file.type.startsWith("image/")) {
            throw new Error("Only image files are allowed");
        }

        if (file.size > 10 * 1024 * 1024) {
            throw new Error("Image size exceeds 10 MB");
        }

        // إرسال الصورة إلى ImageKit من الخادم
        const uploadData = new FormData();

        uploadData.append("file", file);

        const safeFileName =
            typeof fileName === "string"
                ? fileName.replace(/[^a-zA-Z0-9._-]/g, "-")
                : `product-${Date.now()}`;

        uploadData.append("fileName", safeFileName);

        const credentials = btoa(`${privateKey}:`);

        const uploadResponse = await fetch(
            "https://upload.imagekit.io/api/v1/files/upload",
            {
                method: "POST",
                headers: {
                    "Authorization": `Basic ${credentials}`
                },
                body: uploadData
            }
        );

        const result = await uploadResponse.json();

        if (!uploadResponse.ok || !result.url) {
            return new Response(
                JSON.stringify({
                    error: result.message || "ImageKit upload failed"
                }),
                { status: 502, headers }
            );
        }

        return new Response(
            JSON.stringify({
                url: result.url,
                fileId: result.fileId
            }),
            { status: 200, headers }
        );

    } catch (error) {
        return new Response(
            JSON.stringify({
                error: error.message || "Upload failed"
            }),
            { status: 500, headers }
        );
    }
}