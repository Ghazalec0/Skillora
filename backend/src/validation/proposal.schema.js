import Joi from 'joi';
 
import objectIdSchema from './id.schema.js';
export const createProposalSchema = Joi.object({
  jobPost: objectIdSchema,

  bidAmount: Joi.number()
    .min(1)
    .required()
    .messages({
      'number.base': 'Bid amount must be a number',
      'number.min': 'Bid amount cannot be less than 1',
      'any.required': 'Bid amount is required',
    }),

  deliveryTime: Joi.object({
    value: Joi.number()
      .min(1)
      .required()
      .messages({
        'number.base': 'Delivery time value must be a number',
        'number.min': 'Delivery time must be at least 1',
        'any.required': 'Delivery time value is required',
      }),
    unit: Joi.string()
      .valid('hours', 'days', 'weeks', 'months')
      .default('days')
      .required()
      .messages({
        'any.required': 'Delivery time unit is required',
        'any.only': 'Unit must be one of hours, days, weeks, or months',
      }),
  }).required(),

  coverLetter: Joi.string()
    .trim()
    .min(20)
    .max(3000)
    .required()
    .messages({
      'string.empty': 'Cover letter is required',
      'string.min': 'Cover letter must be at least 20 characters',
      'string.max': 'Cover letter cannot exceed 3000 characters',
      'any.required': 'Cover letter is required',
    }),

  attachments: Joi.array()
    .items(
      Joi.object({
        url: Joi.string().uri().required(),
        public_id: Joi.string().required(),
      })
    )
    .optional(),
}).unknown(false);

 export const updateProposalSchema = createProposalSchema
  .fork(['jobPost', 'bidAmount', 'deliveryTime', 'coverLetter'], (schema) => schema.optional())
  .append({
    status: Joi.string()
      .valid('pending', 'accepted', 'rejected', 'withdrawn')
      .optional()
      .messages({
        'any.only': 'Status must be one of pending, accepted, rejected, or withdrawn',
      }),
  })
  .unknown(false);