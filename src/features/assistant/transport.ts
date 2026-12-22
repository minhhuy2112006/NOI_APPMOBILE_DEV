import { request } from '../../lib/api';
import type { AssistantTransport, Reply } from './context';

/** Gọi trợ lý qua backend; khóa API của nhà cung cấp AI không bao giờ nằm trong ứng dụng. */
export const assistantTransport: AssistantTransport = {
  send: ({ context, messages }, signal) => request<Reply>('/assistant/chat', {
    method: 'POST',
    body: { context, messages: messages.map(({ role, content }) => ({ role, text: content })) },
    signal,
    timeoutMs: 30_000,
  }),
};
