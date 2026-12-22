import { DonationPaymentsService } from './donation-payments.service';
import { AuthModule } from '../auth/auth.module';
import {
  Module,
} from '@nestjs/common';

import {
  OrganizationsModule,
} from '../organizations/organizations.module';

import {
  BankConnectionsController,
} from './bank-connections.controller';

import {
  BankConnectionsService,
} from './bank-connections.service';

import {
  DonationsController,
} from './donations.controller';

import {
  DonationsService,
} from './donations.service';

import {
  SepayBankHubService,
} from './sepay-bank-hub.service';

import {
  VnpayService,
} from './vnpay.service';

import {
  SepayBankHubIpnController,
} from './sepay-bank-hub-ipn.controller';

import {
  SepayBankHubIpnService,
} from './sepay-bank-hub-ipn.service';

@Module({
  imports: [
    AuthModule,
    OrganizationsModule,
  ],

  controllers: [
    DonationsController,
    BankConnectionsController,
    SepayBankHubIpnController,
  ],

  providers: [
    DonationPaymentsService,
    DonationsService,

    /*
     * Tạm giữ trong quá trình
     * chuyển VNPAY → Bank QR.
     */
    VnpayService,

    SepayBankHubService,

    BankConnectionsService,
    SepayBankHubIpnService,
  ],

  exports: [
    DonationPaymentsService,
    DonationsService,
    SepayBankHubService,
  ],
})
export class DonationsModule {}