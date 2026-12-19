import Joi from 'joi';

 export const createServiceSchema = Joi.object({
  title: Joi.string().min(5).max(100).required().messages({
    'string.min': 'Service title must be at least 5 characters',
    'string.max': 'Service title cannot exceed 100 characters',
    'any.required': 'Service title is required',
  }),
  description: Joi.string().min(20).max(5000).required().messages({
    'string.min': 'Service description must be at least 20 characters',
    'string.max': 'Service description cannot exceed 5000 characters',
    'any.required': 'Service description is required',
  }),
  categories: Joi.array().items(Joi.string()).min(1).required().messages({
    'array.min': 'At least one category is required',
    'any.required': 'At least one category is required',
  }),
  priceType: Joi.string().valid('fixed', 'range').required(),
  price: Joi.number().min(0).when('priceType', {
    is: 'fixed',
    then: Joi.required().messages({ 'any.required': 'Price is required for fixed price type' }),
    otherwise: Joi.optional(),
  }),
  priceRange: Joi.object({
    min: Joi.number().min(0).required(),
    max: Joi.number().min(0).greater(Joi.ref('min')).required().messages({
      'number.greater': 'Maximum price must be greater than minimum price',
    }),
  }).when('priceType', {
    is: 'range',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  serviceType: Joi.string().valid('digital', 'onsite').default('digital'),
  location: Joi.object({
    type: Joi.string().valid('Point').default('Point'),
    coordinates: Joi.array().items(Joi.number()).length(2).required(),
    addressString: Joi.string().trim().required(),
  }).when('serviceType', {
    is: 'onsite',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  tags: Joi.array().items(Joi.string()) ,
  
   images: Joi.array().items(
    Joi.object({
      url: Joi.string().uri().required(),
      public_id: Joi.string().required(),
    })
  ).optional(),
});

 export const updateServiceSchema = createServiceSchema.fork(
  ['title', 'description', 'categories', 'priceType'],
  (schema) => schema.optional()
);