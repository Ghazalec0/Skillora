import Joi from 'joi';
import objectIdSchema from './id.schema.js';

const fileSchema = Joi.object({
  url: Joi.string().uri().required(),
  public_id: Joi.string().required(),
});

const milestoneValidationSchema = Joi.object({
  title: Joi.string().trim().max(150).required(),
  description: Joi.string().max(1000).allow('', null),
  amount: Joi.number().min(0).required(),
  dueDate: Joi.date().iso().allow(null),
});

export const createOrderSchema = Joi.object({
  service: objectIdSchema.required(),
  title: Joi.string().trim().max(150).required(),
  requirements: Joi.string().min(20).max(3000).required().messages({
    'string.min': 'Requirements must be at least 20 characters long',
    'string.max': 'Requirements cannot exceed 3000 characters',
  }),
  totalPrice: Joi.number().min(0).required(),
  milestones: Joi.array().items(milestoneValidationSchema).optional(),
  attachments: Joi.alternatives().try(
    Joi.array().items(fileSchema),
    Joi.string().custom((value, helpers) => {
      try {
        return JSON.parse(value);
      } catch (err) {
        return helpers.error('any.invalid');
      }
    })
  ).optional(),
});

export const updateOrderSchema = createOrderSchema
  .fork(
    ['service', 'title', 'requirements', 'totalPrice', 'milestones', 'attachments'], 
    (schema) => schema.optional()
  )
  .keys({
    status: Joi.string()
      .valid('pending', 'accepted', 'in_progress', 'delivered', 'completed', 'cancelled', 'disputed')
      .optional(),
    cancellationReason: Joi.string().max(500).allow('', null).optional(),
  });