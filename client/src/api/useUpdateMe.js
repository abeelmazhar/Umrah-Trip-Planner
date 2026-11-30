import { useMutation } from '@tanstack/react-query';
import { meUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { MeSchema } from './responseTypes/auth.types';

export default function useUpdateMe() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['updateMe'],
    mutationFn: (body) =>
      axiosPrivate.patch(meUrl, body).then((response) => readData(MeSchema, response.data)),
  });
}
