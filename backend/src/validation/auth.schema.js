import Joi from 'joi';
import objectIdSchema from './id.schema.js';
import otpFieldSchema from './otp.schema.js';

export const emailPayloadSchema = Joi.object({
  to: Joi.string().email().required(),
  subject: Joi.string().required(),
  html: Joi.string().required(),
}).required().unknown(false);

export const email = Joi.string()
  .email()
  .trim()
  .lowercase()
  .required()
  .messages({
    'string.email': 'Invalid email format',
    'any.required': 'Email is required',
  });

export const generateTokenSchema = Joi.object({
  userId: objectIdSchema,
  userRole: Joi.string().trim().required(),
  ip: Joi.string().trim().allow(null, ''),
  userAgent: Joi.string().trim().allow(null, ''),
}).unknown(false);

export const refreshTokenSchema = Joi.object({
  incomingRefreshToken: Joi.string().trim().required(),
  currentIp: Joi.string().trim().allow(null, ''),
  currentUserAgent: Joi.string().trim().allow(null, ''),
}).unknown(false);

export const passwordSchema = Joi.string()
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]{8,26}$/)
  .messages({
    'string.pattern.base': 'Password must be 8-26 characters and contain uppercase, lowercase, number, and special character.',
    'any.required': 'Password is required',
  });

 

export const createUserSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(2)
    .max(50)
    .required()
    .messages({
      'string.empty': 'Name is required',
      'string.min': 'Name must be at least 2 characters',
      'string.max': 'Name cannot exceed 50 characters',
      'any.required': 'Name is required',
    }),
  
  email: email, 
 
  
  password: passwordSchema.when(
    Joi.object({ googleId: Joi.exist(), faceId: Joi.exist() }).unknown(),
    {
      then: Joi.optional().allow('', null),
      otherwise: Joi.required(),
    }
  ),
   avatar: Joi.string().trim(),
  
  phone: Joi.string()
    .pattern(/^[0-9+\-\s()]{7,15}$/)
    .when(
      Joi.object({ googleId: Joi.exist(), faceId: Joi.exist() }).unknown(),
      {
        then: Joi.optional().allow('', null),
        otherwise: Joi.required(),
      }
    ),
  
  bio: Joi.string().trim().max(500).default(''),
  
   location: Joi.object({
    type: Joi.string().valid('Point').default('Point'),
    coordinates: Joi.array()
      .items(Joi.number())
      .length(2)
      
      .default([31.1900, 30.5600])
      .messages({
        'array.length': 'Coordinates must be an array of 2 numbers [longitude, latitude]',
        'any.required': 'Coordinates are required for location',
      }),
    addressString: Joi.string()
      .trim()
      
      .default('')
      .messages({
        'any.required': 'Address string is required',
      }),
  }).default({
    type: 'Point',
    coordinates: [31.1900, 30.5600],
    addressString: '',
  }),

  skills: Joi.array().items(Joi.string().trim()).default([]),
  
  role: Joi.string().valid('client', 'provider', 'admin').default('client'),
  badges: Joi.array()
    .items(Joi.string().trim())
    .default([])
    .messages({
      'array.base': 'Badges must be an array of strings',
      'string.base': 'Each badge must be a string',
    }),

  walletBalance: Joi.number()
    .min(0)
    .default(0)
    .messages({
      'number.base': 'Wallet balance must be a number',
      'number.min': 'Wallet balance cannot be negative',
    }),
}).unknown(false);
/////////////////////////////////

export const updateUserSchema = createUserSchema
   .keys({
    email: Joi.forbidden(),
    password: Joi.forbidden(),
    googleId: Joi.forbidden(),
    faceId: Joi.forbidden(),
  })
   .fork(
    Object.keys(createUserSchema.describe().keys || {}).filter(
      (key) => !['email', 'password', 'googleId', 'faceId'].includes(key)
    ),
    (schema) => schema.optional()
  )
  .min(1);  
/////////////////////////////////

export const blockUserSchema = Joi.object({
  reason: Joi.string().trim().min(3).max(500).allow('').messages({
    'string.min': 'Block reason must be at least 3 characters',
    'string.max': 'Block reason cannot exceed 500 characters',
  }),
}).unknown(false);
/////////////////////////////////

export const verifyOtpSchema = Joi.object({
  email: email,
  otp: otpFieldSchema,
}).unknown(false);

export const deleteSessionParamsSchema = Joi.object({
  sessionId: Joi.string().guid({ version: 'uuidv4' }).required(),
}).unknown(false);

export const forgotPasswordSchema = Joi.object({
  email: email,
}).unknown(false);

export const verifyForgotPasswordOtpSchema = verifyOtpSchema.keys({
  newPassword: passwordSchema.required(),
}).unknown(false);

export const changePassword  =  Joi.object({
  newPassword: passwordSchema.required(),
  currentPassword: passwordSchema.required(),
}).unknown(false);

export const loginSchema = Joi.object({
  email: email,
  password: passwordSchema,
}).unknown(false);

export const registerSchema = Joi.object({
  name: createUserSchema.extract('name'),
  email: email,
  password: passwordSchema,
  // The website lets a person join as a client or as a talent (provider). Admins are never created here.
  role: Joi.string().valid('client', 'provider').default('client'),
  workType: Joi.string().valid('digital', 'site'),
}).unknown(false);

export const createOtpSchema = verifyOtpSchema.keys({
  userData: registerSchema,
}).unknown(false);