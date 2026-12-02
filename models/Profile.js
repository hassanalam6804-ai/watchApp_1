const mongoose = require('mongoose');

const savedAddressSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, trim: true, default: 'Home' },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const profileSchema = new mongoose.Schema(
  {
    profileKey: {
      type: String,
      required: true,
      unique: true,
      default: 'default',
    },
    name: {
      type: String,
      trim: true,
      default: 'Hassan',
    },
    subtitle: {
      type: String,
      trim: true,
      default: 'Smartwatch Enthusiast',
    },
    avatarUri: {
      type: String,
      default: null,
    },
    darkMode: {
      type: Boolean,
      default: false,
    },
    headerBlurIntensity: {
      type: Number,
      min: 0,
      max: 100,
      default: 75,
    },
    selectedAddressId: {
      type: String,
      default: null,
    },
    addresses: {
      type: [savedAddressSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Profile', profileSchema, 'profiles');
