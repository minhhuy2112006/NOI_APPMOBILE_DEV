import { sql } from 'drizzle-orm';

import { donations } from '../database/schema';

/**
 * Số tiền thực nhận. Giao dịch VNPAY cũ không ghi `received_amount_vnd`
 * nên dùng số tiền của khoản đã thành công.
 */
export const creditedAmount = sql<number>`(case
  when ${donations.receivedAmountVnd} > 0 then ${donations.receivedAmountVnd}
  when ${donations.status} = 'SUCCESS' then ${donations.amountVnd}
  else 0
end)`;
