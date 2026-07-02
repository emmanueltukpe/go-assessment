export type MessagePayload = string | Record<string, any>;

export interface Message<T = MessagePayload> {
  offset: number;
  payload: T;
  timestamp: number;
}
