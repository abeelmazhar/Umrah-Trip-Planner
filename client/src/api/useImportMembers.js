import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupImportUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { ImportResultSchema } from './responseTypes/group.types';

export default function useImportMembers() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['importMembers'],
    mutationFn: ({ id, rows }) =>
      axiosPrivate.post(groupImportUrl(id), { rows }).then((response) => readData(ImportResultSchema, response.data)),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.group(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(id) });
    },
  });
}
