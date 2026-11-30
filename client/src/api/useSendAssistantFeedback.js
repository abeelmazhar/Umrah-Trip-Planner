import { useMutation } from '@tanstack/react-query';
import { assistantFeedbackUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useSendAssistantFeedback() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['sendAssistantFeedback'],
    mutationFn: (body) => axiosPrivate.post(assistantFeedbackUrl, body),
  });
}
