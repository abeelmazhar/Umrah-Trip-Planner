import axios from 'axios';
import { useMutation } from '@tanstack/react-query';
import { registerUrl } from './apiConstants';
import { readData } from '../utils/helpers';
import { AuthResponseSchema } from './responseTypes/auth.types';

export default function useRegisterUser() {
  return useMutation({
    mutationKey: ['registerUser'],
    mutationFn: ({ name, email, password }) =>
      axios
        .post(registerUrl, { name, email, password })
        .then((response) => readData(AuthResponseSchema, response.data)),
  });
}
