 

import AsyncHandler from 'express-async-handler'
import { OAuth2Client } from 'google-auth-library'
import { COOKIE_OPTIONS, HTTP_STATUS, environment } from '../config/index.config.js'
import { User } from '../models/User.model.js';
import { liftExpiredBan } from '../utils/account.util.js';
import {
  generateTokens,
  getAllSessions,
  refreshTokens,
  revokeRefreshToken,
  revokeSpecificSession,
  revokeUserSessions,
} from '../redis/jwtService.js'
import { generateSecureOtp, saveOtp, verifyOtp } from '../redis/otpService.js'
import { passwordOtpHtml, registerOtpHtml, AppError, ApiResponse } from '../utils/index.util.js'
import { deliverEmail } from './../queue/email.queue.js';
import axios from 'axios';
import crypto from 'crypto';
import logger from '../utils/logger.util.js';

// A blocked or deleted account can never start a session
const assertAccountActive = (user) => {
  if (user.deletedAt) {
    throw new AppError('This account has been deleted.', HTTP_STATUS.FORBIDDEN);
  }
  if (user.isActive === false) {
    throw new AppError('Your account has been blocked. Please contact support.', HTTP_STATUS.FORBIDDEN);
  }
};

// Same answer as the password login: the website shows the reason and the length of the ban
const sendBanIfBlocked = async (user, res) => {
  await liftExpiredBan(user);
  if (user.isActive === false && !user.deletedAt) {
    res.status(HTTP_STATUS.FORBIDDEN).send({
      success: false,
      message: 'Your account has been blocked. Please contact support.',
      code: 'ACCOUNT_BANNED',
      ban: user.banInfo(),
    });
    return true;
  }
  return false;
};

  //------- 1-register --------------

 export const register = AsyncHandler(async (req, res) => {
  const { name, email, password, role, workType } = req.body;

  const exists = await User.findOne({ email }).lean().exec();
  if (exists) {
    return res.status(HTTP_STATUS.CONFLICT).send(ApiResponse('User already exists.'));
  }

  const otp = generateSecureOtp();
  await saveOtp({ email, otp, userData: { name, email, password, role, workType } });

  await deliverEmail({
    to: email,
    subject: 'Verify Your Email - Skillora',
    html: String(registerOtpHtml(otp)),
  });
 
 
  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Verification OTP has been sent to your email. Please verify to complete registration.' )
  );
});

//------ 2-verify email with otp ------------
 export const verifyRegisterOtp = AsyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  const ip = req.ip;
  const userAgent = req.headers['user-agent'];

  const userData = await verifyOtp({ email, otp });

  if (!userData) {
    throw new AppError('Invalid or expired OTP.', HTTP_STATUS.BAD_REQUEST);
  }

 const user = new User({
    name: userData.name,
    email: userData.email,
    password: userData.password,
    role: userData.role === 'provider' ? 'provider' : 'client',
    workType: userData.workType,
    isEmailVerified: true,
     location: {
      type: 'Point',
      coordinates: [31.1900, 30.5600],  
      addressString: 'Default Address',  
    },
  });
  await user.save();
 
  const { accessToken, refreshToken } = await generateTokens({
    userId: user._id.toString(),
    userRole: user.role,
    ip,
    userAgent,
  });

  res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS);

  res.status(HTTP_STATUS.CREATED).send(
    ApiResponse('Account created successfully.', {
      accessToken,
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
    }),
  );
});
//------ 3-google login ------------

 const googleClient = new OAuth2Client(environment.google.clientId)

