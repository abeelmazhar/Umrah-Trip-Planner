import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupAnnouncementsUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { AnnouncementSchema } from './responseTypes/group.types';

export default function useSendAnnouncement() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['sendAnnouncement'],
    mutationFn: ({ id, text }) =>
      axiosPrivate.post(groupAnnouncementsUrl(id), { text }).then((response) => readData(AnnouncementSchema, response.data)),
    onSuccess: (item, { id }) => {
      queryClient.setQueryData(queryKeys.dashboard(id), (current) => (
        current ? { ...current, announcements: [item, ...(current.announcements || [])].slice(0, 5) } : current
      ));
      queryClient.setQueryData(queryKeys.group(id), (current) => (
        current ? { ...current, announcements: [item, ...(current.announcements || [])].slice(0, 5) } : current
      ));
    },
  });
}
