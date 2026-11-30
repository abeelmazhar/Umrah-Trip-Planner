import { useMutation } from '@tanstack/react-query';
import { groupLocationUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { LocationShareSchema } from './responseTypes/group.types';

export default function useShareLocation() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['shareLocation'],
    mutationFn: ({ id, body }) =>
      axiosPrivate.put(groupLocationUrl(id), body).then((response) => readData(LocationShareSchema, response.data)),
  });
}
