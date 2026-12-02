const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const Watch = require('../models/Watch');

const router = express.Router();

const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

const DEFAULT_WATCHES = [
  {
    brand: 'Apple',
    model: 'Series 7',
    price: 34000,
    image: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=400&q=80',
  },
  {
    brand: 'Samsung',
    model: 'Galaxy Watch 5',
    price: 32000,
    image: 'https://images.unsplash.com/photo-1617043786394-f977fa12eddf?auto=format&fit=crop&w=400&q=80',
  },
  {
    brand: 'Pixel',
    model: 'Pixel Watch 3',
    price: 34000,
    image: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?auto=format&fit=crop&w=400&q=80',
  },
  {
    brand: 'Realme',
    model: '7me',
    price: 34000,
    image: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=400&q=80',
  },
  {
    brand: 'Rolex',
    model: 'S7',
    price: 34000,
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80',
  },
];

async function seedDefaultWatchesIfEmpty() {
  const count = await Watch.countDocuments();
  if (count === 0) {
    await Watch.insertMany(DEFAULT_WATCHES);
  }
}

function normalizeWatchDoc(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const rawPrice = obj.price ?? 0;
  const numericPrice =
    typeof rawPrice === 'number'
      ? rawPrice
      : Number(String(rawPrice).replace(/,/g, '')) || 0;

  const comments = Array.isArray(obj.comments)
    ? [...obj.comments].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      )
    : [];

  return {
    ...obj,
    brand: obj.brand || obj.name || '',
    model: obj.model || '',
    price: numericPrice,
    image: obj.image || obj.img || '',
    rating: Number(obj.rating) || 0,
    comments,
  };
}

// GET /api/watches - fetch all watches
router.get('/', async (_req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const watches = await Watch.find().sort({ createdAt: -1 }).lean();
    res.json(watches.map(normalizeWatchDoc));
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch watches', error: error.message });
  }
});

// POST /api/watches - create a watch (supports multipart file upload or URL/base64 string)
router.post('/', upload.single('imageFile'), async (req, res) => {
  try {
    const { brand, model, price, image } = req.body;

    if (!brand || !model || price === undefined || price === '') {
      return res.status(400).json({ message: 'Brand, model, and price are required' });
    }

    const numericPrice = Number(String(price).replace(/,/g, ''));
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ message: 'Price must be a valid non-negative number' });
    }

    let resolvedImage = image;
    if (req.file) {
      resolvedImage = `/uploads/${req.file.filename}`;
    }

    if (!resolvedImage) {
      return res.status(400).json({ message: 'Watch image is required' });
    }

    const watch = await Watch.create({
      brand: String(brand).trim(),
      model: String(model).trim(),
      price: numericPrice,
      image: resolvedImage,
    });

    res.status(201).json(normalizeWatchDoc(watch));
  } catch (error) {
    res.status(500).json({ message: 'Failed to create watch', error: error.message });
  }
});

// POST /api/watches/:id/rating - save 1-5 star rating for a watch
router.post('/:id/rating', async (req, res) => {
  try {
    const rating = Number(req.body?.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    const updated = await Watch.findByIdAndUpdate(
      req.params.id,
      { rating: Math.round(rating) },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ message: 'Watch not found' });
    }

    res.json(normalizeWatchDoc(updated));
  } catch (error) {
    res.status(500).json({ message: 'Failed to save rating', error: error.message });
  }
});

// POST /api/watches/:id/comments - save a user comment on a watch
router.post('/:id/comments', async (req, res) => {
  try {
    const rawText = req.body?.text;
    const text = typeof rawText === 'string' ? rawText.trim() : '';
    if (!text) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    const rawAuthor = req.body?.author;
    const author =
      typeof rawAuthor === 'string' && rawAuthor.trim().length > 0
        ? rawAuthor.trim()
        : 'Guest';

    const rawRating = Number(req.body?.rating);
    const hasValidRating = Number.isFinite(rawRating) && rawRating >= 1 && rawRating <= 5;
    const ratingValue = hasValidRating ? Math.round(rawRating) : 5;

    const watch = await Watch.findById(req.params.id);
    if (!watch) {
      return res.status(404).json({ message: 'Watch not found' });
    }

    watch.comments.push({
      author,
      text,
      rating: ratingValue,
    });

    if (hasValidRating) {
      watch.rating = ratingValue;
    }

    await watch.save();
    res.status(201).json(normalizeWatchDoc(watch));
  } catch (error) {
    res.status(500).json({ message: 'Failed to save comment', error: error.message });
  }
});

// DELETE /api/watches/:id - remove a watch
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Watch.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Watch not found' });
    }
    res.json({ message: 'Watch deleted', id: deleted._id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete watch', error: error.message });
  }
});

// POST /api/watches/seed - restore default watches if empty
router.post('/seed', async (_req, res) => {
  try {
    await seedDefaultWatchesIfEmpty();
    const watches = await Watch.find().sort({ createdAt: -1 });
    res.json(watches);
  } catch (error) {
    res.status(500).json({ message: 'Failed to seed watches', error: error.message });
  }
});

module.exports = { router, seedDefaultWatchesIfEmpty };
