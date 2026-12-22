/** Kiểu dữ liệu đúng theo phản hồi của backend. */
export type CampaignFormat = 'ONSITE' | 'ONLINE';
export type CampaignStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
export type RecruitmentStatus = 'OPEN' | 'WAITLIST_ONLY' | 'CLOSED';

export type PageMeta = { page: number; limit: number; total: number };

export type CampaignCard = {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationVerified: boolean;
  title: string;
  summary: string | null;
  description: string | null;
  category: string | null;
  city: string | null;
  format: CampaignFormat;
  skills: string[];
  coverImageUrl: string | null;
  locationName: string | null;
  beneficiary: string | null;
  startAt: string | null;
  endAt: string | null;
  applicationDeadline: string | null;
  capacity: number | null;
  registeredCount: number;
  featured: boolean;
  status: CampaignStatus;
  recruitmentStatus: RecruitmentStatus;
  publishedAt: string | null;
  donation: {
    configured: boolean;
    open: boolean;
    goalAmountVnd: number | null;
    closesAt: string | null;
    raisedAmountVnd: number;
    donorCount: number;
  };
};

export type CampaignDetail = CampaignCard & {
  audience: string | null;
  preparation: string | null;
  benefits: string[];
  story: string | null;
  galleryUrls: string[];
  contactName: string | null;
  contactPhone: string | null;
  completedAt: string | null;
};

export type Position = { id: string; name: string; description: string | null; capacity: number; registeredCount: number };
export type Milestone = { id: string; campaignId: string; title: string; description: string | null; locationName: string | null; startAt: string; endAt: string | null };
export type Post = { id: string; type: 'UPDATE' | 'EXPENSE_REPORT'; title: string; body: string | null; amountVnd: number | null; imageUrls: string[]; receiptUrls: string[]; createdAt: string };
export type Donor = { id: string; name: string; amountVnd: number; message: string | null; paidAt: string | null; createdAt: string };

export type ApplicationStatus =
  | 'PENDING_REVIEW' | 'SELECTED_PENDING_CONFIRMATION' | 'CONFIRMED' | 'WAITLISTED' | 'WAITLIST_INVITED' | 'REJECTED'
  | 'DECLINED' | 'CONFIRMATION_EXPIRED' | 'WITHDRAW_REQUESTED' | 'WITHDRAWN' | 'PARTICIPATION_COMPLETED';

