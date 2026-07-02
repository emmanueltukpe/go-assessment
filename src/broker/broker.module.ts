import { Module } from '@nestjs/common';
import { BrokerService } from './broker.service';
import { PublisherService } from './publisher.service';

@Module({
  providers: [BrokerService, PublisherService],
  exports: [BrokerService, PublisherService],
})
export class BrokerModule {}
