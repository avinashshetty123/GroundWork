import { Module } from '@nestjs/common';
import { IssuesService } from './issues.service';
import { IssuesController } from './issues.controller';
import { CitizenController } from './citizen.controller';

@Module({
  providers: [IssuesService],
  controllers: [IssuesController, CitizenController],
  exports: [IssuesService],
})
export class IssuesModule {}
