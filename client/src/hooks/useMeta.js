import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';

// Options shared by many screens (transport prices, regions, currencies…). Loaded once per page load.
let cache = null;
let pending = null;

export default function useMeta() {
  const [data, setData] = useState(cache);
  const [error, setError] = useState('');
  useEffect(() => {
    if (cache) return undefined;
    pending = pending || api.get('/meta').then((response) => (cache = response.data));
    pending.then((value) => {
      setData(value);
      setError('');
    }).catch((err) => {
      pending = null;
      setError(errorMessage(err));
    });
    return undefined;
  }, []);
  return { data, error };
}
