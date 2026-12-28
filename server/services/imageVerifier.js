/**
 * Marketplace Image Verification Service
 *
 * Currently powered by the Gemini Vision API (using GEMINI_API_KEY in .env).
 * Designed with a single exported interface so you can later swap in a
 * self-trained model by changing only this file.
 */

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

/**
 * Convert a data URL or remote HTTP(S) image URL into { mimeType, base64Data }.
 */
async function resolveImageData(image) {
  if (!image || typeof image !== 'string') {
    throw new Error('Image is required.');
  }

  const trimmed = image.trim();

  // Base64 data URL (from device file upload)
  const dataUrlMatch = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    return {
      mimeType: dataUrlMatch[1],
      base64Data: dataUrlMatch[2],
    };
  }

  // Remote image URL
  if (/^https?:\/\//i.test(trimmed)) {
    const res = await fetch(trimmed);
    if (!res.ok) {
      throw new Error(`Could not fetch the image URL (HTTP ${res.status}).`);
    }
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      throw new Error('The provided URL does not point to a valid image.');
    }
    const arrayBuffer = await res.arrayBuffer();
    return {
      mimeType: contentType.split(';')[0].trim(),
      base64Data: Buffer.from(arrayBuffer).toString('base64'),
    };
  }

  throw new Error('Please upload an image file or provide a valid http(s) image URL.');
}

/**
 * Verify that the uploaded listing image matches the listed object.
 *
 * @param {object} params
 * @param {string} params.image - Data URL or http(s) URL
 * @param {string} params.title - Listing title
 * @param {string} params.category - textbook | lab_coat | tool | electronics
 * @param {string} [params.description] - Optional listing description
 * @returns {Promise<{ matches: boolean, detectedObject: string, reason: string, provider: string }>}
 */
async function verifyWithGemini({ image, title, category, description = '' }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const err = new Error(
      'Image verification is not configured. Please add GEMINI_API_KEY to your .env file and restart the backend server.'
    );
    err.statusCode = 503;
    throw err;
  }

  const { mimeType, base64Data } = await resolveImageData(image);

  const prompt = [
    'You are a strict marketplace image moderator.',
    'Check whether the attached image genuinely shows the object being listed for sale.',
    `Listed title: "${title}"`,
    `Listed category: "${category}"`,
    description ? `Listed description: "${description}"` : '',
    'Rules:',
    '- Be strict: reject memes, blank images, random objects, screenshots, or unrelated items.',
    '- Accept only if the photo clearly depicts an object matching the listed title and category.',
    'Respond ONLY with a valid JSON object matching this exact schema (no markdown fences):',
    '{"matches": true/false, "detectedObject": "short description of what is in the image", "reason": "brief explanation"}',
  ]
    .filter(Boolean)
    .join('\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('Gemini API error:', response.status, errText);
    const err = new Error('Image verification service returned an error. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json();
  const rawText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

  let parsed;
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    parsed = JSON.parse(cleaned);
  } catch {
    console.error('Failed to parse Gemini verification JSON:', rawText);
    const err = new Error('Could not verify the image content. Please upload a clearer photo.');
    err.statusCode = 422;
    throw err;
  }

  return {
    matches: Boolean(parsed.matches),
    detectedObject: (parsed.detectedObject || 'Unknown object').toString(),
    reason: (parsed.reason || 'Image does not match the listed item.').toString(),
    provider: 'gemini',
  };
}

/**
 * Main entry point — swap provider implementation here when integrating
 * your self-trained model later.
 */
async function verifyListingImage(params) {
  return await verifyWithGemini(params);
}

module.exports = { verifyListingImage };
