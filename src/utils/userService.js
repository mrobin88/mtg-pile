import tokenService from './tokenService';
import { apiUrl } from './apiConfig';

function signup(user) {
  return fetch(apiUrl('/api/users/signup'), {
    method: 'POST',
    headers: new Headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(user),
  })
    .then((res) => {
      if (res.ok) return res.json();
      return res.json().then((err) => {
        throw new Error(err.message || 'Signup failed');
      });
    })
    .then(({ token }) => tokenService.setToken(token));
}

function getUser() {
  return tokenService.getUserFromToken();
}

function logout() {
  tokenService.removeToken();
}

function login(creds) {
  return fetch(apiUrl('/api/users/login'), {
    method: 'POST',
    headers: new Headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(creds),
  })
    .then((res) => {
      if (res.ok) return res.json();
      return res.json().then((err) => {
        throw new Error(err.message || 'Login failed');
      });
    })
    .then(({ token }) => tokenService.setToken(token));
}

const userService = {
  signup,
  getUser,
  logout,
  login,
};

export default userService;
