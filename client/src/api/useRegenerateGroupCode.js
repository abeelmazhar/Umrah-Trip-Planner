import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupCodeUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupCodeSchema } from './responseTypes/group.types';

export default function useRegenerateGroupCode() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['regenerateGroupCode'],
    mutationFn: (id) =>
      axiosPrivate.post(groupCodeUrl(id)).then((response) => readData(GroupCodeSchema, response.data)),
    onSuccess: (data, id) => {
      queryClient.setQueryData(queryKeys.group(id), (group) => (group ? { ...group, code: data.code } : group));
    },
  });
}
