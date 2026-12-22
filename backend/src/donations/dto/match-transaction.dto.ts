import { Matches } from 'class-validator';

import { Trim } from '../../common/transforms';

export class MatchTransactionDto {
  @Trim()
  @Matches(/^NOI[0-9A-Fa-f]{12}$/, { message: 'Mã quyên góp chưa hợp lệ.' })
  reference!: string;
}
