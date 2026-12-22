import Joi from 'joi';

// Validation for the website API. Messages that start with "err" / "need" are translation keys shown by the website.

const media = Joi.array()
  .items(
    Joi.object({
      kind: Joi.string().valid('image', 'video', 'file').required(),
      name: Joi.string().max(200).allow(''),
      url: Joi.string().required(),
    })
  )
  .max(4);

const id = Joi.string().hex().length(24);

export const serviceBodySchema = Joi.object({
  cat: Joi.string().trim().max(40).required(),
  en: Joi.string().trim().min(5).max(100).required(),
  ar: Joi.string().trim().max(100).allow(''),
  price: Joi.number().min(1).max(10000000).required(),
  desc: Joi.string().trim().max(5000).allow(''),
  media,
}).unknown(false);

export const jobBodySchema = Joi.object({
  title: Joi.string().trim().min(5).max(100).required(),
  desc: Joi.string().trim().min(20).max(5000).required(),
  cat: Joi.string().trim().max(40).required(),
  min: Joi.number().min(1).max(10000000).required(),
  max: Joi.number().min(Joi.ref('min')).max(10000000).required(),
  media,
}).unknown(false);

export const proposalBodySchema = Joi.object({
  price: Joi.number().min(1).max(10000000).required(),
  days: Joi.number().integer().min(1).max(365).required(),
  text: Joi.string().trim().min(20).max(3000).required().messages({ 'string.min': 'errCover', 'string.empty': 'errCover' }),
}).unknown(false);

export const orderBodySchema = Joi.object({
  service: id.required(),
  brief: Joi.string().trim().min(10).max(3000).required().messages({ 'string.min': 'errBrief', 'string.empty': 'errBrief' }),
}).unknown(false);

export const orderActionSchema = Joi.object({
  reason: Joi.string().trim().max(1000).allow(''),
}).unknown(false);

export const textBodySchema = Joi.object({
  text: Joi.string().trim().min(1).max(1000).required().messages({ 'string.empty': 'needText' }),
}).unknown(false);

export const payBodySchema = Joi.object({
  orderId: id,
  jobId: id,
  amount: Joi.number().positive().required(),
  method: Joi.string().valid('card', 'wallet', 'stripe', 'paypal'),
  phone: Joi.string().pattern(/^01[0125]\d{8}$/),
}).or('orderId', 'jobId').unknown(false);

export const confirmPaymentSchema = Joi.object({
  paymentId: id.required(),
  cancelled: Joi.boolean(),
  // what Paymob adds to the address when it sends the person back (only strings, checked with the HMAC)
  paymob: Joi.object().pattern(Joi.string().max(60), Joi.string().allow('').max(300)).max(40),
}).unknown(false);

export const reasonBodySchema = Joi.object({
  reason: Joi.string().trim().min(10).max(1000).required().messages({ 'string.min': 'needReason', 'string.empty': 'needReason' }),
}).unknown(false);

export const decisionBodySchema = Joi.object({
  decision: Joi.string().valid('release', 'refund', 'split').required(),
}).unknown(false);

export const rateBodySchema = Joi.object({
  ref: Joi.string().pattern(/^(job|order):[a-f0-9]{24}$/).required(),
  rating: Joi.number().integer().min(1).max(5).required().messages({ 'number.min': 'errRange', 'number.max': 'errRange' }),
  text: Joi.string().trim().max(1000).allow(''),
}).unknown(false);

export const ticketBodySchema = Joi.object({
  type: Joi.string().valid('support', 'conference').required(),
  subject: Joi.string().trim().min(3).max(120).required(),
  text: Joi.string().trim().min(3).max(1000).required(),
  ref: Joi.string().pattern(/^(job|order):[a-f0-9]{24}$/).allow(''),
}).unknown(false);

export const ticketStatusSchema = Joi.object({
  status: Joi.string().valid('open', 'in_progress', 'closed').required(),
}).unknown(false);

export const applicationBodySchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  phone: Joi.string().pattern(/^01[0125]\d{8}$/).required(),
  job: Joi.string().trim().max(40).required(),
  other: Joi.string().trim().max(80).allow(''),
  bio: Joi.string().trim().min(20).max(500).required(),
  selfie: Joi.object({ name: Joi.string().max(200).allow(''), url: Joi.string().required() }).required(),
  extra: Joi.array().items(Joi.object({ name: Joi.string().max(200).allow(''), url: Joi.string().required() })).max(3),
}).unknown(false);

export const applicationReviewSchema = Joi.object({
  status: Joi.string().valid('approved', 'rejected').required(),
  reason: Joi.string().trim().max(500).allow(''),
}).unknown(false);

export const banBodySchema = Joi.object({
  reason: Joi.string().trim().min(5).max(500).required().messages({ 'string.min': 'needReason', 'string.empty': 'needReason' }),
  days: Joi.number().integer().min(0).max(3650).default(0),
}).unknown(false);

export const roleBodySchema = Joi.object({ role: Joi.string().valid('admin', 'talent', 'client').required() }).unknown(false);

export const emailBodySchema = Joi.object({
  subject: Joi.string().trim().min(3).max(120).required().messages({ 'string.min': 'needSubject', 'string.empty': 'needSubject' }),
  message: Joi.string().trim().min(5).max(3000).required().messages({ 'string.min': 'needMessage', 'string.empty': 'needMessage' }),
}).unknown(false);

export const profileBodySchema = Joi.object({
  name: Joi.string().trim().min(2).max(100),
  bio: Joi.string().trim().max(500).allow(''),
  city: Joi.string().trim().max(40).allow(''),
  area: Joi.string().trim().max(40).allow(''),
  workType: Joi.string().valid('digital', 'site'),
  avatar: Joi.string().allow(''),
}).unknown(false);

export const matchBodySchema = Joi.object({
  text: Joi.string().trim().min(3).max(1000).required(),
}).unknown(false);

export const advisorBodySchema = Joi.object({
  messages: Joi.array()
    .items(Joi.object({ role: Joi.string().valid('user', 'assistant').required(), content: Joi.string().trim().min(1).max(2000).required() }))
    .min(1).max(30).required(),
  chatId: Joi.string().hex().length(24),
}).unknown(false);

export const translateBodySchema = Joi.object({
  text: Joi.string().trim().min(1).max(5000).required(),
}).unknown(false);

export const categoryBodySchema = Joi.object({
  key: Joi.string().trim().lowercase().pattern(/^[a-z][a-z0-9-]{1,30}$/).required(),
  en: Joi.string().trim().min(2).max(60).required(),
  ar: Joi.string().trim().min(2).max(60).required(),
  icon: Joi.string().trim().max(8).allow("").default(""),
}).unknown(false);
