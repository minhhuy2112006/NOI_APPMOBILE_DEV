import { eq } from 'drizzle-orm';

import { users } from '../database/schema';
import { runCommand } from './run';

const email = process.argv[2]?.trim().toLowerCase();

runCommand(async (db) => {
  if (!email) {
    throw new Error('Cách dùng: npm run admin:grant -- email@cua-ban.vn');
  }

  const [user] = await db
    .update(users)
    .set({ role: 'ADMIN', updatedAt: new Date() })
    .where(eq(users.email, email))
    .returning({ id: users.id });

  if (!user) {
    throw new Error('Chưa có tài khoản nào dùng email này. Hãy đăng ký trước.');
  }

  console.log('Đã cấp quyền quản trị.');
});
