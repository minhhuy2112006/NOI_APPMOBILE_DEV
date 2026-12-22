import { randomBytes, randomUUID } from 'node:crypto';
import { copyFile, mkdir, stat, unlink } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { and, eq, inArray, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import type { DatabaseService } from '../database/database.service';
import {
  campaignApplications,
  campaignAttendances,
  campaignAttendanceSettings,
  campaignDonationSettings,
  campaignFavorites,
  campaignMilestones,
  campaignPositions,
  campaignPosts,
  campaigns,
  campaignTasks,
  donationBankTransactions,
  donations,
  giftRedemptions,
  gifts,
  mediaFiles,
  notifications,
  organizationBankConnections,
  organizationInvitations,
  organizationMembers,
  organizations,
  pointEntries,
  supportTickets,
  taskAssignments,
  taskEvidences,
  users,
  userSettings,
  verificationRequests,
} from '../database/schema';
import { PointsService } from '../rewards/points.service';
import {
  demoActivities,
  demoCompanion,
  demoFunds,
  demoOrganizations,
  demoPeople,
  donorMessages,
  motivations,
  type DemoActivity,
} from './demo-community';
import { giftCatalog } from './demo-data';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Đầu số 01 đã ngừng cấp, nên bấm gọi thử cũng không làm phiền ai. */
const phoneOf = (index: number) => `0100000${String(100 + index)}`;
const VOLUNTEER = 'volunteer';
const ORGANIZER = 'organizer';
/** Chiến dịch tài khoản tình nguyện viên mẫu đã tham gia xong. */
const VOLUNTEER_HISTORY = [
  'Đêm hội trăng rằm cho em',
  'Đổi rác lấy cây',
  'Sơn lại trường em',
  'Chiều vui cùng ông bà',
  'Biết sơ cứu, cứu một người',
];
const COORDINATES: Record<string, [number, number]> = {
  'Hà Nội': [21.0285, 105.8542],
  'TP. Hồ Chí Minh': [10.7769, 106.7009],
  'Đà Nẵng': [16.0544, 108.2022],
  'Cần Thơ': [10.0452, 105.7469],
  Huế: [16.4637, 107.5909],
  'Quảng Trị': [16.7943, 107.0],
  'Lào Cai': [22.4809, 103.9755],
  'Gia Lai': [13.9833, 108.0],
  'Đắk Lắk': [12.71, 108.2378],
};

/** Thời điểm theo giờ Việt Nam của ngày thứ `days` tính từ hôm nay. */
export function at(days: number, time: string): Date {
  const date = new Date(Date.now() + days * DAY + 7 * HOUR)
    .toISOString()
    .slice(0, 10);

  return new Date(`${date}T${time.trim()}:00+07:00`);
}

type Tx = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

/** Chép ảnh mẫu vào kho ảnh của máy chủ; mỗi ảnh công khai chỉ chép một lần. */
class DemoImages {
  private readonly source = resolve('seed/images');
  private readonly root = resolve(process.env.UPLOAD_DIR ?? 'uploads');
  private readonly urls = new Map<string, string>();
  private readonly written: string[] = [];

  constructor(
    private readonly tx: Tx,
    private readonly ownerUserId: string,
  ) {}

  async url(name: string): Promise<string> {
    const known = this.urls.get(name);
    if (known) return known;

    const id = randomUUID();
    const storageKey = `public/${id}.webp`;
    const sizeBytes = await this.copy(name, storageKey);
    await this.tx.insert(mediaFiles).values({
      id,
      ownerUserId: this.ownerUserId,
      visibility: 'PUBLIC',
      storageKey,
      mimeType: 'image/webp',
      sizeBytes,
      // Không tính vào hạn mức tải ảnh trong ngày của quản trị viên.
      createdAt: new Date(Date.now() - 30 * DAY),
    });
    this.urls.set(name, `/media/${id}`);
    return `/media/${id}`;
  }

  async all(names: string[]): Promise<string[]> {
    const urls: string[] = [];
    for (const name of names) urls.push(await this.url(name));
    return urls;
  }

  async copy(name: string, storageKey: string): Promise<number> {
    const target = join(this.root, storageKey);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(join(this.source, `${name}.webp`), target);
    this.written.push(target);
    return (await stat(target)).size;
  }

  async discard(): Promise<void> {
    await Promise.all(
      this.written.map((file) => unlink(file).catch(() => undefined)),
    );
  }
}

/** Dãy số giả ngẫu nhiên cố định, để hai lần nạp cho cùng một kết quả. */
function sequence(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/**
 * Bổ sung cộng đồng hư cấu lên trên dữ liệu mẫu cơ bản. Trả về false nếu đã nạp.
 * Chỉ thêm dữ liệu; bản ghi sẵn có ngoài bộ dữ liệu mẫu không bị đụng tới.
 */
export async function seedCommunity(
  db: NodePgDatabase,
  passwordHash: string,
): Promise<boolean> {
  const emailOf = (key: string) => `${key}@noi.test`;
  const [marker] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, emailOf(demoPeople[0].key)));
  if (marker) return false;

  let images: DemoImages | undefined;
  try {
    await db.transaction(async (tx) => {
      const base = await tx
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(
          inArray(users.email, ['admin', 'tochuc', 'tinhnguyen'].map(emailOf)),
        );
      const baseId = (key: string) => {
        const found = base.find((user) => user.email === emailOf(key));
        if (!found) throw new Error(`Thiếu tài khoản mẫu ${emailOf(key)}.`);
        return found.id;
      };
      const adminId = baseId('admin');
      images = new DemoImages(tx, adminId);
      await seed(tx, images, passwordHash, {
        adminId,
        organizerId: baseId('tochuc'),
        volunteerId: baseId('tinhnguyen'),
        emailOf,
      });
    });
  } catch (error) {
    await images?.discard();
    throw error;
  }

  return true;
}

