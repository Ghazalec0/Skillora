import axios from "axios";

// Two clients talk to the backend (same server, two prefixes):
//   http -> /api/v1        authentication (login, register, OTP, refresh ...)
//   web  -> /api/v1/web    everything the pages show (services, jobs, orders, tickets ...)
//
// The access token (JWT) lives in memory only. The refresh token is an HttpOnly cookie that the browser sends by itself,
// so after a page reload the first request asks /auth/refresh for a fresh access token.

const BASE = import.meta.env.VITE_API_URL || "/api/v1";

let accessToken = null;
export const setAccessToken = (token) => { accessToken = token || null; };
export const getAccessToken = () => accessToken;

const make = (baseURL) => axios.create({ baseURL, withCredentials: true, timeout: 60000 });
const http = make(BASE);
export const web = make(`${BASE}/web`);

// Every request tells the server which language the page is in, so titles, names and texts come back in that language
const pageLang = () => { try { return JSON.parse(localStorage.getItem("lang")) === "ar" ? "ar" : "en"; } catch { return "en"; } };
[http, web].forEach((client) => client.interceptors.request.use((config) => { config.headers["Accept-Language"] = pageLang(); return config; }));

// One refresh at a time: requests that fail together wait for the same answer
let refreshing = null;
export const refreshAccessToken = () => {
  if (!refreshing) {
    refreshing = axios
      .post(`${BASE}/auth/refresh`, null, { withCredentials: true })
      .then((r) => { setAccessToken(r.data.data.accessToken); return accessToken; })
      .catch((e) => { setAccessToken(null); throw e; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
};

// English messages the backend may send -> translation keys
const KNOWN = [
  [/in progress, please wait|^errBusy$/i, "errBusy"],
  [/too many attempts/i, "errLock"],
  [/already exists/i, "errExists"],
  [/otp expired|not found.*otp|expired or not found/i, "errOtpExpired"],
  [/maximum attempts/i, "errTries"],
  [/invalid otp|invalid or expired otp/i, "errCode"],
  [/failed to send email/i, "errEmailSend"],
  [/email permission is required/i, "errSocialEmail"],
  [/failed to authenticate with (google|facebook)|invalid (google|facebook) token|token is required/i, "errSocialAuth"],
  [/account has been deleted/i, "errDeleted"],
  [/account has been blocked/i, "errBlocked"],
  [/timed? ?out|timeout|ECONN|redis|ETIMEDOUT/i, "errServer"],
];
const isKey = (m) => /^[a-z][A-Za-z0-9]*$/.test(m);
const errorKey = (response, error) => {
  const message = response?.data?.message;
  if (!response) return error.code === "ECONNABORTED" ? "errServer" : "errNetwork"; // no answer at all
  if (message) {
    const hit = KNOWN.find(([re]) => re.test(message));
    if (hit) return hit[1];
    if (isKey(message)) return message; // already a translation key (errPerm, errAmount ...)
  }
  if (response.status >= 500) return "errServer";
  return message || "errGeneric";
};

const AUTH_PATHS = ["/auth/login", "/auth/refresh", "/auth/register", "/auth/forgotpassword", "/auth/googlelogin"];

[http, web].forEach((client) => {
  client.interceptors.request.use((config) => {
    if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const { config, response } = error;
      const isAuthCall = AUTH_PATHS.some((p) => config?.url?.startsWith(p));

      // An expired access token is renewed once and the request is repeated
      if (response?.status === 401 && config && !config._retry && !isAuthCall) {
        config._retry = true;
        try {
          await refreshAccessToken();
          config.headers.Authorization = `Bearer ${accessToken}`;
          return client(config);
        } catch {
          window.dispatchEvent(new Event("sk:session-ended"));
        }
      }

      // The backend answers with a translation key (errPerm, errAmount ...) or a plain English message: the pages show t(message).
      // Known English messages become translation keys, so an Arabic page never shows an English error.
      error.message = errorKey(response, error);
      error.code = response?.data?.code;
      return Promise.reject(error);
    },
  );
});

export default http;
