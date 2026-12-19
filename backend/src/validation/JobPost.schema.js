import Joi from 'joi';

 
export const createJobSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(5)
    .max(100)
    .required()
    .messages({
      'string.empty': 'Job title is required',
      'string.min': 'Job title must be at least 5 characters',
      'string.max': 'Job title cannot exceed 100 characters',
      'any.required': 'Job title is required',
    }),

  description: Joi.string()
    .trim()
    .min(20)
    .max(5000)
    .required()
    .messages({
      'string.empty': 'Job description is required',
      'string.min': 'Job description must be at least 20 characters',
      'string.max': 'Job description cannot exceed 5000 characters',
      'any.required': 'Job description is required',
    }),

 categories: Joi.array()
    .items(Joi.string().trim())
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one category is required',
      'any.required': 'Job categories are required',
    }),
  budgetType: Joi.string()
    .valid('fixed', 'hourly')
    .default('fixed'),

  budget: Joi.object({
    min: Joi.number()
      .min(1)
      .required()
      .messages({
        'number.base': 'Minimum budget must be a number',
        'number.min': 'Budget cannot be less than 1',
        'any.required': 'Minimum budget is required',
      }),
    max: Joi.number()
      .greater(Joi.ref('min'))
      .optional()
      .messages({
        'number.greater': 'Maximum budget must be greater than minimum budget',
      }),
  }).required(),

  skillsRequired: Joi.array()
    .items(Joi.string().trim())
    .min(1)
    .required()
    .messages({
      'array.min': 'At least one skill is required',
      'any.required': 'At least one skill is required',
    }),

  jobType: Joi.string()
    .valid('digital', 'onsite')
    .default('digital'),

  location: Joi.object({
    type: Joi.string().valid('Point').default('Point'),
    coordinates: Joi.array().items(Joi.number()).length(2).default([0, 0]),
    addressString: Joi.string().allow('').optional(),
  }) ,

  attachments: Joi.array()
    .items(
      Joi.object({
        url: Joi.string().uri().required(),
        public_id: Joi.string().required(),
      })
    )
     ,
}).unknown(false);

 export const updateJobSchema = createJobSchema
  .prefs({ presence: 'optional' })
   .append({
    status: Joi.string().valid('open', 'in_progress', 'completed', 'cancelled'),
    isActive: Joi.boolean(),
    viewsCount: Joi.number().integer().min(0).messages({
    'number.min': 'Views count cannot be negative',
    'number.base': 'Views count must be a number',
  }),
 proposalsCount: Joi.number().integer().min(0).messages({
    'number.min': 'proposalsCount count cannot be negative',
    'number.base': 'proposalsCount count must be a number',
  }),
  })
  .min(1) 
   .unknown(false);