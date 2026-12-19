import { langMiddleware } from './utils/i18n.util.js'
import compression from 'compression'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import slowDown from 'express-slow-down'
import helmet from 'helmet'
import hpp from 'hpp'
import mongoSanitize from 'express-mongo-sanitize';
import morgan from 'morgan'

import environment from './config/environment.js'
import { corsOptions } from './config/corsOptions.js'
import { errorHandler, notFoundHandler } from './middlewares/index.middleware.js'

import router from './routes/index.route.js';

const app = express()

app.set('trust proxy', 1)

app.use(compression())

app.use(
  helmet({
    contentSecurityPolicy: true,
    crossOriginEmbedderPolicy: true,
  }),
)

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: environment.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: 429, error: 'Too many requests, please try again later.' },
  }),
)

app.use(
  slowDown({
    windowMs: 15 * 60 * 1000,
    delayAfter: 50,
    delayMs: (hits) => (hits - 50) * 100,
    maxDelayMs: 2000,
  }),
)

app.use(cors(corsOptions))

if (environment.isDevelopment) {
  app.use(morgan('dev'))
}

app.use(cookieParser(environment.cookieSecret || 'your-super-secret-cookie-key'))

// Posts can carry photos / videos as base64 (the website uploads them from the browser), so the body limit is higher
app.use(express.json({ limit: '40mb' }))
app.use(express.urlencoded({ extended: true, limit: '40mb' }))

app.use((req, _, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  if (req.query) mongoSanitize.sanitize(req.query);
  if (req.params) mongoSanitize.sanitize(req.params);

  next();
});

app.use(hpp())

// Health check: the hosting platform pings this to know the server is alive
app.get('/', (req, res) => res.status(200).json({ status: 'ok', service: 'Skillora API' }));
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

app.use('/api/v1', langMiddleware, router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;