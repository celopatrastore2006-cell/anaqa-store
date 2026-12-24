const ALLOWED_ORIGIN = "https://anaqa-store-koat.netlify.app";

const OWNER_UID = "ocF065ICSiV525YG3RYQ1X2AWq32";

const FIREBASE_API_KEY = "AIzaSyBdDlrmHKFlI-z4gNHATa1mDWO9s-tiWG8";

exports.handler = async (event) => {
    const headers = {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "POST, OPTIONS"
    };

    if (event.httpMethod === "OPTIONS") {
        return { statusCode: 204, headers, body: "" };
    }

    if (event.httpMethod !== "POST") {
        return {
            statusCode: 405,
            headers,
            body: JSON.stringify({ error: "Method not allowed" })
        };
    }

    if (event.headers.origin !== ALLOWED_ORIGIN) {
        return {
            statusCode: 403,
            headers,
            body: JSON.stringify({ error: "Origin not allowed" })
        };
    }

    try {
        const authorization =
            event.headers.authorization ||
            event.headers.Authorization;

        if (!authorization?.startsWith("Bearer ")) {
            throw new Error("Authentication required");
        }

        const idToken = authorization.slice(7);

        const verifyResponse = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ idToken })
            }
        );

        if (!verifyResponse.ok) {
            throw new Error("Invalid login token");
        }

        const userData = await verifyResponse.json();

        if (userData.users?.[0]?.localId !== OWNER_UID) {
            return {
                statusCode: 403,
                headers,
                body: JSON.stringify({ error: "Owner access only" })
            };
        }

        const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;

        if (!privateKey) {
            throw new Error("ImageKit private key is missing");
        }

        const data = JSON.parse(event.body || "{}");

        const { fileBase64, fileName, mimeType } = data;

        if (!fileBase64 || !mimeType?.startsWith("image/")) {
            throw new Error("Invalid image data");
        }

        const fileBuffer = Buffer.from(fileBase64, "base64");

        if (fileBuffer.length > 4 * 1024 * 1024) {
            throw new Error("Image size exceeds 4 MB");
        }

        const formData = new FormData();

        formData.append(
            "file",
            new Blob([fileBuffer], { type: mimeType }),
            fileName || `product-${Date.now()}.jpg`
        );

        formData.append(
            "fileName",
            (fileName || `product-${Date.now()}.jpg`)
                .replace(/[^a-zA-Z0-9._-]/g, "-")
        );

        const credentials = Buffer
            .from(`${privateKey}:`)
            .toString("base64");

        const uploadResponse = await fetch(
            "https://upload.imagekit.io/api/v1/files/upload",
            {
                method: "POST",
                headers: {
                    Authorization: `Basic ${credentials}`
                },
                body: formData
            }
        );

        const result = await uploadResponse.json();

        if (!uploadResponse.ok || !result.url) {
            throw new Error(result.message || "ImageKit upload failed");
        }

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
                url: result.url,
                fileId: result.fileId
            })
        };

    } catch (error) {
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: error.message || "Upload failed"
            })
        };
    }
};