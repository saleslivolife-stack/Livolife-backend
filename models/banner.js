const Mongoose = require('mongoose');
const { Schema } = Mongoose;

const BannerSchema = new Schema({
  desktopImage: {
    type: String,
    required: true,
  },
  mobileImage: {
    type: String,
    required: true,
  },
  // Display position on the storefront: 1 shows first, then 2, 3...
  order: {
    type: Number,
    default: 0,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  created: {
    type: Date,
    default: Date.now,
  },
});

module.exports = Mongoose.model('Banner', BannerSchema);
