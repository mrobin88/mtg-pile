import { apiUrl } from './apiConfig';

function authHeaders() {
  return {
    'content-type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('token')}`,
  };
}

function create(pile) {
  return fetch(apiUrl('/api/pile/create'), {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(pile),
  }).then((res) => res.json());
}

function getAll() {
  return fetch(apiUrl('/api/pile'), {
    headers: authHeaders(),
  }).then((res) => res.json());
}

function deletePile(pileId) {
  return fetch(apiUrl(`/api/pile/${pileId}`), {
    method: 'DELETE',
    headers: authHeaders(),
  }).then((res) => res.json());
}

const pileService = {
  create,
  getAll,
  deletePile,
};

export default pileService;
