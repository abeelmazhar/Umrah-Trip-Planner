import axios from 'axios';
import { useMutation } from '@tanstack/react-query';
import { loginUrl } from './apiConstants';
import { readData } from '../utils/helpers';
import { AuthResponseSchema } from './responseTypes/auth.types';

// Public call: there is no access token yet, so this does not use axiosPrivate.
export default function useLoginUser() {
  return useMutation({
    mutationKey: ['loginUser'],
    mutationFn: ({ email, password }) =>
      axios.post(loginUrl, { email, password }).then((response) => readData(AuthResponseSchema, response.data)),
  });
}
