import Joi from 'joi';

 export const createDisputeSchema = Joi.object({
  orderId: Joi.string().hex().length(24).required().messages({
    'string.empty': 'Order ID is required',
    'string.length': 'Invalid Order ID format',
    'string.hex': 'Invalid Order ID format',
  }),
  respondentId: Joi.string().hex().length(24).required().messages({
    'string.empty': 'Respondent ID is required',
    'string.length': 'Invalid Respondent ID format',
    'string.hex': 'Invalid Respondent ID format',
  }),
  reason: Joi.string()
    .valid(
      'poor_quality',
      'non_delivery',
      'communication_failure',
      'unauthorized_charges',
      'scope_disagreement',
      'other'
    )
    .required()
    .messages({
      'any.only': 'Invalid dispute reason provided',
      'string.empty': 'Dispute reason is required',
    }),
  description: Joi.string().min(20).max(3000).required().messages({
    'string.min': 'Description must be at least 20 characters long',
    'string.max': 'Description cannot exceed 3000 characters',
    'string.empty': 'Detailed description is required',
  }),
});

 export const addEvidenceSchema = Joi.object({
  description: Joi.string().max(1000).required().messages({
    'string.max': 'Evidence description cannot exceed 1000 characters',
    'string.empty': 'Evidence description is required',
  }),
});

 export const sendDisputeMessageSchema = Joi.object({
  message: Joi.string().max(2000).required().messages({
    'string.max': 'Message cannot exceed 2000 characters',
    'string.empty': 'Message content cannot be empty',
  }),
});

 export const resolveDisputeSchema = Joi.object({
  resolutionStatus: Joi.string()
    .valid('resolved_favor_buyer', 'resolved_favor_provider', 'closed_by_agreement')
    .required()
    .messages({
      'any.only': 'Invalid resolution status',
      'string.empty': 'Resolution status is required',
    }),
  resolutionNote: Joi.string().max(2000).required().messages({
    'string.max': 'Resolution note cannot exceed 2000 characters',
    'string.empty': 'Resolution note is required',
  }),
});

 export const getDisputesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
  status: Joi.string()
    .valid('open', 'under_review', 'resolved_favor_buyer', 'resolved_favor_provider', 'closed_by_agreement')
    .optional(),
});