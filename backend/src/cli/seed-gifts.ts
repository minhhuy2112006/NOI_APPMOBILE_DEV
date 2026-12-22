import { giftCatalog } from './demo-data';
import { gifts } from '../database/schema';
import { runCommand } from './run';

/** Nạp danh mục quà ban đầu. Bỏ qua nếu đã có quà. */
runCommand(async (db) => {
  const [existing] = await db.select({ id: gifts.id }).from(gifts).limit(1);

  if (existing) {
    console.log('Danh mục quà đã có dữ liệu, không thay đổi.');
    return;
  }

  await db
    .insert(gifts)
    .values(giftCatalog.map((gift, sortOrder) => ({ ...gift, sortOrder })));
  console.log(`Đã nạp ${giftCatalog.length} món quà.`);
});