export type MyApplication = {
  id: string;
  campaignId: string;
  campaignTitle: string;
  campaignCategory: string | null;
  campaignCoverImageUrl: string | null;
  campaignCity: string | null;
  campaignLocationName: string | null;
  campaignStartAt: string | null;
  campaignEndAt: string | null;
  campaignStatus: CampaignStatus;
  organizationName: string;
  contactName: string | null;
  contactPhone: string | null;
  positionId: string;
  positionName: string;
  motivation: string | null;
  reviewNote: string | null;
  status: ApplicationStatus;
  confirmationExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Profile = {
  id: string;
  name: string;
  role: 'USER' | 'ADMIN' | string;
  email: string;
  avatarUrl: string | null;
  birthday: string | null;
  gender: string | null;
  phone: string | null;
  city: string | null;
  bio: string | null;
  volunteerPurpose: string | null;
  goalHours: number | null;
  goalYear: number | null;
  emergencyName: string | null;
  emergencyRelationship: string | null;
  emergencyPhone: string | null;
  skills: string[];
  interests: string[];
  identityVerificationStatus: VerificationStatus;
  memberSince: string;
};
export type VerificationStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export type Stats = {
  completedActivities: number;
  upcomingActivities: number;
  serviceMinutes: number;
  serviceMinutesThisYear: number;
  donatedAmountVnd: number;
  donationCount: number;
};

export type Settings = {
  language: string;
  notificationEnabled: boolean;
  campaignNotificationEnabled: boolean;
  donationNotificationEnabled: boolean;
  attendanceNotificationEnabled: boolean;
};

export type Level = { key: string; name: string; minPoints: number };
export type Points = {
  balance: number;
  earned: number;
  level: { current: Level; next: Level | null };
  levels: Level[];
  rules: { participationBase: number; perServiceHour: number; maxServiceHours: number; completedTask: number };
};
export type PointEntry = { id: string; delta: number; source: 'PARTICIPATION' | 'TASK' | 'REDEMPTION' | 'REDEMPTION_REFUND' | 'ADJUSTMENT'; description: string; createdAt: string };
export type Gift = { id: string; title: string; description: string | null; points: number; stock: number | null; isPartner: boolean; imageUrl: string | null; imageKey: string | null; active?: boolean };
export type RedemptionStatus = 'REQUESTED' | 'PREPARING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type Redemption = { id: string; code: string; giftId: string; giftTitle: string; points: number; recipientName: string; recipientPhone: string; recipientAddress: string; status: RedemptionStatus; createdAt: string };

export type DonationStatus = 'PENDING_PAYMENT' | 'PARTIALLY_PAID' | 'SUCCESS' | 'OVERPAID' | 'EXPIRED';
export type MyDonation = {
  donationId: string;
  campaignId: string;
  campaignTitle: string;
  campaignCategory: string | null;
  campaignCoverImageUrl: string | null;
  reference: string;
  amountVnd: number;
  receivedAmountVnd: number;
  anonymous: boolean;
  message: string | null;
  donationStatus: DonationStatus;
  hasLatePayment: boolean;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
};
export type CreatedDonation = {
  donationId: string;
  campaignId: string;
  reference: string;
  status: DonationStatus;
  amountVnd: number;
  receivedAmountVnd: number;
  expiresAt: string | null;
  transferDescription: string;
  recipient: { bank: string; bankCode: string; accountNumber: string; accountHolderName: string };
  qrUrl: string;
};
export type DonationPayment = Omit<MyDonation, 'campaignCategory' | 'campaignCoverImageUrl'> & {
  /** Thông tin chuyển khoản chỉ có khi khoản này còn chờ thanh toán. */
  recipientBank: string | null;
  recipientAccountNumber: string | null;
  recipientAccountHolderName: string | null;
  transferDescription: string | null;
  qrUrl: string | null;
};
export type DonationSummary = {
  enabled: boolean;
  goalAmountVnd: number | null;
  minAmountVnd: number;
  maxAmountVnd: number;
  allowAnonymous: boolean;
  opensAt: string | null;
  closesAt: string | null;
  totalAmountVnd: number;
  successfulDonations: number;
};

export type AssignmentStatus = 'ASSIGNED' | 'IN_PROGRESS' | 'PENDING_REVIEW' | 'NEEDS_REWORK' | 'COMPLETED';
export type MyAssignment = {
  assignmentId: string;
  assignmentStatus: AssignmentStatus;
  assignmentNote: string | null;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  workLocation: string | null;
  submissionNote: string | null;
  reviewNote: string | null;
  startedAt: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  completedAt: string | null;
  taskId: string;
  taskTitle: string;
  taskDescription: string | null;
  taskInstructions: string | null;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  dueAt: string | null;
  requiresEvidence: boolean;
  campaignId: string;
  campaignTitle: string;
  campaignStatus: CampaignStatus;
  applicationStatus: ApplicationStatus;
  campaignLocationName: string | null;
  contactName: string | null;
  contactPhone: string | null;
};

export type AttendanceSettings = {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  requiresLocation: boolean;
  requiresPhoto: boolean;
  checkInOpensAt: string;
  checkInClosesAt: string;
  checkOutClosesAt: string;
};
export type MyAttendance = {
  applicationId: string;
  applicationStatus: ApplicationStatus;
  campaignId: string;
  campaignTitle: string;
  campaignStatus: CampaignStatus;
  locationName: string | null;
  startAt: string | null;
  endAt: string | null;
  positionName: string;
  settings: AttendanceSettings | null;
  attendance: {
    id: string;
    status: 'CHECKED_IN' | 'CHECKED_OUT' | 'ABSENT';
    checkInAt: string | null;
    checkInDistanceMeters: number | null;
    checkInAccuracyMeters: number | null;
    checkOutAt: string | null;
    checkOutDistanceMeters: number | null;
    checkOutAccuracyMeters: number | null;
  } | null;
};

export type AppNotification = { id: string; type: 'CAMPAIGN' | 'ATTENDANCE' | 'DONATION' | 'SYSTEM'; title: string; body: string | null; data: { campaignId?: string; managedCampaignId?: string; donationId?: string; organizationId?: string; ticketId?: string; redemptionId?: string; screen?: string } | null; readAt: string | null; createdAt: string };
export type DeviceSession = { id: string; deviceName: string | null; userAgent: string | null; createdAt: string; lastUsedAt: string; expiresAt: string; current: boolean };
export type Ticket = { id: string; subject: string; message: string; status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; reply: string | null; repliedAt?: string | null; createdAt: string };
export type PublicStats = { campaigns: number; completedCampaigns: number; volunteers: number; serviceHours: number; organizations: number; raisedAmountVnd: number; reportedSpendingVnd: number };
export type PublicOrganization = { id: string; name: string; description: string | null; logoUrl: string | null; campaignCount: number; categories: string[] };
export type MyOrganization = { id: string; name: string; description: string | null; logoUrl: string | null; verificationStatus: VerificationStatus; membershipRole: string; contactEmail?: string | null; contactPhone?: string | null };
