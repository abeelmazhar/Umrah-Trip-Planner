import { useMutation } from '@tanstack/react-query';
import { notificationTestUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { NotificationTestSchema } from './responseTypes/notification.types';

export default function useSendTestNotification() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['sendTestNotification'],
    mutationFn: () =>
      axiosPrivate.post(notificationTestUrl).then((response) => readData(NotificationTestSchema, response.data)),
  });
}
