import Joi from 'joi';

 const objectIdValidator = (value, helpers) => {
  if (!value.match(/^[0-9a-fA-F]{24}$/)) {
    return helpers.error('any.invalid');
  }
  return value;
};

 const baseReviewFields = {
  order: Joi.string().custom(objectIdValidator, 'ObjectId Validation').messages({
    'any.invalid': 'Invalid Order ID format',
  }),
  service: Joi.string().custom(objectIdValidator, 'ObjectId Validation').messages({
    'any.invalid': 'Invalid Service ID format',
  }),
  reviewee: Joi.string().custom(objectIdValidator, 'ObjectId Validation').messages({
    'any.invalid': 'Invalid Reviewee ID format',
  }),
  rating: Joi.number().integer().min(1).max(5).messages({
    'number.min': 'Rating must be at least 1',
    'number.max': 'Rating cannot exceed 5',
  }),
  comment: Joi.string().trim().min(5).max(1000).messages({
    'string.min': 'Comment must be at least 5 characters long',
    'string.max': 'Comment cannot exceed 1000 characters',
  }),
};

 export const createReviewSchema = Joi.object({
  order: baseReviewFields.order.required().messages({
    'any.required': 'Order ID is required',
  }),
  service: baseReviewFields.service.optional(),
  reviewee: baseReviewFields.reviewee.required().messages({
    'any.required': 'Reviewee ID is required',
  }),
  rating: baseReviewFields.rating.required().messages({
    'any.required': 'Rating is required',
  }),
  comment: baseReviewFields.comment.required().messages({
    'any.required': 'Review comment is required',
  }),
});

 export const updateReviewSchema = Joi.object({
  ...baseReviewFields, 
   isActive: Joi.boolean() ,
}).min(1).messages({
  'object.min': 'At least one field must be provided for update',
});