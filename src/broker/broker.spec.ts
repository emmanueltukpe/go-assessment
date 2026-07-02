import { Test, TestingModule } from '@nestjs/testing';
import { BrokerService } from './broker.service';
import { PublisherService } from './publisher.service';
import { Subscriber } from './subscriber';

// Helper delay utility for async tests
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Message Broker System', () => {
  let brokerService: BrokerService;
  let publisherService: PublisherService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BrokerService, PublisherService],
    }).compile();

    brokerService = module.get<BrokerService>(BrokerService);
    publisherService = module.get<PublisherService>(PublisherService);
  });

  describe('Broker Service (Unit Tests)', () => {
    it('should initialize with 0 messages and subscribers', () => {
      expect(brokerService.getMessageCount()).toBe(0);
      expect(brokerService.getSubscribersCount()).toBe(0);
    });

    it('should append published messages to the log and assign sequential offsets', async () => {
      const msg1 = await brokerService.publish('First message');
      const msg2 = await brokerService.publish({ key: 'Second message' });

      expect(brokerService.getMessageCount()).toBe(2);
      expect(msg1.offset).toBe(0);
      expect(msg1.payload).toBe('First message');
      expect(msg2.offset).toBe(1);
      expect(msg2.payload.key).toBe('Second message');
    });

    it('should register subscribers idempotently', async () => {
      const subscriber = new Subscriber('sub-1');

      await brokerService.subscribe(subscriber);
      expect(brokerService.getSubscribersCount()).toBe(1);

      // Subscribing again should be a no-op
      await brokerService.subscribe(subscriber);
      expect(brokerService.getSubscribersCount()).toBe(1);
    });

    it('should allow unsubscribing', async () => {
      const subscriber = new Subscriber('sub-1');

      await brokerService.subscribe(subscriber);
      expect(brokerService.getSubscribersCount()).toBe(1);

      brokerService.unsubscribe(subscriber);
      expect(brokerService.getSubscribersCount()).toBe(0);
    });

    it('should return correct messages from a given offset', async () => {
      await brokerService.publish('Msg 0');
      await brokerService.publish('Msg 1');
      await brokerService.publish('Msg 2');

      const messagesFromOffset1 = brokerService.getMessages(1);
      expect(messagesFromOffset1.length).toBe(2);
      expect(messagesFromOffset1[0].offset).toBe(1);
      expect(messagesFromOffset1[1].offset).toBe(2);

      const invalidOffsetMessages = brokerService.getMessages(-1);
      expect(invalidOffsetMessages.length).toBe(0);
    });
  });

  describe('Publisher Service (Unit Tests)', () => {
    it('should publish single message payload using the broker', async () => {
      const msg = await publisherService.publish('Single');
      expect(msg.payload).toBe('Single');
      expect(brokerService.getMessageCount()).toBe(1);
    });

    it('should publish multiple message payloads in bulk', async () => {
      const msgs = await publisherService.publishMany(['A', 'B', 'C']);
      expect(msgs.length).toBe(3);
      expect(msgs[0].payload).toBe('A');
      expect(msgs[1].payload).toBe('B');
      expect(msgs[2].payload).toBe('C');
      expect(brokerService.getMessageCount()).toBe(3);
    });
  });

  describe('Subscriber (Unit Tests)', () => {
    it('should pull historical messages on registration starting from offset 0', async () => {
      await brokerService.publish('Msg 1');
      await brokerService.publish('Msg 2');

      const subscriber = new Subscriber('sub-test');
      await brokerService.subscribe(subscriber);

      expect(subscriber.getOffset()).toBe(2);
      expect(subscriber.getLogs().length).toBe(2);
    });

    it('should maintain an independent read offset', async () => {
      await brokerService.publish('Msg 1');

      const sub1 = new Subscriber('sub-1');
      await brokerService.subscribe(sub1);

      await brokerService.publish('Msg 2');

      const sub2 = new Subscriber('sub-2');
      await brokerService.subscribe(sub2);

      expect(sub1.getOffset()).toBe(2);
      expect(sub2.getOffset()).toBe(2);

      expect(sub1.getLogs().length).toBe(2);
      expect(sub2.getLogs().length).toBe(2);
    });

    it('should process messages sequentially in FIFO order', async () => {
      const processingOrder: number[] = [];
      const sub = new Subscriber('sub-fifo', async (msg) => {
        // Add random processing delay to simulate asynchronous workload
        await delay(Math.random() * 20);
        processingOrder.push(msg.offset);
      });

      await brokerService.subscribe(sub);

      await publisherService.publish('Msg 0');
      await publisherService.publish('Msg 1');
      await publisherService.publish('Msg 2');
      await publisherService.publish('Msg 3');

      // Wait for all messages to finish processing
      await delay(100);

      expect(sub.getOffset()).toBe(4);
      expect(processingOrder).toEqual([0, 1, 2, 3]);
    });

    it('should prevent duplicate processing and handle multiple notify triggers safely', async () => {
      const processedOffsets: number[] = [];
      const sub = new Subscriber('sub-duplicates', (msg) => {
        processedOffsets.push(msg.offset);
      });

      await brokerService.subscribe(sub);

      // Manually trigger notify multiple times concurrently
      await brokerService.publish('Msg 0');
      await sub.notify(brokerService);
      await sub.notify(brokerService);
      await sub.notify(brokerService);

      await delay(10);

      // Should have processed Msg 0 exactly once
      expect(processedOffsets).toEqual([0]);
      expect(sub.getOffset()).toBe(1);
    });
  });

  describe('End-to-End Integration Flow', () => {
    it('should correctly process the required execution sequence and yield 20 logs', async () => {
      // 1. Publish 5 distinct messages
      for (let i = 1; i <= 5; i++) {
        await publisherService.publish(`Msg ${i}`);
      }

      // 2. Create and register Subscriber 1
      const sub1 = new Subscriber('Sub1');
      await brokerService.subscribe(sub1);

      // Verify Subscriber 1 catches up with the first 5 messages
      expect(sub1.getOffset()).toBe(5);
      expect(sub1.getLogs().length).toBe(5);

      // 3. Publish 5 additional distinct messages
      for (let i = 6; i <= 10; i++) {
        await publisherService.publish(`Msg ${i}`);
      }

      // Verify Subscriber 1 processes the 5 new messages (total 10)
      expect(sub1.getOffset()).toBe(10);
      expect(sub1.getLogs().length).toBe(10);

      // 4. Create and register Subscriber 2
      const sub2 = new Subscriber('Sub2');
      await brokerService.subscribe(sub2);

      // Verify Subscriber 2 processes all 10 messages from offset 0
      expect(sub2.getOffset()).toBe(10);
      expect(sub2.getLogs().length).toBe(10);

      // 5. Validation of total message logs (10 + 10 = 20 logs)
      const totalLogs = sub1.getLogs().length + sub2.getLogs().length;
      expect(totalLogs).toBe(20);
    });
  });
});
