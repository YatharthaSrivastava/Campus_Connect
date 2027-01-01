const StoreService = require('../services/storeService');
const { verifyListingImage } = require('../services/imageVerifier');
const { storeListingImage } = require('../services/storageService');
const { sendSuccess, sendError } = require('../utils/apiResponse');

/**
 * GET /api/v1/marketplace
 * Query Params: category, status, page, limit
 * Retrieves active campus gear & textbook listings strictly for the authenticated user's college.
 */
const getMarketplaceListings = async (req, res) => {
  try {
    const { category, status = 'active', page = 1, limit = 50 } = req.query;
    const userCollege = (req.user?.collegeName || '').trim();
    if (!userCollege) {
      return sendSuccess(
        res,
        [],
        'Set your college in your profile to view marketplace listings.'
      );
    }

    const listings = await StoreService.getListings({
      category,
      status,
      collegeName: userCollege,
      page,
      limit,
    });
    return sendSuccess(res, listings, 'Campus marketplace listings retrieved.');
  } catch (err) {
    console.error('getMarketplaceListings error:', err);
    return sendError(res, 'Failed to fetch marketplace listings', 500);
  }
};

/**
 * POST /api/v1/marketplace
 * Creates a new listing after Gemini image verification and cloud storage upload.
 */
const createListing = async (req, res) => {
  try {
    const { title, price, type, description, category, condition, conditionNotes, images } =
      req.body || {};

    if (!title || !title.toString().trim()) {
      return sendError(res, 'Missing required parameters: title is required', 400);
    }

    const numericPrice = Number(price);
    if (price === undefined || price === null || price === '' || Number.isNaN(numericPrice) || numericPrice < 0) {
      return sendError(res, 'Please enter a valid price amount (0 or greater).', 400);
    }

    const resolvedCategory = category || (type === 'gear' ? 'tool' : 'textbook');
    const validCategories = ['textbook', 'lab_coat', 'tool', 'electronics'];
    if (!validCategories.includes(resolvedCategory)) {
      return sendError(
        res,
        `Invalid category. Must be one of: ${validCategories.join(', ')}`,
        400
      );
    }

    const resolvedImages = Array.isArray(images) ? images.filter(Boolean) : images ? [images] : [];
    if (resolvedImages.length === 0) {
      return sendError(
        res,
        'An image of the item is required and must match the object being listed.',
        400
      );
    }

    let verification;
    try {
      verification = await verifyListingImage({
        image: resolvedImages[0],
        title: title.trim(),
        category: resolvedCategory,
        description: description || '',
      });
    } catch (verifyErr) {
      return sendError(
        res,
        verifyErr.message || 'Image verification failed.',
        verifyErr.statusCode || 400
      );
    }

    if (!verification.matches) {
      return sendError(
        res,
        `Listing rejected: the image does not match "${title.trim()}". Detected: ${verification.detectedObject}. ${verification.reason}`,
        400
      );
    }

    // Upload verified image to CDN (Cloudinary) when configured; fallback in dev only
    let storedImageUrl;
    try {
      storedImageUrl = await storeListingImage(resolvedImages[0]);
    } catch (uploadErr) {
      return sendError(
        res,
        uploadErr.message || 'Failed to store listing image.',
        uploadErr.statusCode || 502
      );
    }

    const seller = req.user;
    const finalCollege = (seller?.collegeName || '').trim();
    if (!finalCollege) {
      return sendError(
        res,
        'Please set your college in your profile before listing an item.',
        400
      );
    }

    const newListing = await StoreService.createListing({
      sellerId: seller._id,
      sellerName: seller.fullName || 'Verified Student',
      sellerEmail: seller.email,
      title: title.trim(),
      description: (description && description.trim()) || `Pre-owned ${title.trim()} available for campus purchase.`,
      category: resolvedCategory,
      price: numericPrice,
      condition: condition || 'Good',
      conditionNotes: conditionNotes ? conditionNotes.trim() : '',
      collegeName: finalCollege,
      status: 'active',
      images: [storedImageUrl],
      imageVerified: true,
      imageVerificationProvider: verification.provider,
    });

    return sendSuccess(res, newListing, 'Image verified and listing published!', 201);
  } catch (err) {
    console.error('createListing error:', err);
    return sendError(res, 'Failed to create marketplace listing', 500);
  }
};

/**
 * GET /api/v1/marketplace/:id
 */
const getListingDetails = async (req, res) => {
  try {
    const listing = await StoreService.getListingById(req.params.id);
    if (!listing) {
      return sendError(res, 'Requested resource or listing ID does not exist.', 404);
    }

    const userCollege = (req.user?.collegeName || '').trim().toLowerCase();
    const listingCollege = (listing.collegeNameLower || listing.collegeName || '').trim().toLowerCase();
    if (!userCollege || !listingCollege || userCollege !== listingCollege) {
      return sendError(
        res,
        'Forbidden: This listing is only visible to students of that college.',
        403
      );
    }

    return sendSuccess(res, listing);
  } catch (err) {
    console.error('getListingDetails error:', err);
    return sendError(res, 'Failed to fetch listing', 500);
  }
};

module.exports = {
  getMarketplaceListings,
  createListing,
  getListingDetails,
};
