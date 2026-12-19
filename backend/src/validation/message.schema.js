import Joi from 'joi';

 const fileValidationSchema = Joi.object({
  url: Joi.string().uri().required().messages({
    'string.empty': 'File URL is required',
    'string.uri': 'Invalid file URL format',
  }),
  public_id: Joi.string().required().messages({
    'string.empty': 'File public_id is required',
  }),
  fileType: Joi.string().valid('image', 'document', 'audio').default('image'),
  fileName: Joi.string().optional(),
  fileSize: Joi.number().positive().optional(),
});

 export const sendMessageSchema = Joi.object({
  chatId: Joi.string().hex().length(24).required().messages({
    'string.empty': 'Chat ID is required',
    'string.length': 'Invalid Chat ID format',
    'string.hex': 'Invalid Chat ID format',
  }),
  messageType: Joi.string().valid('text', 'media', 'system', 'offer').default('text'),
  content: Joi.string().trim().max(3000).allow('').optional().messages({
    'string.max': 'Message cannot exceed 3000 characters',
  }),
  files: Joi.array().items(fileValidationSchema).optional().default([]),
}).custom((value, helpers) => {
  const hasContent = value.content && value.content.trim() !== '';
  const hasFiles = value.files && value.files.length > 0;

  if (!hasContent && !hasFiles) {
    return helpers.message('Message must contain either text content or files/attachments');
  }
  return value;
});

 export const getMessagesQuerySchema = Joi.object({
  cursor: Joi.string().hex().length(24).optional().messages({
    'string.length': 'Invalid cursor ID format',
    'string.hex': 'Invalid cursor ID format',
  }),
  limit: Joi.number().integer().min(1).max(100).default(50),
});