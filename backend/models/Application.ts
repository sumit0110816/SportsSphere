export interface UploadedDocument {
    name: string;
    type: string;
    dataUrl: string;
    formatValid?: boolean;
}

export interface DocumentValidationSummary {
    achievementCertsValid: boolean;
    casteIncomeCertValid: boolean;
    allValid: boolean;
    notes: string;
}

export interface Application {
    id?: string;
    _id?: string;
    scholarshipId: string;
    scholarshipTitle?: string;
    athleteName: string;
    athleteEmail: string;
    sport?: string;
    college?: string;
    gpa: string;
    casteCategory: string;
    annualFamilyIncome: string;
    achievements: string;
    achievementCertificates: UploadedDocument[];
    casteIncomeCertificate: UploadedDocument;
    documentValidation?: DocumentValidationSummary;
    rejectionReason?: string;
    statement?: string;
    status: 'pending' | 'approved' | 'rejected';
    submittedAt: string;
    reviewedAt?: string;
}
