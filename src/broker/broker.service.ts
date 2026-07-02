import { Injectable } from '@nestjs/common';
import { Message, MessagePayload } from './message.interface';
import { Subscriber } from './subscriber';

@Injectable()
export class BrokerService {
  private readonly messages: Message[] = [];
  private readonly subscribers: Set<Subscriber> = new Set();

  async publish<T extends MessagePayload>(payload: T): Promise<Message<T>> {
    const offset = this.messages.length;
    const message: Message<T> = {
      offset,
      payload,
      timestamp: Date.now(),
    };
    this.messages.push(message);
    await this.notifySubscribers();
    return message;
  }

  async subscribe(subscriber: Subscriber): Promise<void> {
    if (this.subscribers.has(subscriber)) {
      return;
    }
    this.subscribers.add(subscriber);
    await subscriber.notify(this);
  }

  unsubscribe(subscriber: Subscriber): void {
    this.subscribers.delete(subscriber);
  }

  getMessages(fromOffset: number): Message[] {
    if (fromOffset < 0) return [];
    return this.messages.slice(fromOffset);
  }

  getMessageCount(): number {
    return this.messages.length;
  }

  getSubscribersCount(): number {
    return this.subscribers.size;
  }

  private async notifySubscribers(): Promise<void> {
    for (const subscriber of this.subscribers) {
      await subscriber.notify(this);
    }
  }
}
