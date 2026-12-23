 import  dotenv from "dotenv"
dotenv.config()
  const environment= {
   port:Number(process.env.PORT||5000) ,
devAllowedOrigins: process.env.DEV_ALLOWED_ORIGINS?process.env.DEV_ALLOWED_ORIGINS.split(","):["http://localhost:3000", "http://localhost:5173"],
prodAllowedOrigins: process.env.PROD_ALLOWED_ORIGINS?process.env.PROD_ALLOWED_ORIGINS.split(","):[],
nodeEnv:process.env.NODE_ENV||'development',
host:process.env.HOST||'localhost',
logLevel:process.env.LOG_LEVEL||'debug',
mongodbUrl:process.env.MONGODB_URI  ,
redisUrl:process.env.REDIS_URL ,
encryptionKey: process.env.ENCRYPTION_KEY||'mahara_pro_32_chars_key_12345678',
auth:{
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
    jwtAccessExp: process.env.JWT_ACCESS_EXP || '15m',
    jwtRefreshSecret: process.env.JWT_SECRET_REFRESH,
    jwtRefreshExpDays: Number(process.env.JWT_REFRESH_EXP_DAYS )  || 7 ,  
}
,
   corsMaxAge:parseInt(process.env.CORS_MAX_AGE,10)||86400 ,

  // Sandbox payments: the website payment succeeds immediately without a real gateway (only with PAYMENTS_SANDBOX=true)
  paymentsSandbox: process.env.PAYMENTS_SANDBOX === 'true', paypalSandbox: process.env.PAYPAL_SANDBOX === 'true' || process.env.NODE_ENV !== 'production', // only when explicitly asked: otherwise every payment goes to the real gateway page
  // PayPal does not take Egyptian pounds, so its amount is converted to US dollars with this (approximate) rate
  egpPerUsd: Number(process.env.PAYMENT_EGP_PER_USD) || 50,
  // Hours the client has to confirm a delivery before the money is released automatically
  autoReleaseHours: process.env.AUTO_RELEASE_HOURS ? Number(process.env.AUTO_RELEASE_HOURS) : 48,
  // Requests allowed per IP every 15 minutes (the website sends many small requests)
  rateLimitMax: process.env.RATE_LIMIT_MAX ? Number(process.env.RATE_LIMIT_MAX) : (process.env.NODE_ENV === 'production' ? 300 : 2000),
  // Optional AI translation for posts (Anthropic API). Without a key the translate endpoint answers { text: null }.
  translation: {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.TRANSLATE_MODEL || 'claude-haiku-5-5',
  },
  // Skillora Advisor (AI chat). Put ONE of the keys; ADVISOR_PROVIDER (anthropic | openai | gemini) picks one when several are set.
  advisor: {
    provider: process.env.ADVISOR_PROVIDER?.toLowerCase(),
    anthropicKey: process.env.ANTHROPIC_API_KEY,
    anthropicModel: process.env.ADVISOR_ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    openaiKey: process.env.OPENAI_API_KEY,
    openaiModel: process.env.ADVISOR_OPENAI_MODEL || 'gpt-4o-mini',
    geminiKey: process.env.GEMINI_API_KEY,
    geminiModel: process.env.ADVISOR_GEMINI_MODEL || 'gemini-3.5-flash-lite',
  },
  // Administrative fee kept by the platform when a cancellation ticket is approved (0.10 = 10%)
  cancellationFeeRate: process.env.CANCELLATION_FEE_RATE ? Number(process.env.CANCELLATION_FEE_RATE) : 0.1,
   
  OTP_TTL:parseInt(process.env.OTP_TTL,10) || 300,
  brevo: {
    brevoApiKey: process.env.BREVO_API_KEY,
    senderName: process.env.BREVO_SENDER_NAME,
    senderEmail: process.env.BREVO_SENDER_EMAIL,
  },

  cloudinary: {
    cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME,
    cloudinaryApiKey: process.env.CLOUDINARY_API_KEY,
    cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  facebook: {
    appId: process.env.FACEBOOK_APP_ID,
    appSecret: process.env.FACEBOOK_APP_SECRET,
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  },
 
paypal:{
clientId  : process.env.PAYPAL_CLIENT_ID,
 clientSecret  :process.env.PAYPAL_CLIENT_SECRET
},
stripe:{
SECRET_KEY : process.env.STRIPE_SECRET_KEY,
WEBHOOK_SECRET :process.env.STRIPE_WEBHOOK_SECRET,
 
},
paymob:{
API_KEY : process.env.PAYMOB_API_KEY,
INTEGRATION_ID_CARD :process.env.PAYMOB_INTEGRATION_ID_CARD,
INTEGRATION_ID_WALLET  :process.env.PAYMOB_INTEGRATION_ID_WALLET,

INTEGRATION_ID_FAWRY : process.env.PAYMOB_INTEGRATION_ID_FAWRY,
INTEGRATION_ID_CASH:process.env.PAYMOB_INTEGRATION_ID_CASH,
 IFRAME_ID: process.env.PAYMOB_IFRAME_ID,
 HMAC_SECRET :process.env.PAYMOB_HMAC_SECRET,

},



} 


environment.isProduction = environment.nodeEnv === 'production'
environment.isDevelopment = environment.nodeEnv === 'development'
Object.freeze(environment)
 export default   environment