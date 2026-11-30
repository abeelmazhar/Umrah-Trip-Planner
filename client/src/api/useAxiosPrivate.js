import { axiosPrivate, TOKEN_KEY } from './apiConstants';

let installed = false;

// Installed on the first call, not in an effect, so the first request already
// has the token header. This API has no refresh token: a rejected session ends.
function install() {
  if (installed) return;
  installed = true;

  axiosPrivate.interceptors.request.use((config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) config.headers.Authorization = `Bearer ${token}`;
    else delete config.headers.Authorization;
    return config;
  });

  axiosPrivate.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error?.response?.status;
      const hadToken = Boolean(localStorage.getItem(TOKEN_KEY));
      if (hadToken && (status === 401 || status === 403)) {
        localStorage.removeItem(TOKEN_KEY);
        if (window.location.pathname !== '/login') window.location.assign('/login');
      }
      return Promise.reject(error);
    },
  );
}

export default function useAxiosPrivate() {
  install();
  return axiosPrivate;
}
