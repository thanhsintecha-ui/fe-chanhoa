const ACCESS_TOKEN_KEY = "mtc_access_token";
const REFRESH_TOKEN_KEY = "mtc_refresh_token";

export const AUTH_SESSION_CHANGED_EVENT = "mtc:auth-session-changed";

let sessionVersion = 0;

function notifySessionChanged(): void {
  sessionVersion += 1;

  window.dispatchEvent(new Event(AUTH_SESSION_CHANGED_EVENT));
}

export const authStorage = {
  getAccessToken: (): string | null => {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  },

  getRefreshToken: (): string | null => {
    return sessionStorage.getItem(REFRESH_TOKEN_KEY);
  },

  getSessionVersion: (): number => {
    return sessionVersion;
  },

  setTokens: (
    accessToken: string,
    refreshToken: string,
    notify = true,
  ): void => {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);

    if (notify) {
      notifySessionChanged();
    }
  },

  clearTokens: (): void => {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);

    notifySessionChanged();
  },

  isAuthenticated: (): boolean => {
    return Boolean(authStorage.getAccessToken());
  },
};
