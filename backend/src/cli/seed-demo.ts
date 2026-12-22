import { randomBytes } from 'node:crypto';

import * as argon2 from 'argon2';
import { eq } from 'drizzle-orm';

import {
  campaignDonationSettings,
  campaignMilestones,
  campaignPositions,
  campaigns,
  donations,
  gifts,
  organizationBankConnections,
  organizationMembers,
  organizations,
  users,
  userSettings,
} from '../database/schema';
import {
  demoDonationCampaigns,
  demoVolunteerCampaigns,
  giftCatalog,
} from './demo-data';
import { runCommand } from './run';
import { at, seedCommunity } from './seed-community';

const DAY = 86_400_000;
/** Tài khoản chỉ dùng trên máy phát triển; script từ chối chạy ở production. */
const DEMO_PASSWORD = 'noi-demo-2026';
const DEMO_USERS = [
  { email: 'admin@noi.test', name: 'Quản trị NOI', role: 'ADMIN' as const },
  { email: 'tochuc@noi.test', name: 'Lan Anh', role: 'USER' as const },
  { email: 'tinhnguyen@noi.test', name: 'Minh Quân', role: 'USER' as const },
];

runCommand(async (db) => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Không nạp dữ liệu mẫu vào production.');
  }

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, DEMO_USERS[0].email));

  const passwordHash = await argon2.hash(DEMO_PASSWORD, {
    type: argon2.argon2id,
  });

  if (!existing)
    await db.transaction(async (tx) => {
      const people = await tx
        .insert(users)
        .values(
          DEMO_USERS.map((user) => ({
            ...user,
            passwordHash,
            identityVerificationStatus: 'VERIFIED' as const,
          })),
        )
        .returning({ id: users.id });
      await tx
        .insert(userSettings)
        .values(people.map(({ id }) => ({ userId: id })));
      const [, organizer, volunteer] = people;

      const createOrganization = async (name: string) => {
        const [organization] = await tx
          .insert(organizations)
          .values({
            name,
            description: `${name} cùng NOI lan tỏa những việc tử tế.`,
            verificationStatus: 'VERIFIED',
          })
          .returning({ id: organizations.id });
        await tx.insert(organizationMembers).values({
          organizationId: organization.id,
          userId: organizer.id,
          role: 'PRIMARY_REPRESENTATIVE',
        });
        return organization.id;
      };

      const organizationIds = new Map<string, string>();
      for (const [index, item] of demoVolunteerCampaigns.entries()) {
        let organizationId = organizationIds.get(item.organization);
        if (!organizationId) {
          organizationId = await createOrganization(item.organization);
          organizationIds.set(item.organization, organizationId);
        }

        const day = 7 + index * 3;
        const [campaign] = await tx
          .insert(campaigns)
          .values({
            organizationId,
            createdByUserId: organizer.id,
            title: item.title,
            summary: item.description.slice(0, 500),
            description: item.description,
            category: item.category,
            city: item.city,
            coverImageUrl: item.image,
            locationName: item.locationName,
            audience: item.audience,
            preparation: item.preparation,
            capacity: item.capacity,
            featured: item.featured,
            startAt: at(day, item.startTime),
            endAt: at(day, item.endTime),
            applicationDeadline: at(day - 2, '23:59'),
            status: 'PUBLISHED',
            recruitmentStatus: 'OPEN',
            publishedAt: new Date(Date.now() - index * 60_000),
          })
          .returning({ id: campaigns.id });
        await tx.insert(campaignPositions).values(
          item.positions.map((position) => ({
            campaignId: campaign.id,
            ...position,
            capacity: Math.ceil(item.capacity / item.positions.length),
          })),
        );
        await tx.insert(campaignMilestones).values(
          item.milestones.map((milestone) => ({
            campaignId: campaign.id,
            title: milestone.title,
            description: milestone.description,
            locationName: item.locationName,
            startAt: at(day, milestone.startTime),
            endAt: at(day, milestone.endTime),
          })),
        );
      }

      const fundId = await createOrganization('Quỹ Vì cộng đồng NOI');
      const [bank] = await tx
        .insert(organizationBankConnections)
        .values({
          organizationId: fundId,
          providerBankAccountXid: 'demo-bank-account',
          brandName: 'Ngân hàng mẫu (không chuyển tiền)',
          bankBin: '000000',
          bankCode: 'DEMO',
          accountType: 'ORGANIZATION',
          accountNumber: '0000000000',
          accountHolderName: 'TAI KHOAN MAU',
          qrReady: true,
          qrAccountNumber: '0000000000',
          qrAccountHolderName: 'TAI KHOAN MAU',
        })
        .returning({ id: organizationBankConnections.id });

      for (const [index, item] of demoDonationCampaigns.entries()) {
        const [campaign] = await tx
          .insert(campaigns)
          .values({
            organizationId: fundId,
            createdByUserId: organizer.id,
            title: item.title,
            summary: item.summary,
            description: item.description,
            story: item.story,
            category: item.category,
            coverImageUrl: item.image,
            galleryUrls: ['asset:community', 'asset:meals'],
            beneficiary: item.beneficiary,
            locationName: item.locationName,
            featured: item.featured,
            startAt: at(-10, '08:00'),
            endAt: at(item.days, '17:00'),
            capacity: 100,
            status: 'ONGOING',
            recruitmentStatus: 'CLOSED',
            publishedAt: new Date(Date.now() - DAY - index * 60_000),
          })
          .returning({ id: campaigns.id });
        await tx.insert(campaignDonationSettings).values({
          campaignId: campaign.id,
          bankConnectionId: bank.id,
          enabled: true,
          goalAmountVnd: item.goalAmountVnd,
          minAmountVnd: 10_000,
          maxAmountVnd: 500_000_000,
          allowAnonymous: true,
          donationExpiresMinutes: 30,
          opensAt: at(-10, '00:00'),
          closesAt: at(item.days, '23:59'),
        });

        if (item.raisedAmountVnd > 0) {
          await tx.insert(donations).values(
            [0.6, 0.4].map((share, position) => ({
              campaignId: campaign.id,
              donorUserId: position ? organizer.id : volunteer.id,
              bankConnectionId: bank.id,
              reference: `NOI${randomBytes(6).toString('hex').toUpperCase()}`,
              amountVnd: Math.round(item.raisedAmountVnd * share),
              receivedAmountVnd: Math.round(item.raisedAmountVnd * share),
              anonymous: position === 1,
              message: position
                ? null
                : 'Mong chiến dịch lan tỏa thật nhiều yêu thương.',
              status: 'SUCCESS' as const,
              paidAt: new Date(Date.now() - position * DAY),
              lastPaymentAt: new Date(Date.now() - position * DAY),
            })),
          );
        }
      }

      const [gift] = await tx.select({ id: gifts.id }).from(gifts).limit(1);
      if (!gift) {
        await tx
          .insert(gifts)
          .values(
            giftCatalog.map((item, sortOrder) => ({ ...item, sortOrder })),
          );
      }
    });

  const added = await seedCommunity(db, passwordHash);

  console.log(
    existing && !added
      ? 'Dữ liệu mẫu đã có sẵn.'
      : `Đã nạp dữ liệu mẫu. Tài khoản: ${DEMO_USERS.map((user) => user.email).join(', ')}. Mật khẩu nằm trong src/cli/seed-demo.ts.`,
  );
});
