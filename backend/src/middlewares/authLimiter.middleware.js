import { rateLimit, ipKeyGenerator, MemoryStore } from 'express-rate-limit';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 5, 
  message: {
    success: false,
    message: 'Too many attempts. Please try again in 15 minutes.',
  },
  standardHeaders: 'draft-7',
  legacyHeaders: false,
   store: new MemoryStore(),
  keyGenerator: (req, res) => {
    const ipKey = ipKeyGenerator(req, res);
    const email = req.body?.email || '';
    return email ? `${ipKey}-${email}` : ipKey;
  },
});