import { useMutation } from '@tanstack/react-query';
import { groupLocationUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useStopLocation() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['stopLocation'],
    mutationFn: (id) => axiosPrivate.delete(groupLocationUrl(id)),
  });
}
