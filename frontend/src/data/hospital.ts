export interface Specialty {
  id: string;
  name: string;
  summary: string;
  details: string;
}

export interface Doctor {
  id: string;
  initials: string;
  name: string;
  role: string;
  specialty: string;
}

export interface PatientQuestion {
  id: string;
  question: string;
  answer: string;
}

export const heroImage = '/hero-care.jpg';

export const specialties: Specialty[] = [
  {
    id: 'general-medicine',
    name: 'General medicine',
    summary: 'A thoughtful first step for your everyday health.',
    details:
      'Preventive check-ups, ongoing condition management, and clear referrals when specialist care is needed.',
  },
  {
    id: 'heart-care',
    name: 'Heart care',
    summary: 'Support for the heart of your health.',
    details:
      'Cardiovascular diagnostics, blood pressure and lipid management, and long-term cardiac follow-up.',
  },
  {
    id: 'bone-joint-care',
    name: 'Bone & joint care',
    summary: 'Helping you move through life with confidence.',
    details:
      'Assessment for joint pain, sports injuries, mobility concerns, and coordinated physiotherapy.',
  },
  {
    id: 'womens-health',
    name: "Women's health",
    summary: 'Personal care through every stage of life.',
    details:
      'Routine screening, reproductive and hormonal support, and dedicated consultations in a calm setting.',
  },
  {
    id: 'childrens-health',
    name: 'Children’s health',
    summary: 'A little extra care for your little ones.',
    details:
      'Developmental check-ups, childhood illnesses, and gentle family-centred paediatric consultations.',
  },
  {
    id: 'neurology',
    name: 'Neurology',
    summary: 'Expert attention for complex concerns.',
    details:
      'Evaluation of headaches, nerve symptoms, sleep or memory changes with clear diagnostic next steps.',
  },
];

export const doctors: Doctor[] = [
  {
    id: 'eleanor-hayes',
    initials: 'EH',
    name: 'Dr. Eleanor Hayes',
    role: 'General medicine physician',
    specialty: 'General medicine',
  },
  {
    id: 'daniel-brooks',
    initials: 'DB',
    name: 'Dr. Daniel Brooks',
    role: 'Cardiology specialist',
    specialty: 'Heart care',
  },
  {
    id: 'maya-patel',
    initials: 'MP',
    name: 'Dr. Maya Patel',
    role: 'Paediatric specialist',
    specialty: 'Children’s health',
  },
];

export const patientQuestions: PatientQuestion[] = [
  {
    id: 'request-appointment',
    question: 'How do I request an appointment?',
    answer:
      'Use the appointment request form above to share your contact details and preferred specialty. Our coordination team will follow up to confirm an available time.',
  },
  {
    id: 'what-to-bring',
    question: 'What should I bring to my visit?',
    answer:
      'Please bring a photo ID, your insurance details if applicable, a list of current medications, and any recent test results or referral notes.',
  },
  {
    id: 'health-insurance',
    question: 'Can I use my health insurance?',
    answer:
      'We accept most major health insurance plans. When our team confirms your visit, we can help verify coverage and answer billing questions.',
  },
  {
    id: 'urgent-help',
    question: 'What if I need urgent medical help?',
    answer:
      'This website is for routine enquiries only and is not monitored for emergencies. For urgent symptoms or medical emergencies, call your local emergency number immediately.',
  },
];
