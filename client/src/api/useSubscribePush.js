import { useMutation } from '@tanstack/react-query';
import { subscribeUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useSubscribePush() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['subscribePush'],
    mutationFn: (body) => axiosPrivate.post(subscribeUrl, body),
  });
}
