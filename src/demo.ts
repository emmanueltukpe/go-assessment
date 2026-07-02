import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { BrokerService } from './broker/broker.service';
import { PublisherService } from './broker/publisher.service';
import { Subscriber } from './broker/subscriber';

async function bootstrap() {
  console.log('=== Starting Broker Demo ===');

  const app = await NestFactory.createApplicationContext(AppModule);
  const broker = app.get(BrokerService);
  const publisher = app.get(PublisherService);

  console.log('\n--- Publishing first 5 messages ---');
  for (let i = 1; i <= 5; i++) {
    await publisher.publish(`Message ${i}`);
  }

  console.log('\n--- Registering Subscriber 1 ---');
  const sub1 = new Subscriber('Sub1');
  await broker.subscribe(sub1);

  console.log('\n--- Publishing 5 additional messages ---');
  for (let i = 6; i <= 10; i++) {
    await publisher.publish(`Message ${i}`);
  }

  console.log('\n--- Registering Subscriber 2 ---');
  const sub2 = new Subscriber('Sub2');
  await broker.subscribe(sub2);

  console.log('\n--- Validation ---');
  const logs1 = sub1.getLogs();
  const logs2 = sub2.getLogs();

  console.log(`Subscriber 1 processed ${logs1.length} messages.`);
  console.log(`Subscriber 2 processed ${logs2.length} messages.`);

  const totalLogs = logs1.length + logs2.length;
  console.log(`Total message logs: ${totalLogs}`);

  if (logs1.length === 10 && logs2.length === 10 && totalLogs === 20) {
    console.log(
      '\n✅ Validation SUCCESS: Both subscribers processed all 10 messages.',
    );
  } else {
    console.log('\n❌ Validation FAILED: Incorrect number of logs.');
  }

  await app.close();
}

void bootstrap();
