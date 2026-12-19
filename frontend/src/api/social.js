import { web } from "./http";

// Sign in with Google / Facebook: the provider's own window opens (Google lists the accounts of this browser,
// Facebook asks to continue with the account that is signed in), then the backend checks the token it gets.
// Their ids are not kept in the website: the backend serves them (GET /web/config).

let config;
export const socialConfig = () => (config ||= web.get("/config").then((r) => r.data.data).catch(() => ({})));

const loaded = {};
const loadScript = (id, src) => (loaded[id] ||= new Promise((resolve, reject) => {
  const s = document.createElement("script");
  s.src = src; s.async = true; s.onload = resolve;
  s.onerror = () => { delete loaded[id]; reject(new Error("errSocialLoad")); };
  document.head.appendChild(s);
}));

const GOOGLE_JS = "https://accounts.google.com/gsi/client";
const FACEBOOK_JS = "https://connect.facebook.net/en_US/sdk.js";

// Loaded when the login page opens, so the window can open the moment the button is pressed (browsers block late popups)
export const prepareSocial = async () => {
  const cfg = await socialConfig();
  if (cfg.googleClientId) loadScript("google", GOOGLE_JS).catch(() => {});
  if (cfg.facebookAppId) loadScript("facebook", FACEBOOK_JS).then(() => window.FB?.init({ appId: cfg.facebookAppId, cookie: true, xfbml: false, version: "v19.0" })).catch(() => {});
};

export const googleAccessToken = async (clientId) => {
  await loadScript("google", GOOGLE_JS);
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "openid email profile",
      prompt: "select_account", // always show the list of Google accounts
      callback: (r) => (r.access_token ? resolve(r.access_token) : reject(new Error(r.error === "access_denied" ? "errSocialCancel" : "errSocialLoad"))),
      // popup_closed = the person closed the window; popup_failed_to_open = the browser blocked it
      error_callback: (e) => reject(new Error(e?.type === "popup_failed_to_open" ? "errSocialLoad" : "errSocialCancel")),
    });
    client.requestAccessToken();
  });
};

export const facebookAccessToken = async (appId) => {
  await loadScript("facebook", FACEBOOK_JS);
  window.FB.init({ appId, cookie: true, xfbml: false, version: "v19.0" });
  return new Promise((resolve, reject) => {
    window.FB.login((r) => (r.authResponse?.accessToken ? resolve(r.authResponse.accessToken) : reject(new Error("errSocialCancel"))), { scope: "public_profile,email" });
  });
};