export const googleLogin = AsyncHandler(async (req, res) => {
  const ip = req.ip;
  const userAgent = req.headers['user-agent'];

  let email, name, googleId;

  if (environment.isDevelopment && req.body.bypassGoogle) {
    email = req.body.email;
    name = req.body.name || 'Test User';
    googleId = req.body.googleId || 'mock_google_id_123';
  } else {
    const { idToken, accessToken: googleAccessToken } = req.body;

    if (googleAccessToken) {
      // The website opens Google's account chooser and gets an access token: it must belong to OUR app and the e-mail must be verified
      try {
        const { data: info } = await axios.get('https://oauth2.googleapis.com/tokeninfo', { params: { access_token: googleAccessToken } });
        if (info.aud !== environment.google.clientId) throw new Error('wrong audience');

        const { data: profile } = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${googleAccessToken}` },
        });
        if (!profile.email || !profile.email_verified) throw new Error('unverified e-mail');

        email = profile.email.toLowerCase();
        name = profile.name;
        googleId = profile.sub;
      } catch {
        throw new AppError('Failed to authenticate with Google', HTTP_STATUS.UNAUTHORIZED);
      }
    } else if (idToken) {
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: environment.google.clientId,
      });

      const payload = ticket.getPayload();
      email = payload.email;
      name = payload.name;
      googleId = payload.sub;
    } else {
      throw new AppError('Google token is required', HTTP_STATUS.BAD_REQUEST);
    }
  }

  let user = await User.findOne({ email });
  if (user) {
    if (await sendBanIfBlocked(user, res)) return;
    assertAccountActive(user);
  }
  if (!user) {
    user = new User({
      name: name || 'Google User',
      email,
      googleId,
      isEmailVerified: true,
    });
    await user.save({ validateBeforeSave: false });
  } else if (!user.googleId) {
    user.googleId = googleId;
    user.isEmailVerified = true;
    if (!user.name && name) user.name = name;
    await user.save({ validateBeforeSave: false });
  }

  const { accessToken, refreshToken } = await generateTokens({
    userId: user._id.toString(),
    userRole: user.role,
    ip,
    userAgent,
  });

  res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Google authentication successful.', {
      accessToken,
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
    }),
  );
});

//------ 4-  login ------------
export const login = AsyncHandler(async (req, res) => {
  const { email, password } = req.body
  const ip = req.ip
  const userAgent = req.headers['user-agent']
  const user = await User.findOne({ email }).select('+password').exec()

  if (!user)
    throw new AppError(
      'Unable to log in. The email or password is incorrect.',
      HTTP_STATUS.UNAUTHORIZED,
    )

  const isValid = await user.comparePassword(password)
  if (!isValid)
    throw new AppError(
      'Unable to log in. The email or password is incorrect.',
      HTTP_STATUS.UNAUTHORIZED,
    )

  // A timed ban that has run out opens the account again
  await liftExpiredBan(user)

  if (user.isActive === false && !user.deletedAt) {
    return res.status(HTTP_STATUS.FORBIDDEN).send({
      success: false,
      message: 'Your account has been blocked. Please contact support.',
      code: 'ACCOUNT_BANNED',
      ban: user.banInfo(),
    })
  }
  assertAccountActive(user)

  const { accessToken, refreshToken } = await generateTokens({
    userId: user._id.toString(),
    userRole: user.role,
    ip,
    userAgent,
  })

  res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS)

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Logged in successfully.', {
      accessToken,
    }),
  )
})

//------ 5-face login ------------
  

// ============ Helpers ============

const getMockFacebookUser = (body) => ({
  email: body.email,
  name: body.name || 'Facebook Test User',
  faceId: body.faceId || 'mock_facebook_id_123',
});

const getFacebookProfile = async (fbAccessToken) => {
  const params = {
    fields: 'id,name,email',
    access_token: fbAccessToken,
  };

  if (environment.facebook.appSecret) {
    params.appsecret_proof = crypto
      .createHmac('sha256', environment.facebook.appSecret)
      .update(fbAccessToken)
      .digest('hex');
  }

  try {
    const { data: payload } = await axios.get(
      'https://graph.facebook.com/v19.0/me',
      { params, timeout: 8000 }
    );

    if (!payload?.id) {
      throw new AppError('Invalid Facebook token', HTTP_STATUS.UNAUTHORIZED);
    }

    if (!payload.email) {
      throw new AppError(
        'Email permission is required from Facebook',
        HTTP_STATUS.BAD_REQUEST
      );
    }

    return {
      faceId: payload.id,
      email: payload.email,
      name: payload.name,
    };
  } catch (error) {
    logger.error({
      message: 'Facebook auth failed',
      fbError: error.response?.data || error.message,
    });
    throw new AppError(
      'Failed to authenticate with Facebook',
      HTTP_STATUS.UNAUTHORIZED
    );
  }
};

const findOrCreateFacebookUser = async ({ email, name, faceId }) => {
  let user = await User.findOne({ email });

  if (user) {
    assertAccountActive(user);
    if (!user.faceId) {
      user.faceId = faceId;
      user.isEmailVerified = true;
      if (!user.name && name) user.name = name;
      await user.save({ validateBeforeSave: false });
    }
    return user;
  }

  user = new User({
    name: name || 'Facebook User',
    email,
    faceId,
    isEmailVerified: true,
  });

  await user.save({ validateBeforeSave: false });
  return user;
};

// ============ Main Controller ============

export const facebookLogin = AsyncHandler(async (req, res) => {
  const { ip, headers } = req;
  const userAgent = headers['user-agent'];

  // 1. Get Facebook identity
  let facebookUser;

  if (environment.isDevelopment && req.body.bypassFacebook) {
    facebookUser = getMockFacebookUser(req.body);
  } else {
    const { accessToken: fbAccessToken } = req.body;

    if (!fbAccessToken) {
      throw new AppError(
        'Facebook access token is required',
        HTTP_STATUS.BAD_REQUEST
      );
    }

    facebookUser = await getFacebookProfile(fbAccessToken);
  }

  // 2. Find or create user
  const user = await findOrCreateFacebookUser(facebookUser);

  if (await sendBanIfBlocked(user, res)) return;

  // 3. Generate tokens & respond
  const { accessToken, refreshToken } = await generateTokens({
    userId: user._id.toString(),
    userRole: user.role,
    ip,
    userAgent,
  });

  res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS);

  return res.status(HTTP_STATUS.OK).send(
    ApiResponse('Facebook authentication successful.', {
      accessToken,
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
    })
  );
});
//------ 6-forgotPassword ------------
 


 export const forgotPassword = AsyncHandler(async (req, res) => {
  const { email } = req.body
const exists = await User.findOne({ email }).lean().exec()
  const otp = generateSecureOtp()
const successResponse = ApiResponse(
    'If an account exists, a password reset code has been sent to the email address provided.' )
  if (exists) {
    await saveOtp({ email, otp })

    await deliverEmail({
      to: email,
      subject: 'Reset Your Password - Skillora',
      html: String(passwordOtpHtml(otp)),
    })
  }

  return res.status(HTTP_STATUS.OK).send(successResponse  )
})
//------ 7-verifyForgotPasswordOtp ------------

 export const verifyForgotPasswordOtp = AsyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body
  const ip = req.ip
  const userAgent = req.headers['user-agent']

  await verifyOtp({ email, otp })

  const user = await User.findOne({ email }).exec()
  if (!user) {
    throw new AppError('User not found.', HTTP_STATUS.NOT_FOUND)
  }
  assertAccountActive(user)

  user.password = newPassword
  await user.save({ validateBeforeSave: false });
  await revokeUserSessions(user._id)

  const { accessToken, refreshToken } = await generateTokens({
    userId: user._id.toString(),
    userRole: user.role,
    ip,
    userAgent,
  })

  res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS)

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Password reset successfully.', {
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      accessToken,
    }),
  )
})

// ------8-changePassword ------------
 
//in setting
 export const changePassword = AsyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!req.user || !req.user._id) {
  throw new AppError('Not authorized, please login first.', HTTP_STATUS.UNAUTHORIZED);
}
   const userId = req.user._id;

  const user = await User.findById(userId).select('+password').exec();
  if (!user) {
    throw new AppError('User not found.', HTTP_STATUS.NOT_FOUND);
  }

  const isPasswordValid = await user.comparePassword(currentPassword);
  if (!isPasswordValid) {
    throw new AppError('Current password is incorrect.', HTTP_STATUS.UNAUTHORIZED);
  }

  user.password = newPassword;
  await user.save();
  await revokeUserSessions(userId);

  return res.status(HTTP_STATUS.OK).send(
    ApiResponse('Password changed successfully. Please log in again.')
  );
});

// ------9-logout ------------
export const logout = AsyncHandler(async (req, res) => {
  const refreshToken = req.cookies.refreshToken
  const userId = req.user._id
  if (!refreshToken) {
    return res
      .status(HTTP_STATUS.BAD_REQUEST)
      .send(ApiResponse('Already logged out or session does not exist.'));
  }

  await revokeRefreshToken(userId, req.user.sessionId)
  res.clearCookie('refreshToken', COOKIE_OPTIONS)

  res.status(HTTP_STATUS.OK).send(ApiResponse('Logged out successfully.'))
})

// ------10 logoutAll ------------
export const logoutAll = AsyncHandler(async (req, res) => {
  const userId = req.user._id

  await revokeUserSessions(userId)
  res.clearCookie('refreshToken', COOKIE_OPTIONS)

  res.status(HTTP_STATUS.OK).send(ApiResponse('Logged out from all devices successfully.'))
})

//  ------11 refresh------------
export const refresh = AsyncHandler(async (req, res) => {
  const { refreshToken } = req.cookies || {}

  if (!refreshToken) {
    return res
      .status(HTTP_STATUS.UNAUTHORIZED)
      .send(ApiResponse('Refresh token not found. Please log in again.'))
  }
  const currentIp = req.ip
  const currentUserAgent = req.headers['user-agent']

  const { accessToken: newAccessToken, refreshToken: newRefreshToken } = await refreshTokens({
    incomingRefreshToken: refreshToken,
    currentIp,
    currentUserAgent,
  })

  res.cookie('refreshToken', newRefreshToken, COOKIE_OPTIONS)

  return res
    .status(HTTP_STATUS.OK)
    .send(ApiResponse('Token refreshed successfully.', { accessToken: newAccessToken }))
})

//  ------12 getSessions------------
export const getSessions = AsyncHandler(async (req, res) => {
  const userId = req.user._id
  const sessions = await getAllSessions(userId)

  if (!sessions || sessions.length === 0) {
    return res.status(HTTP_STATUS.NOT_FOUND).send(ApiResponse('No active sessions found.'))
  }
  return res
    .status(HTTP_STATUS.OK)
    .send(ApiResponse('Active sessions retrieved successfully.', sessions))
})

//  ------13 deleteSession------------
export const deleteSession = AsyncHandler(async (req, res) => {
  const userId = req.user._id
  const { sessionId } = req.params

  if (!userId || !sessionId) {
    return res
      .status(HTTP_STATUS.BAD_REQUEST)
      .send(ApiResponse('User ID and Session ID are required.'))
  }

  const isRevoked = await revokeSpecificSession(userId, sessionId)

  if (!isRevoked) {
    return res
      .status(HTTP_STATUS.NOT_FOUND)
      .send(ApiResponse('Session not found or already revoked.'))
  }

  return res.status(HTTP_STATUS.OK).send(ApiResponse('Session revoked successfully.'))
})