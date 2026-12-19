import Joi from 'joi';
import objectIdSchema from './id.schema.js';

export const createPaymentSchema = Joi.object({
  order: objectIdSchema.required(),
  amount: Joi.number().positive().precision(2).required().messages({
    'number.base': 'Amount must be a number',
    'number.positive': 'Payment amount must be greater than 0',
    'any.required': 'Payment amount is required',
  }),
  currency: Joi.string().length(3).uppercase().default('EGP'),
  type: Joi.string()
    .valid('deposit', 'withdrawal', 'payment', 'refund', 'earning', 'commission')
    .required(),
  gateway: Joi.string()
    .valid('stripe', 'paymob', 'paypal', 'vodafone_cash', 'fawry', 'wallet', 'card', 'admin_adjustment')
    .required(),
  status: Joi.string()
    .valid('pending', 'success', 'failed', 'refunded')
    .optional(),
});