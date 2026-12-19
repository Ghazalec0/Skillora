import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const reviewSchema = new mongoose.Schema(
  {
    // Text in both languages ({ ar: {...}, en: {...} }), see utils/i18n.util.js
    i18n: { type: mongoose.Schema.Types.Mixed },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Review must belong to an order'],
      index: true,
      immutable: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      index: true,
      immutable: true,
    },
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reviewer is required'],
      index: true,
      immutable: true,
    },
    reviewee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reviewee is required'],
      index: true,
      immutable: true,
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5'],
    },
    comment: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Comment cannot exceed 1000 characters'],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  MODEL_OPTIONS
);

 reviewSchema.index({ order: 1, reviewer: 1 }, { unique: true });
reviewSchema.index({ reviewee: 1, rating: -1 });
reviewSchema.index({ service: 1, rating: -1 });

 reviewSchema.statics.calculateAverageRating = async function (targetId, targetModel = 'User') {
  const stats = await this.aggregate([
    {
      $match: {
        [targetModel === 'User' ? 'reviewee' : 'service']: targetId,
        isActive: true,
      },
    },
    {
      $group: {
        _id: null,
        nRating: { $sum: 1 },
        avgRating: { $avg: '$rating' },
      },
    },
  ]);

  const ratingData = stats.length > 0
    ? { averageRating: Math.round(stats[0].avgRating * 10) / 10, reviewsCount: stats[0].nRating }
    : { averageRating: 0, reviewsCount: 0 };

  const Model = mongoose.model(targetModel);
  
   if (targetModel === 'User') {
    const user = await Model.findById(targetId);
    if (user) {
      let badges = user.badges || [];

       if (ratingData.averageRating >= 4.5 && ratingData.reviewsCount >= 5) {
        if (!badges.includes('Top Rated')) badges.push('Top Rated');
      } else {
        badges = badges.filter(b => b !== 'Top Rated'); 
       }

       if (ratingData.averageRating >= 4.9 && ratingData.reviewsCount >= 20) {
        if (!badges.includes('Elite Provider')) badges.push('Elite Provider');
      }

      ratingData.badges = badges;
    }
  }

  await Model.findByIdAndUpdate(targetId, ratingData);
};

 reviewSchema.post('save', async function () {
  await this.constructor.calculateAverageRating(this.reviewee, 'User');
  if (this.service) {
    await this.constructor.calculateAverageRating(this.service, 'Service');
  }
});

 reviewSchema.post(/^findOneAnd/, async function (doc) {
  if (doc) {
    await doc.constructor.calculateAverageRating(doc.reviewee, 'User');
    if (doc.service) {
      await doc.constructor.calculateAverageRating(doc.service, 'Service');
    }
  }
});

export const Review = mongoose.models.Review || mongoose.model("Review", reviewSchema);