import { BrokerService } from './broker.service';
import { Message } from './message.interface';

export class Subscriber {
  private offset = 0;
  private queuedOffset = 0;
  private readonly messageQueue: Message[] = [];
  private isProcessing = false;
  private readonly processedLogs: string[] = [];

  constructor(
    public readonly id: string,
    private readonly messageHandler?: (
      message: Message,
    ) => Promise<void> | void,
  ) {}

  getOffset(): number {
    return this.offset;
  }

  getLogs(): string[] {
    return this.processedLogs;
  }

  async notify(broker: BrokerService): Promise<void> {
    const newMessages = broker.getMessages(this.queuedOffset);
    for (const msg of newMessages) {
      if (msg.offset >= this.queuedOffset) {
        this.messageQueue.push(msg);
        this.queuedOffset = msg.offset + 1;
      }
    }
    await this.processQueue();
  }

  private async processQueue(): Promise<void> {
    if (this.isProcessing) {
      return;
    }
    this.isProcessing = true;

    try {
      while (this.messageQueue.length > 0) {
        const message = this.messageQueue.shift()!;
        if (message.offset === this.offset) {
          const logMsg = `[Subscriber ${this.id}] Processed message at offset ${message.offset}: ${JSON.stringify(message.payload)}`;
          this.processedLogs.push(logMsg);
          console.log(logMsg);

          if (this.messageHandler) {
            await this.messageHandler(message);
          }
          this.offset++;
        }
      }
    } finally {
      this.isProcessing = false;
    }
  }
}
