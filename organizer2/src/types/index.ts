export type ViewId =
  | 'overview'
  | 'events'
  | 'registrations'
  | 'teams'
  | 'fixtures'
  | 'scores'
  | 'payments'
  | 'venues'
  | 'announcements'
  | 'certificates'
  | 'analytics'
  | 'settings';

export type UserRole = 'Athlete' | 'Organizer' | 'Coach';

export type EventApprovalStatus = 'Pending' | 'Approved' | 'Rejected' | 'Published' | 'Completed' | 'Cancelled';

export interface SportEvent {
  id: string;
  eventId?: string;
  organizerId?: string;
  organizationId?: string;
  organizerName?: string;
  title: string;
  subtitle: string;
  sport: 'Football' | 'Badminton' | 'Basketball' | 'Athletics' | string;
  description?: string;
  posterUrl?: string;
  posterMediaType?: 'image' | 'video';
  latitude?: number;
  longitude?: number;
  posterPublicId?: string;
  date: string;
  registrationStartDate?: string;
  registrationDeadline?: string;
  startTime?: string;
  endTime?: string;
  daysLeft: number;
  daysLeftColor?: 'red' | 'blue';
  venue: string;
  city?: string;
  district?: string;
  state?: string;
  circuitTier?: 'District' | 'State' | 'National' | 'University';
  participationType?: 'Individual' | 'Team';
  registeredCount: number;
  totalCapacity: number;
  fee?: string;
  feeAmount?: number;
  paymentCollectionMethod?: 'razorpay' | 'upi_qr' | 'both';
  paymentQrUrl?: string;
  paymentQrPublicId?: string;
  paymentUpiId?: string;
  paymentAccountName?: string;
  eligibility?: string;
  ageGroup?: string;
  genderCategory?: 'Men' | 'Women' | 'Mixed' | 'Open';
  contactInfo?: string;
  approvalStatus?: EventApprovalStatus;
  publicationStatus?: 'unpublished' | 'published';
  status: 'Open' | 'Draft' | 'Completed' | 'In Progress' | 'pending' | 'published' | 'rejected' | 'cancelled';
  rejectionReason?: string;
  createdAt?: string;
}

export interface RegistrationApplicant {
  id: string;
  registrationId?: string;
  eventId?: string;
  athleteId?: string;
  name: string;
  email?: string;
  phone?: string;
  tournament: string;
  sport: string;
  teamOrCollege: string;
  teamName?: string;
  participationType?: 'Individual' | 'Team';
  documentsStatus: string;
  feeAmount: number;
  feeStatus: 'Paid' | 'Pending' | 'Failed' | 'Refunded' | 'Waived';
  paymentId?: string;
  paymentProofUrl?: string;
  paymentMethod?: string;
  status: 'Pending' | 'Approved' | 'Declined';
  rejectionReason?: string;
  checkedIn?: boolean;
  bibNumber?: string;
  laneInfo?: string;
  appliedAt: string;
}

export interface ActivityItem {
  id: string;
  text: string;
  timeAgo: string;
  type: 'registration' | 'payment' | 'venue' | 'schedule';
}

export interface TeamRoster {
  id: string;
  initials: string;
  colorClass: string;
  name: string;
  coach: string;
  athleteCount: number;
  sportsBreakdown: { sport: string; count: number }[];
}

export interface MatchScore {
  id: string;
  eventId?: string;
  title: string;
  venueCourt: string;
  teamA: string;
  scoreA: number;
  teamB: string;
  scoreB: number;
  status: 'Live' | 'Scheduled' | 'Completed';
  round: string;
  matchDate?: string;
  matchTime?: string;
}

export interface VenueResource {
  id: string;
  name: string;
  status: 'In Use' | 'Available' | 'Maintenance';
  description: string;
  currentBooking: string;
  utilizationPercent: number;
  capacity?: number;
}
