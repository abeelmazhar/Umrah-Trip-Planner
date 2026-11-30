import { useMutation } from '@tanstack/react-query';
import { unsubscribeUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useUnsubscribePush() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['unsubscribePush'],
    mutationFn: (body) => axiosPrivate.post(unsubscribeUrl, body),
  });
}
