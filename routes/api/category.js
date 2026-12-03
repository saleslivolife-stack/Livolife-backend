const express = require('express');
const router = express.Router();
const passport = require('passport');

// Bring in Models & Utils
const Category = require('../../models/category');
const Product = require('../../models/product');
const auth = require('../../middleware/auth');
const role = require('../../middleware/role');
const store = require('../../utils/store');
const { ROLES } = require('../../constants');
const { uploadImage } = require('../../utils/uploadImage');
const revalidateStorefront = require('../../utils/revalidateStorefront');

router.post('/add', auth, role.check(ROLES.Admin), async (req, res) => {
  try {
    const { name, description, products, isActive, image } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'You must enter a name.' });
    }

    // Base64 from the admin becomes a Cloudinary URL before it ever reaches Mongo.
    const imageUrl = await uploadImage(image, 'categories');

    const category = new Category({
      name,
      description,
      products,
      isActive,
      image: imageUrl
    });

    const data = await category.save();
    await revalidateStorefront('category added');

    res.status(200).json({
      success: true,
      message: `Category has been added successfully!`,
      category: data
    });
  } catch (error) {
    res.status(400).json({
      error: 'Your request could not be processed. Please try again.'
    });
  }
});

// fetch store categories api
router.get('/list', async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).select('-products').lean();
    res.status(200).json({
      categories
    });
  } catch (error) {
    res.status(400).json({
      error: 'Your request could not be processed. Please try again.'
    });
  }
});

// fetch categories api
router.get('/', async (req, res) => {
  try {
    // Skip the ever-growing products id array — no list consumer reads it.
    const categories = await Category.find({}).select('-products').lean();
    res.status(200).json({
      categories
    });
  } catch (error) {
    res.status(400).json({
      error: 'Your request could not be processed. Please try again.'
    });
  }
});

// fetch category api
router.get('/:id', async (req, res) => {
  try {
    const categoryId = req.params.id;

    const categoryDoc = await Category.findOne({ _id: categoryId }).populate({
      path: 'products',
      select: 'name'
    });

    if (!categoryDoc) {
      return res.status(404).json({
        message: 'No Category found.'
      });
    }

    res.status(200).json({
      category: categoryDoc
    });
  } catch (error) {
    res.status(400).json({
      error: 'Your request could not be processed. Please try again.'
    });
  }
});

router.put('/:id', auth, role.check(ROLES.Admin), async (req, res) => {
  try {
    const categoryId = req.params.id;
    const update = req.body.category;
    const query = { _id: categoryId };
    const { slug } = req.body.category;

    const foundCategory = await Category.findOne({
      $or: [{ slug }]
    });

    if (foundCategory && foundCategory._id != categoryId) {
      return res.status(400).json({ error: 'Slug is already in use.' });
    }

    // Only touch the image when one was sent, so an edit that omits it keeps
    // the existing picture instead of clearing it.
    if (update && typeof update.image !== 'undefined') {
      update.image = await uploadImage(update.image, 'categories');
    }

    const updated = await Category.findOneAndUpdate(query, update, {
      new: true
    });
    await revalidateStorefront('category updated');

    res.status(200).json({
      success: true,
      message: 'Category has been updated successfully!',
      category: updated
    });
  } catch (error) {
    res.status(400).json({
      error: 'Your request could not be processed. Please try again.'
    });
  }
});

router.put('/:id/active', auth, role.check(ROLES.Admin), async (req, res) => {
  try {
    const categoryId = req.params.id;
    const update = req.body.category;
    const query = { _id: categoryId };

    // disable category(categoryId) products
    if (!update.isActive) {
      const categoryDoc = await Category.findOne(
        { _id: categoryId, isActive: true },
        'products -_id'
      ).populate('products');

      await store.disableProducts(categoryDoc?.products);
    }

    await Category.findOneAndUpdate(query, update, {
      new: true
    });
    await revalidateStorefront('category active status changed');

    res.status(200).json({
      success: true,
      message: 'Category has been updated successfully!'
    });
  } catch (error) {
    res.status(400).json({
      error: 'Your request could not be processed. Please try again.'
    });
  }
});

router.delete(
  '/delete/:id',
  auth,
  role.check(ROLES.Admin),
  async (req, res) => {
    try {
      const product = await Category.deleteOne({ _id: req.params.id });
      await revalidateStorefront('category deleted');

      res.status(200).json({
        success: true,
        message: `Category has been deleted successfully!`,
        product
      });
    } catch (error) {
      res.status(400).json({
        error: 'Your request could not be processed. Please try again.'
      });
    }
  }
);

module.exports = router;
