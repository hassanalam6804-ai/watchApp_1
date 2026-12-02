const express = require('express');
const Profile = require('../models/Profile');

const router = express.Router();

const DEFAULT_PROFILE_KEY = 'default';

function sanitizeAddresses(rawAddresses) {
  if (!Array.isArray(rawAddresses)) return [];

  const seenIds = new Set();
  const cleaned = [];

  for (const item of rawAddresses) {
    if (!item || typeof item !== 'object') continue;
    const fullName = String(item.fullName || '').trim();
    const phone = String(item.phone || '').trim();
    const street = String(item.street || '').trim();
    const city = String(item.city || '').trim();
    const postalCode = String(item.postalCode || '').trim();
    if (!fullName || !phone || !street || !city || !postalCode) continue;

    let id = String(item.id || '').trim();
    if (!id || seenIds.has(id)) {
      id = `addr-${Date.now()}-${cleaned.length}`;
    }
    seenIds.add(id);

    cleaned.push({
      id,
      label: String(item.label || 'Home').trim() || 'Home',
      fullName,
      phone,
      street,
      city,
      postalCode,
    });
  }

  return cleaned;
}

function formatProfileResponse(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const addresses = Array.isArray(obj.addresses) ? obj.addresses : [];
  const selectedAddressId =
    obj.selectedAddressId && addresses.some((a) => a.id === obj.selectedAddressId)
      ? obj.selectedAddressId
      : addresses[0]?.id ?? null;

  return {
    name: obj.name || 'Hassan',
    subtitle: obj.subtitle || 'Smartwatch Enthusiast',
    avatarUri: obj.avatarUri ?? null,
    darkMode: Boolean(obj.darkMode),
    headerBlurIntensity:
      typeof obj.headerBlurIntensity === 'number' ? obj.headerBlurIntensity : 75,
    selectedAddressId,
    addresses,
    updatedAt: obj.updatedAt,
  };
}

// GET /api/profile - fetch or initialize the saved user profile and addresses
router.get('/', async (_req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    let profile = await Profile.findOne({ profileKey: DEFAULT_PROFILE_KEY });
    if (!profile) {
      profile = await Profile.create({ profileKey: DEFAULT_PROFILE_KEY });
    }
    res.json(formatProfileResponse(profile));
  } catch (error) {
    res.status(500).json({ message: 'Failed to load profile', error: error.message });
  }
});

// PUT /api/profile - upsert user profile preferences and saved delivery addresses
router.put('/', async (req, res) => {
  try {
    const body = req.body || {};
    const update = { profileKey: DEFAULT_PROFILE_KEY };

    if (typeof body.name === 'string' && body.name.trim().length > 0) {
      update.name = body.name.trim();
    }
    if (typeof body.subtitle === 'string') {
      update.subtitle = body.subtitle.trim() || 'Smartwatch Enthusiast';
    }
    if (body.avatarUri === null || typeof body.avatarUri === 'string') {
      update.avatarUri = body.avatarUri;
    }
    if (typeof body.darkMode === 'boolean') {
      update.darkMode = body.darkMode;
    }
    if (typeof body.headerBlurIntensity === 'number' && Number.isFinite(body.headerBlurIntensity)) {
      update.headerBlurIntensity = Math.max(
        0,
        Math.min(100, Math.round(body.headerBlurIntensity))
      );
    }
    if (Array.isArray(body.addresses)) {
      const cleaned = sanitizeAddresses(body.addresses);
      update.addresses = cleaned;
      if (
        typeof body.selectedAddressId === 'string' &&
        cleaned.some((a) => a.id === body.selectedAddressId)
      ) {
        update.selectedAddressId = body.selectedAddressId;
      } else {
        update.selectedAddressId = cleaned[0]?.id ?? null;
      }
    } else if (body.selectedAddressId === null || typeof body.selectedAddressId === 'string') {
      update.selectedAddressId = body.selectedAddressId;
    }

    const saved = await Profile.findOneAndUpdate(
      { profileKey: DEFAULT_PROFILE_KEY },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json(formatProfileResponse(saved));
  } catch (error) {
    res.status(500).json({ message: 'Failed to save profile', error: error.message });
  }
});

module.exports = { router };
