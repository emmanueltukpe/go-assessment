import { Injectable } from '@nestjs/common';
import { BrokerService } from './broker.service';
import { Message, MessagePayload } from './message.interface';

@Injectable()
export class PublisherService {
  constructor(private readonly broker: BrokerService) {}

  async publish<T extends MessagePayload>(payload: T): Promise<Message<T>> {
    return await this.broker.publish(payload);
  }

  async publishMany<T extends MessagePayload>(
    payloads: T[],
  ): Promise<Message<T>[]> {
    return await Promise.all(payloads.map((p) => this.broker.publish(p)));
  }
}