async function seed(
  tx: Tx,
  images: DemoImages,
  passwordHash: string,
  base: {
    adminId: string;
    organizerId: string;
    volunteerId: string;
    emailOf: (key: string) => string;
  },
): Promise<void> {
  const { adminId, organizerId, volunteerId } = base;
  const random = sequence(2026);
  const ago = (days: number, hours = 0) =>
    new Date(Date.now() - days * DAY - hours * HOUR);

  // Người dùng ---------------------------------------------------------------
  const interests = ['Môi trường', 'Giáo dục', 'Cộng đồng', 'Y tế', 'Khẩn cấp'];
  const people = new Map<string, { id: string; name: string; phone: string }>();
  for (const [index, person] of demoPeople.entries()) {
    const phone = phoneOf(index);
    const [row] = await tx
      .insert(users)
      .values({
        email: base.emailOf(person.key),
        passwordHash,
        name: person.name,
        city: person.city,
        gender: person.gender,
        birthday: person.birthday,
        skills: person.skills,
        interests: [interests[index % 5], interests[(index + 2) % 5]],
        bio: person.bio,
        phone,
        avatarUrl: person.avatar
          ? await images.url(`avatar-${String(person.avatar).padStart(2, '0')}`)
          : null,
        identityVerificationStatus:
          person.key === 'anngoc' ? 'PENDING' : 'VERIFIED',
        memberSince: ago(person.joinedDaysAgo),
        createdAt: ago(person.joinedDaysAgo),
      })
      .returning({ id: users.id });
    people.set(person.key, { id: row.id, name: person.name, phone });
  }
  await tx
    .insert(userSettings)
    .values([...people.values()].map(({ id }) => ({ userId: id })));
  const idOf = (key: string) =>
    key === ORGANIZER
      ? organizerId
      : key === VOLUNTEER
        ? volunteerId
        : people.get(key)!.id;
  const nameOf = (key: string) =>
    key === ORGANIZER ? 'Lan Anh' : (people.get(key)?.name ?? 'Minh Quân');
  const contactOf = (key: string) => people.get(key)?.phone ?? phoneOf(90);

  await tx
    .update(users)
    .set({ avatarUrl: await images.url('avatar-08'), city: 'Hà Nội' })
    .where(eq(users.id, adminId));
  await tx
    .update(users)
    .set({
      avatarUrl: await images.url('avatar-02'),
      city: 'TP. Hồ Chí Minh',
      gender: 'Nữ',
      phone: phoneOf(90),
      skills: ['Giao tiếp', 'Hậu cần'],
      interests: ['Cộng đồng', 'Giáo dục'],
      bio: 'Điều phối các nhóm tình nguyện, thích lên kế hoạch và gặp người mới.',
      memberSince: ago(360),
    })
    .where(eq(users.id, organizerId));
  await tx
    .update(users)
    .set({
      avatarUrl: await images.url('avatar-22'),
      city: 'TP. Hồ Chí Minh',
      gender: 'Nam',
      birthday: '2002-06-15',
      phone: phoneOf(91),
      skills: ['Giao tiếp', 'Nấu ăn', 'Làm việc nhóm'],
      interests: ['Môi trường', 'Giáo dục', 'Cộng đồng'],
      bio: 'Sinh viên năm cuối, cuối tuần nào rảnh là đi tình nguyện.',
      volunteerPurpose:
        'Học cách làm việc cùng nhiều người và giúp được điều gì đó nhỏ mỗi tháng.',
      emergencyName: 'Nguyễn Thanh Hương',
      emergencyRelationship: 'Mẹ',
      emergencyPhone: phoneOf(92),
      goalHours: 60,
      goalYear: new Date().getFullYear(),
      memberSince: ago(205),
    })
    .where(eq(users.id, volunteerId));

  // Tổ chức ------------------------------------------------------------------
  const organizationIds = new Map<string, string>();
  for (const [index, item] of demoOrganizations.entries()) {
    const ownerId = idOf(item.owner);
    const profile = {
      description: item.description,
      logoUrl: item.logo ? await images.url(item.logo) : null,
      contactEmail: `lienhe@${item.key}.noi.test`,
      contactPhone: contactOf(item.owner),
      createdAt: ago(340 - index * 25),
    };
    const [existing] = await tx
      .select({ id: organizations.id })
      .from(organizations)
      .innerJoin(
        organizationMembers,
        eq(organizationMembers.organizationId, organizations.id),
      )
      .where(
        and(
          eq(organizations.name, item.name),
          eq(organizationMembers.userId, ownerId),
        ),
      )
      .limit(1);
    let id = existing?.id;
    if (id) {
      await tx
        .update(organizations)
        .set(profile)
        .where(eq(organizations.id, id));
    } else {
      [{ id }] = await tx
        .insert(organizations)
        .values({
          ...profile,
          name: item.name,
          verificationStatus: item.verified ? 'VERIFIED' : 'PENDING',
        })
        .returning({ id: organizations.id });
      await tx.insert(organizationMembers).values({
        organizationId: id,
        userId: ownerId,
        role: 'PRIMARY_REPRESENTATIVE',
      });
    }
    organizationIds.set(item.key, id);
    if (item.members.length) {
      await tx.insert(organizationMembers).values(
        item.members.map((member, position) => ({
          organizationId: id,
          userId: idOf(member),
          role: position ? ('CAMPAIGN_MANAGER' as const) : ('MANAGER' as const),
        })),
      );
    }
    if (!item.verified) {
      await tx.insert(verificationRequests).values({
        type: 'ORGANIZATION',
        requesterUserId: ownerId,
        organizationId: id,
        legalName: item.name,
        documentType: 'ESTABLISHMENT_DECISION',
        documentLast4: '0417',
        note: 'Nhóm hoạt động được tám tháng, xin gửi quyết định thành lập.',
        createdAt: ago(1, 5),
      });
    }
  }
  await tx.insert(verificationRequests).values({
    type: 'IDENTITY',
    requesterUserId: idOf('anngoc'),
    legalName: nameOf('anngoc'),
    documentType: 'CCCD',
    documentLast4: '2210',
    createdAt: ago(0, 7),
  });
  const membersOf = (key: string) => {
    const item = demoOrganizations.find((entry) => entry.key === key)!;
    return new Set([item.owner, ...item.members]);
  };

  // Đơn đăng ký, điểm danh và công việc của một chiến dịch ----------------------
  const join = async (
    campaign: {
      id: string;
      title: string;
      orgKey: string;
      managerId: string;
      startAt: Date;
      endAt: Date;
      positions: string[];
      tasks: string[];
      status: DemoActivity['status'];
      offset: number;
    },
    counts: { joined: number; pending?: number; waitlisted?: number },
    volunteer?:
      | 'CONFIRMED'
      | 'SELECTED_PENDING_CONFIRMATION'
      | 'PENDING_REVIEW'
      | 'WAITLISTED',
  ) => {
    const insiders = membersOf(campaign.orgKey);
    const outsiders = demoPeople.filter(
      (person) => !insiders.has(person.key) && person.key !== 'anngoc',
    );
    const queue = outsiders.map(
      (_, index) =>
        outsiders[(index + campaign.offset * 5) % outsiders.length].key,
    );
    const done = campaign.status === 'COMPLETED';
    const taken = volunteer === 'CONFIRMED' ? counts.joined - 1 : counts.joined;
    const entries = [
      ...(volunteer ? [{ key: VOLUNTEER, status: volunteer }] : []),
      ...queue
        .splice(0, taken)
        .map((key) => ({ key, status: 'CONFIRMED' as const })),
      ...queue
        .splice(0, counts.pending ?? 0)
        .map((key) => ({ key, status: 'PENDING_REVIEW' as const })),
      ...queue
        .splice(0, counts.waitlisted ?? 0)
        .map((key) => ({ key, status: 'WAITLISTED' as const })),
    ];
    if (!entries.length) return;

    const lead = Math.min(campaign.startAt.getTime(), Date.now());
    const rows = await tx
      .insert(campaignApplications)
      .values(
        entries.map((entry, index) => {
          const appliedAt = new Date(
            lead - (10 * DAY) / (1 + index * 0.35) - HOUR,
          );
          const later = (hours: number) =>
            new Date(
              Math.min(appliedAt.getTime() + hours * HOUR, Date.now() - MINUTE),
            );
          const confirmed = entry.status === 'CONFIRMED';
          return {
            campaignId: campaign.id,
            positionId: campaign.positions[index % campaign.positions.length],
            applicantUserId: idOf(entry.key),
            contactPhone: people.get(entry.key)?.phone ?? phoneOf(91),
            skills: demoPeople.find((person) => person.key === entry.key)
              ?.skills ?? ['Giao tiếp', 'Nấu ăn'],
            motivation:
              motivations[(index + campaign.offset) % motivations.length],
            status:
              confirmed && done
                ? ('PARTICIPATION_COMPLETED' as const)
                : entry.status,
            selectedAt:
              confirmed || entry.status === 'SELECTED_PENDING_CONFIRMATION'
                ? later(8)
                : null,
            confirmationExpiresAt:
              entry.status === 'SELECTED_PENDING_CONFIRMATION'
                ? new Date(Date.now() + 2 * DAY)
                : null,
            confirmedAt: confirmed ? later(14) : null,
            waitlistedAt: entry.status === 'WAITLISTED' ? later(6) : null,
            participationCompletedAt:
              confirmed && done
                ? new Date(campaign.endAt.getTime() + 2 * HOUR)
                : null,
            createdAt: appliedAt,
          };
        }),
      )
      .returning({
        id: campaignApplications.id,
        positionId: campaignApplications.positionId,
        userId: campaignApplications.applicantUserId,
        confirmedAt: campaignApplications.confirmedAt,
      });
    const confirmed = rows.filter((row) => row.confirmedAt);

    if (done || campaign.status === 'ONGOING') {
      // Người mẫu chưa điểm danh ở chiến dịch đang chạy để có thể bấm thử.
      const present = done
        ? confirmed
        : confirmed.filter((row) => row.userId !== volunteerId).slice(0, 7);
      if (present.length) {
        const dayEnd = done
          ? campaign.endAt
          : new Date(campaign.startAt.getTime() + 4 * HOUR);
        await tx.insert(campaignAttendances).values(
          present.map((row, index) => ({
            campaignId: campaign.id,
            campaignApplicationId: row.id,
            status: 'CHECKED_OUT' as const,
            checkInAt: new Date(
              campaign.startAt.getTime() + (index * 2 - 12) * MINUTE,
            ),
            checkInDistanceMeters: 12 + index * 7,
            checkOutAt: new Date(dayEnd.getTime() + index * MINUTE),
            checkOutDistanceMeters: 9 + index * 5,
          })),
        );
      }
    }

    for (const [index, title] of campaign.tasks.entries()) {
      const positionId =
        index % 2
          ? campaign.positions[index % campaign.positions.length]
          : null;
      const requiresEvidence = index === 0;
      const dueAt = done
        ? campaign.endAt
        : campaign.status === 'ONGOING'
          ? at(index + 1, '18:00')
          : new Date(campaign.startAt.getTime() - (index + 1) * 12 * HOUR);
      const [task] = await tx
        .insert(campaignTasks)
        .values({
          campaignId: campaign.id,
          code: `CV${String(index + 1).padStart(2, '0')}`,
          positionId,
          createdByUserId: campaign.managerId,
          title,
          description: `${title}. Phối hợp cùng cả nhóm và báo lại khi xong.`,
          instructions: requiresEvidence
            ? 'Chụp một ảnh kết quả rồi gửi kèm khi báo hoàn thành.'
            : null,
          priority: (['HIGH', 'NORMAL', 'NORMAL', 'LOW'] as const)[index % 4],
          dueAt,
          requiresEvidence,
        })
        .returning({ id: campaignTasks.id });

      const eligible = confirmed.filter(
        (row) => !positionId || row.positionId === positionId,
      );
      const own = eligible.find((row) => row.userId === volunteerId);
      const others = eligible.filter((row) => row !== own);
      const assignees = [
        ...(own ? [own] : []),
        ...others.slice(index, index + 2),
      ];
      for (const [position, row] of assignees.entries()) {
        const status = done
          ? 'COMPLETED'
          : campaign.status === 'ONGOING'
            ? (
                [
                  'PENDING_REVIEW',
                  'IN_PROGRESS',
                  'ASSIGNED',
                  'NEEDS_REWORK',
                  'COMPLETED',
                ] as const
              )[(index + position * 2) % 5]
            : 'ASSIGNED';
        const begun = done
          ? campaign.startAt
          : new Date(
              Math.min(
                campaign.startAt.getTime() + 2 * HOUR,
                Date.now() - 3 * HOUR,
              ),
            );
        const submitted = [
          'PENDING_REVIEW',
          'NEEDS_REWORK',
          'COMPLETED',
        ].includes(status);
        const submittedAt = submitted
          ? new Date(begun.getTime() + 90 * MINUTE)
          : null;
        const reviewedAt =
          status === 'COMPLETED' || status === 'NEEDS_REWORK'
            ? new Date(begun.getTime() + 150 * MINUTE)
            : null;
        const [assignment] = await tx
          .insert(taskAssignments)
          .values({
            taskId: task.id,
            campaignApplicationId: row.id,
            assignedByUserId: campaign.managerId,
            status,
            assignmentNote: position
              ? null
              : 'Bạn phụ trách chính việc này nhé.',
            startedAt: status === 'ASSIGNED' ? null : begun,
            submittedAt,
            submissionNote: submitted
              ? 'Mình đã làm xong, nhờ bạn xem giúp.'
              : null,
            reviewedAt,
            reviewNote:
              status === 'NEEDS_REWORK'
                ? 'Còn thiếu vài mục, bạn bổ sung giúp nhé.'
                : status === 'COMPLETED'
                  ? 'Làm tốt lắm, cảm ơn bạn!'
                  : null,
            reworkRequestedAt: status === 'NEEDS_REWORK' ? reviewedAt : null,
            completedAt: status === 'COMPLETED' ? reviewedAt : null,
            createdAt: new Date(begun.getTime() - DAY),
          })
          .returning({ id: taskAssignments.id });
        if (requiresEvidence && submitted) {
          const storageKey = `task-evidence/${randomUUID()}.webp`;
          await tx.insert(taskEvidences).values({
            taskAssignmentId: assignment.id,
            uploadedByUserId: row.userId,
            storageKey,
            originalFilename: 'ket-qua.webp',
            mimeType: 'image/webp',
            sizeBytes: await images.copy('scene-kiem-ke', storageKey),
            createdAt: submittedAt!,
          });
        }
      }
    }
  };

  // Chiến dịch tình nguyện -----------------------------------------------------
  const campaignIds = new Map<string, string>();
  for (const [index, item] of demoActivities.entries()) {
    const org = demoOrganizations.find((entry) => entry.key === item.org)!;
    const managerId = idOf(org.owner);
    const lastDay = item.lastDay ?? item.day;
    const startAt = at(item.day, item.start);
    const endAt = at(lastDay, item.end);
    const hidden = item.status === 'DRAFT' || item.status === 'PENDING_REVIEW';
    const publishedAt = hidden
      ? null
      : new Date(Math.min(startAt.getTime(), Date.now()) - (12 + index) * DAY);
    const [campaign] = await tx
      .insert(campaigns)
      .values({
        organizationId: organizationIds.get(item.org)!,
        createdByUserId: managerId,
        title: item.title,
        summary: item.summary,
        description: item.description,
        category: item.category,
        city: item.city,
        format: item.online ? 'ONLINE' : 'ONSITE',
        coverImageUrl: await images.url(item.cover),
        galleryUrls: await images.all(item.gallery ?? []),
        locationName: item.place,
        audience: item.audience,
        preparation: item.preparation,
        skills: item.skills,
        benefits: item.benefits,
        contactName: nameOf(org.owner),
        contactPhone: contactOf(org.owner),
        capacity: item.capacity,
        featured: item.featured ?? false,
        startAt,
        endAt,
        applicationDeadline: at(item.day - 2, '23:59'),
        status: item.status,
        recruitmentStatus:
          item.status !== 'PUBLISHED'
            ? 'CLOSED'
            : item.waitlistOnly
              ? 'WAITLIST_ONLY'
              : 'OPEN',
        reviewNote: item.reviewNote,
        submittedAt:
          item.status === 'DRAFT' && !item.reviewNote
            ? null
            : (publishedAt ?? ago(1)),
        publishedAt,
        completedAt:
          item.status === 'COMPLETED'
            ? new Date(endAt.getTime() + 2 * HOUR)
            : null,
        cancelledAt: item.status === 'CANCELLED' ? ago(3) : null,
        createdAt: publishedAt ?? ago(2),
      })
      .returning({ id: campaigns.id });
    campaignIds.set(item.title, campaign.id);

    const positions = await tx
      .insert(campaignPositions)
      .values(
        item.positions.map(([name, description]) => ({
          campaignId: campaign.id,
          name,
          description,
          capacity: Math.ceil(item.capacity / item.positions.length),
        })),
      )
      .returning({ id: campaignPositions.id });
    const closing = at(lastDay, item.end);
    await tx.insert(campaignMilestones).values([
      {
        campaignId: campaign.id,
        title: 'Tập trung và hướng dẫn',
        description: 'Điểm danh, chia nhóm và nhận dụng cụ.',
        locationName: item.place,
        startAt,
        endAt: new Date(startAt.getTime() + 30 * MINUTE),
      },
      {
        campaignId: campaign.id,
        title: 'Bắt tay vào việc',
        description: `Các nhóm: ${item.positions.map(([name]) => name).join(', ')}.`,
        locationName: item.place,
        startAt: new Date(startAt.getTime() + 30 * MINUTE),
        endAt: new Date(closing.getTime() - 30 * MINUTE),
      },
      {
        campaignId: campaign.id,
        title: 'Tổng kết',
        description: 'Thu dọn, chụp ảnh chung và chia sẻ cảm nhận.',
        locationName: item.place,
        startAt: new Date(closing.getTime() - 30 * MINUTE),
        endAt: closing,
      },
    ]);
    if (item.posts?.length) {
      const posts: (typeof campaignPosts.$inferInsert)[] = [];
      for (const post of item.posts) {
        posts.push({
          campaignId: campaign.id,
          authorUserId: managerId,
          title: post.title,
          body: post.body,
          imageUrls: await images.all(post.images),
          createdAt: at(post.day, '20:15'),
        });
      }
      await tx.insert(campaignPosts).values(posts);
    }
    const coordinates = COORDINATES[item.city];
    if (
      !item.online &&
      coordinates &&
      (item.status === 'ONGOING' || item.status === 'PUBLISHED')
    ) {
      await tx.insert(campaignAttendanceSettings).values({
        campaignId: campaign.id,
        latitude: coordinates[0],
        longitude: coordinates[1],
        // Chiến dịch đang chạy cho điểm danh từ xa để người xem thử bấm được.
        requiresLocation: item.status !== 'ONGOING',
        requiresPhoto: item.status !== 'ONGOING',
        checkInOpensAt: new Date(startAt.getTime() - HOUR),
        checkInClosesAt: new Date(endAt.getTime() - HOUR),
        checkOutClosesAt: new Date(endAt.getTime() + 3 * HOUR),
      });
    }
    await join(
      {
        id: campaign.id,
        title: item.title,
        orgKey: item.org,
        managerId,
        startAt,
        endAt,
        positions: positions.map(({ id }) => id),
        tasks: item.tasks,
        status: item.status,
        offset: index,
      },
      item.people,
      VOLUNTEER_HISTORY.includes(item.title) ||
        item.title === 'Bữa sáng yêu thương'
        ? 'CONFIRMED'
        : item.title === 'Giọt hồng cuối năm'
          ? 'SELECTED_PENDING_CONFIRMATION'
          : item.title === 'Khám bệnh miễn phí cho bà con'
            ? 'WAITLISTED'
            : undefined,
    );
  }

  // Làm đầy bốn chiến dịch tình nguyện và mười quỹ của dữ liệu cơ bản ------------
  const organizerCampaigns = await tx
    .select()
    .from(campaigns)
    .where(
      inArray(
        campaigns.organizationId,
        ['mam-xanh', 'sach-cho-em', 'bep-chia-se', 'quy-noi'].map((key) =>
          organizationIds.get(key)!,
        ),
      ),
    );
  const baseCampaign = (title: string) =>
    organizerCampaigns.find((campaign) => campaign.title === title);
  const enrich: [
    string,
    string,
    string,
    string[],
    string[],
    number,
    'CONFIRMED' | 'PENDING_REVIEW' | undefined,
  ][] = [
    [
      'Gieo mầm xanh, thêm một khoảng lành',
      'mam-xanh',
      'photo-trong-cay',
      ['photo-uom-cay', 'photo-dat-trong'],
      ['Nhận 120 cây giống', 'Chia dụng cụ theo nhóm'],
      15,
      'PENDING_REVIEW',
    ],
    [
      'Một trang sách, nhiều ước mơ',
      'sach-cho-em',
      'photo-ke-sach',
      ['photo-gay-sach', 'photo-phong-doc'],
      ['Phân loại 300 cuốn sách', 'Chuẩn bị góc đọc cho các em'],
      12,
      'CONFIRMED',
    ],
    [
      'Gửi một bữa cơm, trao một nụ cười',
      'bep-chia-se',
      'scene-bep',
      ['scene-trao-tay'],
      ['Đi chợ và sơ chế', 'Dán nhãn hộp cơm'],
      14,
      undefined,
    ],
    [
      'Hẹn nhau bên một bờ biển sạch',
      'mam-xanh',
      'photo-don-bien',
      ['photo-ruong-bac-thang'],
      ['Chuẩn bị bao và găng tay', 'Liên hệ xe thu gom rác'],
      11,
      undefined,
    ],
  ];
  for (const [
    index,
    [title, orgKey, cover, gallery, tasks, joined, volunteer],
  ] of enrich.entries()) {
    const campaign = baseCampaign(title);
    if (
      !campaign?.startAt ||
      !campaign.endAt ||
      campaign.status !== 'PUBLISHED'
    )
      continue;
    if (campaign.startAt.getTime() < Date.now()) continue;
    // Có thể đã có người thử đăng ký hoặc tạo việc ở chiến dịch này.
    const applied = await tx
      .select({ userId: campaignApplications.applicantUserId })
      .from(campaignApplications)
      .where(eq(campaignApplications.campaignId, campaign.id));
    const [planned] = await tx
      .select({ id: campaignTasks.id })
      .from(campaignTasks)
      .where(eq(campaignTasks.campaignId, campaign.id))
      .limit(1);
    await tx
      .update(campaigns)
      .set({
        coverImageUrl: await images.url(cover),
        galleryUrls: await images.all(gallery),
        skills:
          index === 1
            ? ['Đọc sách', 'Giao tiếp']
            : index === 2
              ? ['Nấu ăn', 'Hậu cần']
              : ['Làm việc nhóm', 'Hậu cần'],
        benefits: ['Nước uống', 'Giấy chứng nhận'],
        contactName: 'Lan Anh',
        contactPhone: phoneOf(90),
      })
      .where(eq(campaigns.id, campaign.id));
    campaignIds.set(title, campaign.id);
    const positions = await tx
      .select({ id: campaignPositions.id })
      .from(campaignPositions)
      .where(eq(campaignPositions.campaignId, campaign.id));
    await join(
      {
        id: campaign.id,
        title,
        orgKey,
        managerId: organizerId,
        startAt: campaign.startAt,
        endAt: campaign.endAt,
        positions: positions.map(({ id }) => id),
        tasks: planned ? [] : tasks,
        status: 'PUBLISHED',
        offset: 20 + index,
      },
      { joined, pending: 3 + (index % 3) },
      applied.some((row) => row.userId === volunteerId) ? undefined : volunteer,
    );
  }

  const [bank] = await tx
    .select()
    .from(organizationBankConnections)
    .where(
      eq(
        organizationBankConnections.providerBankAccountXid,
        'demo-bank-account',
      ),
    )
    .limit(1);
  if (bank) {
    const donors = [...people.values()].map(({ id }) => id);
    const amounts = [
      20_000, 50_000, 100_000, 200_000, 300_000, 500_000, 1_000_000, 2_000_000,
      5_000_000,
    ];
    const give = async (campaignId: string, target: number, days: number) => {
      const typical = target / 26;
      const choices = amounts.filter(
        (amount) => amount >= typical / 6 && amount <= typical * 2.6,
      );
      const rows: (typeof donations.$inferInsert)[] = [];
      for (let raised = 0; raised < target && rows.length < 60;) {
        const amount = choices[Math.floor(random() * choices.length)];
        // Càng gần hiện tại càng nhiều lượt góp.
        const paidAt = new Date(
          Date.now() - random() ** 1.6 * days * DAY - 9 * MINUTE,
        );
        const index = rows.length;
        rows.push({
          campaignId,
          donorUserId: donors[Math.floor(random() * donors.length)],
          bankConnectionId: bank.id,
          reference: `NOI${randomBytes(6).toString('hex').toUpperCase()}`,
          amountVnd: amount,
          receivedAmountVnd: amount,
          anonymous: random() < 0.18,
          message: donorMessages[Math.floor(random() * donorMessages.length)],
          status: 'SUCCESS',
          paidAt,
          lastPaymentAt: paidAt,
          createdAt: new Date(paidAt.getTime() - (2 + (index % 6)) * MINUTE),
        });
        raised += amount;
      }
      if (rows.length) await tx.insert(donations).values(rows);
    };
    const early = at(-45, '00:00');

    for (const fund of demoFunds) {
      const campaign = baseCampaign(fund.title);
      if (!campaign) continue;
      const [settings] = await tx
        .select()
        .from(campaignDonationSettings)
        .where(eq(campaignDonationSettings.campaignId, campaign.id));
      if (!settings?.goalAmountVnd) continue;

      await tx
        .update(campaigns)
        .set({
          ...(fund.cover
            ? { coverImageUrl: await images.url(fund.cover) }
            : {}),
          galleryUrls: await images.all(fund.gallery),
          startAt: early,
          publishedAt: early,
          contactName: 'Lan Anh',
          contactPhone: phoneOf(90),
        })
        .where(eq(campaigns.id, campaign.id));
      await tx
        .update(campaignDonationSettings)
        .set({ opensAt: early })
        .where(eq(campaignDonationSettings.campaignId, campaign.id));
      await give(campaign.id, settings.goalAmountVnd * fund.share, 44);
      campaignIds.set(fund.title, campaign.id);

      if (fund.spending) {
        await tx.insert(campaignPosts).values({
          campaignId: campaign.id,
          authorUserId: organizerId,
          type: 'EXPENSE_REPORT',
          title: fund.spending.title,
          body: fund.spending.body,
          amountVnd: fund.spending.amountVnd,
          receiptUrls: await images.all([fund.spending.receipt]),
          createdAt: at(fund.spending.day, '17:40'),
        });
      }
      if (fund.update) {
        await tx.insert(campaignPosts).values({
          campaignId: campaign.id,
          authorUserId: organizerId,
          title: fund.update.title,
          body: fund.update.body,
          imageUrls: await images.all(fund.update.images),
          createdAt: at(fund.update.day, '19:05'),
        });
      }
    }

    const [companion] = await tx
      .insert(campaigns)
      .values({
        organizationId: organizationIds.get('quy-noi')!,
        createdByUserId: organizerId,
        title: demoCompanion.title,
        summary: demoCompanion.summary,
        description: demoCompanion.description,
        story: demoCompanion.description,
        category: demoCompanion.category,
        coverImageUrl: await images.url(demoCompanion.cover),
        beneficiary: 'Cộng đồng người dùng NOI',
        locationName: 'Toàn quốc',
        startAt: early,
        endAt: at(300, '17:00'),
        capacity: 100,
        status: 'ONGOING',
        recruitmentStatus: 'CLOSED',
        publishedAt: early,
      })
      .returning({ id: campaigns.id });
    await tx.insert(campaignDonationSettings).values({
      campaignId: companion.id,
      bankConnectionId: bank.id,
      enabled: true,
      goalAmountVnd: demoCompanion.goalAmountVnd,
      minAmountVnd: 10_000,
      maxAmountVnd: 500_000_000,
      opensAt: early,
      closesAt: at(300, '23:59'),
    });
    await give(
      companion.id,
      demoCompanion.goalAmountVnd * demoCompanion.share,
      44,
    );

    await tx.insert(donationBankTransactions).values({
      providerTransactionId: 'demo-unmatched-1',
      bankConnectionId: bank.id,
      gateway: 'DEMO',
      bankAccountXid: bank.providerBankAccountXid,
      accountNumber: '0000000000',
      content: 'Ung ho mua dong khong ghi ma',
      transferType: 'in',
      amountVnd: 300_000,
      transactionAt: ago(1, 3),
      rawPayload: { demo: true },
    });
  }

  // Quà, điểm và đổi quà --------------------------------------------------------
  for (const item of giftCatalog) {
    await tx
      .update(gifts)
      .set({ imageKey: item.imageKey })
      .where(and(eq(gifts.title, item.title), sql`${gifts.imageUrl} is null`));
  }
  await new PointsService({
    db: tx,
  } as unknown as DatabaseService).awardPending();
  const seeded = sql.join(
    [volunteerId, ...[...people.values()].map(({ id }) => id)].map(
      (id) => sql`${id}::uuid`,
    ),
    sql`, `,
  );
  await tx.execute(sql`
    update point_entries entry set created_at = application.participation_completed_at
    from campaign_applications application
    where entry.source = 'PARTICIPATION' and entry.source_id = application.id
      and application.participation_completed_at is not null
      and entry.user_id in (${seeded})
  `);
  await tx.execute(sql`
    update point_entries entry set created_at = assignment.completed_at
    from task_assignments assignment
    where entry.source = 'TASK' and entry.source_id = assignment.id
      and assignment.completed_at is not null and entry.user_id in (${seeded})
  `);
  const catalog = await tx.select().from(gifts).where(eq(gifts.active, true));
  const wallets = await tx
    .select({
      userId: pointEntries.userId,
      balance: sql<number>`sum(${pointEntries.delta})::int`,
    })
    .from(pointEntries)
    .groupBy(pointEntries.userId);
  const redeem: [
    string,
    string,
    'DELIVERED' | 'SHIPPED' | 'PREPARING' | 'REQUESTED',
    number,
  ][] = [
    [VOLUNTEER, 'Huy hiệu Mầm xanh', 'DELIVERED', 9],
    ['ducanh', 'Huy hiệu Tử tế', 'SHIPPED', 3],
    ['giahuy', 'Huy hiệu Tử tế', 'PREPARING', 2],
    ['thuha', 'Sổ tay bỏ túi', 'REQUESTED', 1],
    ['hongnhung', 'Huy hiệu Tử tế', 'REQUESTED', 0],
  ];
  for (const [key, title, status, days] of redeem) {
    const gift = catalog.find((item) => item.title === title);
    const userId = idOf(key);
    const balance =
      wallets.find((wallet) => wallet.userId === userId)?.balance ?? 0;
    if (!gift || balance < gift.points) continue;
    const createdAt = ago(days, 4);
    const [redemption] = await tx
      .insert(giftRedemptions)
      .values({
        code: `Q${randomBytes(5).toString('hex').toUpperCase()}`,
        userId,
        giftId: gift.id,
        giftTitle: gift.title,
        points: gift.points,
        recipientName: nameOf(key),
        recipientPhone: people.get(key)?.phone ?? phoneOf(91),
        recipientAddress: '12 đường Mẫu, phường Mẫu, TP. Hồ Chí Minh',
        status,
        createdAt,
      })
      .returning({ id: giftRedemptions.id });
    await tx.insert(pointEntries).values({
      userId,
      delta: -gift.points,
      source: 'REDEMPTION',
      sourceId: redemption.id,
      description: `Đổi quà: ${gift.title}`,
      createdAt,
    });
  }

  // Yêu thích, lời mời, hỗ trợ và thông báo --------------------------------------
  const favorites = [
    'Áo ấm vùng cao',
    'Gia sư trực tuyến',
    'Tiếp bước đến trường',
    'Sưởi ấm mùa đông',
  ]
    .map((title) => campaignIds.get(title))
    .filter((id): id is string => Boolean(id));
  await tx
    .insert(campaignFavorites)
    .values([
      ...favorites.map((campaignId) => ({ userId: volunteerId, campaignId })),
      ...[...people.values()].flatMap(({ id }, index) =>
        favorites
          .filter((_, position) => (index + position) % 3 === 0)
          .map((campaignId) => ({ userId: id, campaignId })),
      ),
    ])
    .onConflictDoNothing();
  await tx.insert(organizationInvitations).values({
    organizationId: organizationIds.get('mam-xanh')!,
    invitedUserId: volunteerId,
    invitedByUserId: organizerId,
    role: 'STAFF',
    expiresAt: new Date(Date.now() + 6 * DAY),
    createdAt: ago(0, 20),
  });
  await tx.insert(supportTickets).values([
    {
      userId: volunteerId,
      subject: 'Đổi ca tham gia',
      message: 'Mình muốn đổi sang ca chiều thì liên hệ ai ạ?',
      status: 'RESOLVED',
      reply:
        'Bạn mở chiến dịch, bấm liên hệ người phụ trách để đổi ca nhé. Chúc bạn một ngày vui!',
      repliedByUserId: adminId,
      repliedAt: ago(5, 2),
      createdAt: ago(5, 6),
    },
    {
      userId: idOf('minhthu'),
      subject: 'Chưa nhận được giấy chứng nhận',
      message:
        'Mình đã hoàn thành chiến dịch tuần trước nhưng chưa thấy giấy chứng nhận.',
      status: 'OPEN',
      createdAt: ago(0, 9),
    },
    {
      userId: idOf('huuphuoc'),
      subject: 'Góp ý bộ lọc chiến dịch',
      message: 'Ứng dụng nên cho lọc theo khoảng cách gần nhà.',
      status: 'IN_PROGRESS',
      reply: 'Cảm ơn bạn, đội ngũ đang xem góp ý này.',
      repliedByUserId: adminId,
      repliedAt: ago(1, 1),
      createdAt: ago(2),
    },
  ]);
  const link = (title: string): Record<string, string> => {
    const campaignId = campaignIds.get(title);
    return campaignId ? { campaignId } : {};
  };
  const managed = (title: string): Record<string, string> => {
    const managedCampaignId = campaignIds.get(title);
    return managedCampaignId ? { managedCampaignId } : {};
  };
  await tx.insert(notifications).values([
    {
      userId: volunteerId,
      type: 'CAMPAIGN',
      title: 'Bạn đã được chọn',
      body: 'Giọt hồng cuối năm đang chờ bạn xác nhận tham gia trong hai ngày tới.',
      data: { screen: 'registrations' },
      createdAt: ago(0, 2),
    },
    {
      userId: volunteerId,
      type: 'CAMPAIGN',
      title: 'Bạn có công việc mới',
      body: 'Trưởng nhóm Bữa sáng yêu thương vừa giao việc cho bạn.',
      data: { screen: 'assignments' },
      createdAt: ago(0, 5),
    },
    {
      userId: volunteerId,
      type: 'SYSTEM',
      title: 'Lời mời tham gia tổ chức',
      body: 'Nhóm Mầm Xanh mời bạn vào đội điều phối.',
      data: { screen: 'organizer' },
      createdAt: ago(0, 20),
    },
    {
      userId: volunteerId,
      type: 'CAMPAIGN',
      title: 'Cập nhật từ Áo ấm vùng cao',
      body: 'Đã nhận 640 chiếc áo, kho đang phân loại theo cỡ.',
      data: link('Áo ấm vùng cao'),
      readAt: ago(2),
      createdAt: ago(3),
    },
    {
      userId: volunteerId,
      type: 'CAMPAIGN',
      title: 'Hoàn thành chiến dịch',
      body: 'Cảm ơn bạn đã tham gia Biết sơ cứu, cứu một người. Điểm Phước đã được cộng.',
      data: link('Biết sơ cứu, cứu một người'),
      readAt: ago(11),
      createdAt: ago(12),
    },
    {
      userId: organizerId,
      type: 'SYSTEM',
      title: 'Có đơn đăng ký mới',
      body: 'Một trang sách, nhiều ước mơ có đơn đang chờ bạn duyệt.',
      data: managed('Một trang sách, nhiều ước mơ'),
      createdAt: ago(0, 3),
    },
    {
      userId: organizerId,
      type: 'CAMPAIGN',
      title: 'Chiến dịch cần chỉnh sửa',
      body: 'Phiên chợ 0 đồng được trả lại kèm góp ý của NOI.',
      data: managed('Phiên chợ 0 đồng'),
      createdAt: ago(1),
    },
    {
      userId: adminId,
      type: 'SYSTEM',
      title: 'Có hồ sơ chờ duyệt',
      body: 'Một chiến dịch và hai hồ sơ xác minh đang chờ bạn xem.',
      data: {},
      createdAt: ago(0, 6),
    },
  ]);
}
