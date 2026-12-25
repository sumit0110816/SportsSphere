export interface Scholarship {
    id?: string;
    _id?: string;
    title: string;
    provider: string;
    grant: string;
    description: string;
    deadline: string;
    eligibility: string;
    slots: string;
    sport?: string;
    status: 'open' | 'closed';
    createdAt: string;
}
