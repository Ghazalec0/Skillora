import Joi from 'joi';

 export const createChatSchema = Joi.object({
  participants: Joi.array()
    .items(
      Joi.string().hex().length(24).required().messages({
        'string.length': 'Invalid participant ID format',
        'string.hex': 'Invalid participant ID format',
      })
    )
    .min(1) 
     .required()
    .messages({
      'array.min': 'Chat must have at least one participant',
      'array.base': 'Participants must be an array of IDs',
    }),

  orderId: Joi.string().hex().length(24).optional().messages({
    'string.length': 'Invalid order ID format',
    'string.hex': 'Invalid order ID format',
  }),
});

 