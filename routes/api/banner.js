const express = require('express');
const router = express.Router();
const revalidateStorefront = require('../../utils/revalidateStorefront');
const Banner = require('../../models/banner');
const auth = require('../../middleware/auth');
const role = require('../../middleware/role');
const { ROLES } = require('../../constants');
const cloudinary = require('../../config/cloudinary');

// GET all banners (public or admin)
router.get('/', async (req, res) => {
  try {
    const banners = await Banner.find({}).sort({ order: 1, created: 1 });
    res.status(200).json({ banners });
  } catch (error) {
    res.status(400).json({ error: 'Your request could not be processed. Please try again.' });
  }
});

// POST add banner
router.post('/add', auth,  async (req, res) => {
  try {
    const { desktopImage, mobileImage } = req.body;

    if (!desktopImage || !mobileImage) {
      return res.status(400).json({ error: 'You must provide both desktop and mobile images.' });
    }
      const desktopUpload = await cloudinary.uploader.upload(desktopImage, {
      folder: 'banners/desktop'
    });

    // ✅ Upload mobile image
    const mobileUpload = await cloudinary.uploader.upload(mobileImage, {
      folder: 'banners/mobile'
    });


    // const banner = new Banner({ desktopImage, mobileImage });
    // New banners go to the end of the list.
    const last = await Banner.findOne({}).sort({ order: -1 });
    const banner = new Banner({
      desktopImage: desktopUpload.secure_url,
      mobileImage: mobileUpload.secure_url,
      order: (last?.order || 0) + 1
    });
    const savedBanner = await banner.save();
    await revalidateStorefront('banner added');

    res.status(200).json({
      success: true,
      message: 'Banner has been added successfully!',
      banner: savedBanner
    });
  } catch (error) {
    res.status(400).json({ error: 'Your request could not be processed. Please try again.' });
  }
});

// DELETE banner
router.delete('/delete/:id', auth,  async (req, res) => {
  try {
    const banner = await Banner.deleteOne({ _id: req.params.id });
    await revalidateStorefront('banner deleted');

    res.status(200).json({
      success: true,
      message: 'Banner has been deleted successfully!',
      banner
    });
  } catch (error) {
    res.status(400).json({ error: 'Your request could not be processed. Please try again.' });
  }
});

// PUT reorder banners: body { ids: [...] } in display order -> order 1, 2, 3...
// Declared before '/:id' so 'reorder' is not taken as an id.
router.put('/reorder', auth, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'You must provide the banner ids in order.' });
    }
    await Banner.bulkWrite(
      ids.map((id, i) => ({
        updateOne: { filter: { _id: id }, update: { $set: { order: i + 1 } } }
      }))
    );
    await revalidateStorefront('banners reordered');

    res.status(200).json({ success: true, message: 'Banner order has been updated!' });
  } catch (error) {
    res.status(400).json({ error: 'Your request could not be processed. Please try again.' });
  }
});

// PUT update banner active status or details
router.put('/:id', auth,async (req, res) => {
  try {
    const bannerId = req.params.id;
    const update = req.body.banner;

    await Banner.findOneAndUpdate({ _id: bannerId }, update, { new: true });
    await revalidateStorefront('banner updated');

    res.status(200).json({
      success: true,
      message: 'Banner has been updated successfully!'
    });
  } catch (error) {
    res.status(400).json({ error: 'Your request could not be processed. Please try again.' });
  }
});

module.exports = router;
