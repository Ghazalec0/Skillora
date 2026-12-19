 import environment  from "./environment.js"
export const HTTP_STATUS = Object.freeze({
     OK: 200,
    CREATED: 201,
    NO_CONTENT: 204,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    UNPROCESSABLE_ENTITY: 422,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_ERROR: 500,
    INTERNAL_SERVER_ERROR: 500,
});

 export const MODEL_OPTIONS= Object.freeze({
    timestamps:true,
    strict:true,
    strictQuery:true,
toJSON:{ virtuals:true},
toObject:{ virtuals:true}
 }) 

 export const TICKET_TYPES = Object.freeze(['support', 'dispute', 'cancellation', 'conference']);
 export const TICKET_STATUSES = Object.freeze(['open', 'in_progress', 'closed']);

 // Marketplace rules shared by the website (the same numbers are shown in the frontend)
 export const MARKETPLACE = Object.freeze({
  MIN_DEPOSIT_RATE: 0.25,
  DISPUTE_HOLD_DAYS: 7,
  COMMISSION_TIERS: Object.freeze([
    { below: 1000, rate: 0.2 },
    { below: 5000, rate: 0.15 },
    { below: Infinity, rate: 0.1 },
  ]),
});

  export const COOKIE_OPTIONS= Object.freeze({
     httpOnly:true,
     secure:environment.isProduction,
     sameSite:environment.isProduction?"none":"lax",
     maxAge:environment.auth.jwtRefreshExpDays * 24 * 60 * 60 * 1000,
     path:"/"
  })
  
   