/**
 * College Name Verification Service
 *
 * Validates that a user's college field is non-empty and, when the college
 * is not in the curated list (src/lib/colleges.json), uses Gemini API
 * intelligence (GEMINI_API_KEY in .env) to confirm it is a real higher-
 * education institution and normalize its official name.
 */

const path = require('path');

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

let listedColleges = [];
try {
  // Single source of truth shared with the frontend signup list
  listedColleges = require(path.join(__dirname, '..', '..', 'src', 'lib', 'colleges.json'));
} catch (err) {
  console.warn('Could not load colleges.json list:', err.message);
  listedColleges = [];
}

// Simple in-memory cache so pre-verify + submit don't duplicate Gemini calls
const verificationCache = new Map();
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour

function normalizeKey(value) {
  return (value || '')
    .toString()
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function findListedCollege(name) {
  const key = normalizeKey(name);
  if (!key) return null;
  return (
    listedColleges.find(
      (c) => normalizeKey(c.name) === key || normalizeKey(c.shortName) === key
    ) || null
  );
}

function getCached(key) {
  const entry = verificationCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    verificationCache.delete(key);
    return null;
  }
  return entry.result;
}

function setCached(key, result) {
  if (verificationCache.size > 500) {
    const oldestKey = verificationCache.keys().next().value;
    if (oldestKey) verificationCache.delete(oldestKey);
  }
  verificationCache.set(key, { result, expiresAt: Date.now() + CACHE_TTL_MS });
}

/**
 * Verify a college name using the curated list first, then Gemini AI for custom entries.
 *
 * @param {string} rawCollegeName
 * @returns {Promise<{ valid: boolean, normalizedName: string, reason: string, source: 'list' | 'gemini' }>}
 */
async function verifyCollegeName(rawCollegeName) {
  const trimmed = (rawCollegeName || '').toString().trim().replace(/\s+/g, ' ');

  if (!trimmed) {
    const err = new Error('College name is required and cannot be empty.');
    err.statusCode = 400;
    throw err;
  }

  if (trimmed.length < 3 || !/[a-zA-Z]{2,}/.test(trimmed)) {
    return {
      valid: false,
      normalizedName: '',
      reason: 'Please enter a valid college or university name.',
      source: 'gemini',
    };
  }

  if (trimmed.length > 180) {
    return {
      valid: false,
      normalizedName: '',
      reason: 'College name is too long. Please enter the official name only.',
      source: 'gemini',
    };
  }

  // 1. Exact match against our curated dropdown list (no Gemini call needed)
  const listed = findListedCollege(trimmed);
  if (listed) {
    return {
      valid: true,
      normalizedName: listed.name,
      reason: 'Matched a listed institution.',
      source: 'list',
    };
  }

  // 2. Check cache
  const cacheKey = normalizeKey(trimmed);
  const cached = getCached(cacheKey);
  if (cached) return cached;

  // 3. Verify custom college name with Gemini API
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const err = new Error(
      'Custom college verification is not configured. Please add GEMINI_API_KEY to your .env file and restart the backend server.'
    );
    err.statusCode = 503;
    throw err;
  }

  const prompt = [
    'You are a strict academic institution verifier for a college student marketplace in India (also open globally).',
    'Determine whether the following user-entered name refers to a REAL, legitimate college, university, institute of technology, medical college, law university, management institute, or recognized degree-granting higher-education institution.',
    `User-entered college name: "${trimmed}"`,
    'Rules:',
    '- Accept real colleges/universities (including well-known abbreviations, minor typos, or regional Indian colleges/universities affiliated with AKTU, LU, UGC, AICTE, etc.).',
    '- Reject gibberish, random letters/numbers, test inputs (e.g. "test", "abc", "xyz", "asdf", "none", "na"), generic placeholders (e.g. "my college", "college", "university", "school"), fictional places (e.g. "Hogwarts"), celebrities, companies, cities alone, or profanity.',
    '- When valid, return the clean official name (include acronym in parentheses and city if known, e.g. "Manipal Institute of Technology (MIT), Manipal"). Keep it concise (max 120 chars).',
    '- When invalid, set normalizedName to an empty string and explain briefly why it was rejected.',
    'Respond ONLY with a valid JSON object matching this exact schema (no markdown fences):',
    '{"valid": true/false, "normalizedName": "Official College Name, City", "reason": "brief explanation"}',
  ].join('\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('Gemini college verification API error:', response.status, errText);
    const err = new Error('College verification service returned an error. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

  let parsed;
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    parsed = JSON.parse(cleaned);
  } catch {
    console.error('Failed to parse Gemini college verification JSON:', rawText);
    const err = new Error('Could not verify the college name right now. Please try again.');
    err.statusCode = 422;
    throw err;
  }

  const isValid = Boolean(parsed.valid);
  let normalizedName = isValid
    ? (parsed.normalizedName || trimmed).toString().trim().slice(0, 160)
    : '';

  // If Gemini normalized it to one of our listed colleges, use the exact canonical list entry
  if (isValid && normalizedName) {
    const matchedCanonical = findListedCollege(normalizedName);
    if (matchedCanonical) {
      normalizedName = matchedCanonical.name;
    }
  }

  const result = {
    valid: isValid,
    normalizedName,
    reason: (
      parsed.reason ||
      (isValid ? 'Verified as a real educational institution.' : 'Could not verify this college name.')
    ).toString(),
    source: 'gemini',
  };

  setCached(cacheKey, result);
  return result;
}

module.exports = {
  listedColleges,
  findListedCollege,
  verifyCollegeName,
};
