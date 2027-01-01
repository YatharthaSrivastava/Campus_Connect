const express = require('express');
const router = express.Router();
const {
  getMarketplaceListings,
  createListing,
  getListingDetails,
} = require('../controllers/marketplaceController');
const { authenticate } = require('../middlewares/authMiddleware');

// All marketplace routes require authentication so listings are strictly scoped to the user's college
router.use(authenticate);

// GET /marketplace or /marketplace/items - Retrieves active campus gear & textbook listings for the user's college
router.get('/', getMarketplaceListings);
router.get('/items', getMarketplaceListings);

// POST /marketplace - Creates a new listing for textbooks, lab coats, or tools
router.post('/', createListing);

// GET /marketplace/:id - Listing detail (same college only)
router.get('/:id', getListingDetails);

module.exports = router;
