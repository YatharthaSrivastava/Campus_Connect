const crypto = require('crypto');

/**
 * Image Storage Service
 *
 * Uses Cloudinary signed REST API (no extra npm dependency needed) when
 * CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set.
 * Falls back to keeping the provided URL / data URL in local development only.
 */

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );

async function uploadToCloudinary(image, folder = 'campusconnect/listings') {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET.trim();
  const timestamp = Math.floor(Date.now() / 1000);

  const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const form = new URLSearchParams();
  form.append('file', image);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error('Cloudinary upload error:', res.status, errText);
    const err = new Error('Failed to upload image to cloud storage.');
    err.statusCode = 502;
    throw err;
  }

  const data = await res.json();
  return data.secure_url || data.url;
}

async function storeListingImage(image) {
  if (!image || typeof image !== 'string') {
    throw new Error('Image is required.');
  }

  const trimmed = image.trim();
  const isDataUrl = /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(trimmed);

  // If Cloudinary is configured, always upload data URLs (and mirror remote URLs) to CDN
  if (isCloudinaryConfigured()) {
    return await uploadToCloudinary(trimmed, 'campusconnect/listings');
  }

  // Already an external HTTPS/HTTP image URL
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Base64 data URL without cloud storage configured
  if (isDataUrl) {
    if (process.env.NODE_ENV === 'production') {
      const err = new Error(
        'Cloud image storage is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
      );
      err.statusCode = 503;
      throw err;
    }
    console.warn(
      '⚠️ Cloudinary is not configured — storing base64 image in dev mode only. Configure CLOUDINARY_* before production launch.'
    );
    return trimmed;
  }

  throw new Error('Unsupported image format. Provide an image file or HTTP(S) URL.');
}

module.exports = { storeListingImage, isCloudinaryConfigured };
