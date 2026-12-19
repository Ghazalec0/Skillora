import Joi from 'joi';

 export const createTicketSchema = Joi.object({
  type: Joi.string().valid('support', 'dispute', 'cancellation').default('support').messages({
    'any.only': 'Invalid ticket type provided',
    'string.empty': 'Ticket type is required',
  }),
  orderId: Joi.string().hex().length(24).messages({
    'string.empty': 'Order ID cannot be empty',
    'string.length': 'Invalid Order ID format',
    'string.hex': 'Invalid Order ID format',
  }),
  subject: Joi.string().trim().min(3).max(120).required().messages({
    'string.min': 'Subject must be at least 3 characters long',
    'string.max': 'Subject cannot exceed 120 characters',
    'string.empty': 'Subject is required',
    'any.required': 'Subject is required',
  }),
  message: Joi.string().trim().min(3).max(1000).required().messages({
    'string.min': 'Message must be at least 3 characters long',
    'string.max': 'Message cannot exceed 1000 characters',
    'string.empty': 'Message content cannot be empty',
    'any.required': 'Message content is required',
  }),
}).unknown(false);

 export const sendTicketMessageSchema = Joi.object({
  message: Joi.string().trim().min(1).max(1000).required().messages({
    'string.max': 'Message cannot exceed 1000 characters',
    'string.empty': 'Message content cannot be empty',
    'any.required': 'Message content is required',
  }),
}).unknown(false);

 export const updateTicketStatusSchema = Joi.object({
  status: Joi.string().valid('open', 'in_progress', 'closed').required().messages({
    'any.only': 'Invalid ticket status',
    'string.empty': 'Ticket status is required',
    'any.required': 'Ticket status is required',
  }),
}).unknown(false);

 export const resolveCancellationSchema = Joi.object({
  note: Joi.string().trim().max(500).allow('').messages({
    'string.max': 'Resolution note cannot exceed 500 characters',
  }),
}).unknown(false);

 export const getTicketsQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100),
  lastId: Joi.string().hex().length(24),
  search: Joi.string().trim().max(50).allow(''),
  status: Joi.string().valid('open', 'in_progress', 'closed'),
  type: Joi.string().valid('support', 'dispute', 'cancellation'),
  user: Joi.string().hex().length(24),
  order: Joi.string().hex().length(24),
}).unknown(false);
