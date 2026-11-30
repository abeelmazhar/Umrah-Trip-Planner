import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assistantConversationUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useDeleteAssistantConversation() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['deleteAssistantConversation'],
    mutationFn: (tripId) =>
      axiosPrivate.delete(assistantConversationUrl, { params: tripId ? { tripId } : {} }),
    onSuccess: (_data, tripId) => {
      queryClient.setQueryData(queryKeys.assistantConversation(tripId), { messages: [] });
    },
  });
}
