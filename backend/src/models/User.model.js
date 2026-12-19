 
import mongoose from "mongoose";
import crypto from 'crypto';
import { argon2id, argon2Verify } from 'hash-wasm';
import validator from 'validator';
import { MODEL_OPTIONS } from "../config/constants.js"; 
import logger from '../utils/logger.util.js';

const userSchema = new mongoose.Schema(
  {
    // Text in both languages ({ ar: {...}, en: {...} }), see utils/i18n.util.js
    i18n: { type: mongoose.Schema.Types.Mixed },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: (v) => validator.isEmail(v),
        message: 'Please provide a valid email address',
      },
      index: true,
    },
    password: {
      type: String,
      required: function () {
        return !this.googleId && !this.faceId; 
      },
      select: false, 
      validate: {
        validator: function (value) {
          if (!value && (this.googleId || this.faceId)) return true;
          return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]{8,26}$/.test(value);
        },
        message: 'Password must be 8-26 characters and contain uppercase, lowercase, number, and special character.',
      },
    },
    googleId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true, 
      index: true,
    },
    faceId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true, 
      index: true,
    },
    avatar: {
      type: String,
      default: 'https://i.pinimg.com/736x/3f/94/70/3f9470b34a8e3f526dbdb022f9f19cf7.jpg',
      trim: true,
    },
    phone: {
      type: String,
     
      unique: true,
      sparse: true,
      validate: {
        validator: function (v) {
           return validator.isMobilePhone(v, 'any', { strictMode: false });
        },
        message: 'Please provide a valid phone number',
      },
    },
    bio: {
      type: String,
      default: "",
      maxlength: [500, 'Bio cannot exceed 500 characters'],
    },
  location: {
  type: {
    type: String,
    enum: ['Point'],
    default: 'Point',
  },
  coordinates: {
    type: [Number],
     // [longitude, latitude]
      
     default: [31.1900, 30.5600],
  },
  addressString: {
    type: String,
     
    default: '',
  },
},
    skills: {
      type: [String],
      default: [],
    },
    role: {
      type: String,
      enum: ["client", "provider", "admin"],
      default: "client",
      index: true,
    },
    walletBalance: {
      type: Number,
      default: 0,
      min: [0, 'Wallet balance cannot be negative'],
    },

    badges: {
      type: [String],
      default: [],
    },
    isEmailVerified: {
      type: Boolean,
      default: true,
    },
    
     
    
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Website profile
    city: { type: String, trim: true, maxlength: 40 },
    area: { type: String, trim: true, maxlength: 40 },
    workType: { type: String, enum: ['digital', 'site'] },

    // Talent (provider) onboarding: a provider must be approved by an admin before offering work
    talentStatus: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
      index: true,
    },
    trustScore: { type: Number, default: 50, min: 0, max: 100 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 0, min: 0 },

    // Block (ban): reversible, the account stays in the database but cannot log in
    blockedAt: {
      type: Date,
      default: null,
    },
    // A timed ban ends by itself on this date (null with blockedAt set = permanent)
    blockedUntil: {
      type: Date,
      default: null,
      index: true,
    },
    blockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    blockReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Block reason cannot exceed 500 characters'],
    },

    // Soft delete: the account is never removed from the database, it is only hidden and disabled
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  MODEL_OPTIONS
);

userSchema.pre("save", async function ( ) {
  if (!this.isModified("password") || !this.password) return ;
  try {
    this.password = await argon2id({ password: this.password, salt: crypto.randomBytes(16), parallelism: 1, iterations: 3, memorySize: 65536, hashLength: 32, outputType: 'encoded' });
    
  } catch (error) {
    logger.error({ message: 'Error hashing password in user model', error });
   }
});

userSchema.index({ location: '2dsphere' });
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await argon2Verify({ password: candidatePassword, hash: this.password });
};

userSchema.virtual('isBlocked').get(function () {
  return !this.isActive && !this.deletedAt && !!this.blockedAt;
});

userSchema.virtual('isDeleted').get(function () {
  return !!this.deletedAt;
});

userSchema.methods.block = function ({ adminId, reason, days = 0 } = {}) {
  this.isActive = false;
  this.blockedAt = new Date();
  this.blockedBy = adminId;
  this.blockReason = reason || undefined;
  this.blockedUntil = days > 0 ? new Date(Date.now() + days * 24 * 60 * 60 * 1000) : null;
};

userSchema.methods.unblock = function () {
  this.isActive = true;
  this.blockedAt = null;
  this.blockedBy = null;
  this.blockedUntil = null;
  this.blockReason = undefined;
};

// True when a timed ban has run out (the account can be opened again)
userSchema.methods.banExpired = function () {
  return !this.isActive && !this.deletedAt && !!this.blockedAt && !!this.blockedUntil && this.blockedUntil.getTime() <= Date.now();
};

userSchema.methods.banInfo = function () {
  if (!this.blockedAt || this.isActive) return null;
  return {
    reason: this.blockReason || '',
    at: this.blockedAt.getTime(),
    until: this.blockedUntil ? this.blockedUntil.getTime() : null,
    permanent: !this.blockedUntil,
  };
};

userSchema.methods.softDelete = function ({ adminId } = {}) {
  this.isActive = false;
  this.deletedAt = new Date();
  this.deletedBy = adminId;
};

userSchema.methods.restore = function () {
  this.deletedAt = null;
  this.deletedBy = null;
  // A restored account comes back active unless it was blocked before it was deleted
  this.isActive = !this.blockedAt;
};

export const User = mongoose.models.User || mongoose.model("User", userSchema);