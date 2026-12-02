const express = require('express');
const Order = require('../models/Order');

const router = express.Router();

// GET /api/orders - list saved orders newest first
router.get('/', async (_req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const orders = await Order.find().sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch orders', error: error.message });
  }
});

// POST /api/orders - save a confirmed purchase to MongoDB
router.post('/', async (req, res) => {
  try {
    const {
      watchId,
      brand,
      model,
      image,
      unitPrice,
      quantity,
      address,
    } = req.body || {};

    if (!watchId || !brand || !model) {
      return res.status(400).json({ message: 'Watch details are required' });
    }

    if (
      !address ||
      !address.fullName?.trim() ||
      !address.phone?.trim() ||
      !address.street?.trim() ||
      !address.city?.trim() ||
      !address.postalCode?.trim()
    ) {
      return res.status(400).json({ message: 'Complete delivery address is required' });
    }

    const qty = Math.max(1, Math.round(Number(quantity) || 1));
    const price = Math.max(0, Number(unitPrice) || 0);
    const totalPrice = price * qty;

    const order = await Order.create({
      watchId,
      brand: String(brand).trim(),
      model: String(model).trim(),
      image: typeof image === 'string' ? image : '',
      unitPrice: price,
      quantity: qty,
      totalPrice,
      address: {
        fullName: address.fullName.trim(),
        phone: address.phone.trim(),
        street: address.street.trim(),
        city: address.city.trim(),
        postalCode: address.postalCode.trim(),
      },
      status: 'Received',
    });

    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ message: 'Failed to save order', error: error.message });
  }
});

// PATCH /api/orders/:id/dispatch - mark received order as sent to user
router.patch('/:id/dispatch', async (req, res) => {
  try {
    const updated = await Order.findByIdAndUpdate(
      req.params.id,
      { status: 'Sent' },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ message: 'Order not found' });
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to dispatch order', error: error.message });
  }
});

module.exports = { router };
