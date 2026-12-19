export type Locale = 'en' | 'bn';

export interface Translations {
  brand: {
    name: string;
    subtitle: string;
  };
  nav: {
    overview: string;
    patientMemory: string;
    doctorBriefing: string;
    addVisit: string;
    demoBadge: string;
    runDemoCta: string;
    langEn: string;
    langBn: string;
  };
  hero: {
    eyebrow: string;
    titleLine1: string;
    titleLine2Prefix: string;
    titleLine2Serif: string;
    subtext: string;
    cta: string;
    overlayCard: string;
    overlayBadge: string;
    shortcuts: {
      index: string;
      title: string;
      subtitle: string;
      href: string;
    }[];
    scrollLabel: string;
  };
  memory: {
    eyebrow: string;
    titleLine1: string;
    titleLine2Serif: string;
    aside: string;
    hospitalSwitcherLabel: string;
    activeContextPrefix: string;
    cards: {
      allergiesTitle: string;
      allergiesEmpty: string;
      allergiesCountLabel: string;
      medicinesTitle: string;
      medicinesEmpty: string;
      medicinesActiveNote: string;
      labsTitle: string;
      labsEmpty: string;
      labsRecentTag: string;
      visitsTitle: string;
      visitsSummary: string;
      consentTitle: string;
      consentGranted: string;
      consentPaused: string;
      consentToggleEnable: string;
      consentTogglePause: string;
      deleteHistoryBtn: string;
      deleteConfirmTitle: string;
      deleteConfirmDesc: string;
      deleteConfirmAction: string;
      deleteCancelAction: string;
      resetDemoBtn: string;
      languageTitle: string;
      languageSummary: string;
      languageHint: string;
    };
    deletedBanner: string;
  };
  briefing: {
    eyebrow: string;
    titleLine1: string;
    titleLine2Serif: string;
    subtitle: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    quickChips: string[];
    proposedLabel: string;
    proposedPlaceholder: string;
    generateBtn: string;
    generatingBtn: string;
    sourceTagLive: string;
    sourceTagDemo: string;
    redAlertTitle: string;
    amberAlertTitle: string;
    noClashNote: string;
    colAllergies: string;
    colActiveMeds: string;
    colRecentTests: string;
    stopChangeDoseBtn: string;
    editDosePrompt: string;
    stopDoseBtn: string;
    saveDoseBtn: string;
    cancelBtn: string;
    within30DaysBadge: string;
    emptyColumn: string;
    consentBlockedMsg: string;
  };
  timeline: {
    eyebrow: string;
    titleLine1: string;
    titleLine2Serif: string;
    searchLabel: string;
    searchPlaceholder: string;
    filters: {
      all: string;
      allergies: string;
      labs: string;
      corrections: string;
    };
    statusLabels: {
      Active: string;
      Superseded: string;
      'Allergy Recorded': string;
      Corrected: string;
    };
    editCorrectBtn: string;
    saveCorrectionBtn: string;
    cancelEditBtn: string;
    correctionLabel: string;
    emptyState: string;
    clearFilters: string;
    sampleNote: string;
  };
  addVisit: {
    eyebrow: string;
    titleLine1: string;
    titleLine2Prefix: string;
    titleLine2Serif: string;
    description: string;
    privacyNoteLine1: string;
    privacyNoteLine2: string;
    disclaimerNote: string;
    tabs: {
      text: string;
      voice: string;
      scan: string;
    };
    fields: {
      hospital: string;
      date: string;
      diagnosis: string;
      diagnosisPlaceholder: string;
      medicines: string;
      medicinesPlaceholder: string;
      allergies: string;
      allergiesPlaceholder: string;
      labTests: string;
      labTestsPlaceholder: string;
    };
    voice: {
      title: string;
      subtitle: string;
      languageLabel: string;
      startBtn: string;
      stopBtn: string;
      unsupported: string;
      transcriptPlaceholder: string;
      applyToFormBtn: string;
      samplePhraseBtn: string;
    };
    scan: {
      title: string;
      subtitle: string;
      dropHint: string;
      fileSelected: string;
      extracting: string;
      extractedNotice: string;
      noFileBtn: string;
    };
    consentLabel: string;
    saveBtn: string;
    savingBtn: string;
    footnote: string;
    successTitle: string;
    successDesc: string;
    addAnotherBtn: string;
    errorGeneric: string;
    errorConsent: string;
    errorDiagnosis: string;
  };
  faq: {
    eyebrow: string;
    titleLine1: string;
    titleLine2Serif: string;
    subtitle: string;
    cta: string;
    items: { id: string; question: string; answer: string }[];
  };
  footer: {
    taglineLine1: string;
    taglineLine2Serif: string;
    nav: {
      patientMemory: string;
      doctorBriefing: string;
      visitTimeline: string;
      addVisit: string;
    };
    copyright: string;
    demoNote: string;
    disclaimer: string;
  };
}

export const translations: Record<Locale, Translations> = {
  en: {
    brand: {
      name: 'carebridge',
      subtitle: 'CONTINUITY OF CARE',
    },
    nav: {
      overview: 'Overview',
      patientMemory: 'Patient Memory',
      doctorBriefing: 'Doctor Briefing',
      addVisit: 'Add Visit',
      demoBadge: 'Demo Mode: Test Data',
      runDemoCta: 'Run 30s Demo',
      langEn: 'English',
      langBn: 'বাংলা',
    },
    hero: {
      eyebrow: 'ONE RECORD. EVERY HOSPITAL.',
      titleLine1: 'Your history.',
      titleLine2Prefix: 'Every',
      titleLine2Serif: 'doctor.',
      subtext:
        'No more lost prescriptions between SSKM, NRS, and private clinics. A 30-second medical briefing built with Geniffy memory.',
      cta: 'Open Doctor Briefing',
      overlayCard: '30-second OPD summary. Zero lost history.',
      overlayBadge: 'Consent-first patient memory',
      shortcuts: [
        {
          index: '01',
          title: 'Patient memory',
          subtitle: 'Allergies, active doses & recent labs.',
          href: '#patient-memory',
        },
        {
          index: '02',
          title: 'Doctor briefing',
          subtitle: '30-second clash & duplicate check.',
          href: '#doctor-briefing',
        },
        {
          index: '03',
          title: 'Add a visit',
          subtitle: 'Text, voice note, or prescription scan.',
          href: '#add-visit',
        },
      ],
      scrollLabel: 'CONTINUITY ACROSS KOLKATA HOSPITALS',
    },
    memory: {
      eyebrow: '01 / PATIENT MEMORY',
      titleLine1: 'What travels',
      titleLine2Serif: 'with you.',
      aside:
        'Live summary of your active Geniffy patient passport across SSKM, NRS, Calcutta Medical College, and private clinics.',
      hospitalSwitcherLabel: 'Current Hospital Context',
      activeContextPrefix: 'Viewing passport at',
      cards: {
        allergiesTitle: 'Critical Allergies',
        allergiesEmpty: 'No active drug allergies recorded.',
        allergiesCountLabel: 'active',
        medicinesTitle: 'Active Medicines',
        medicinesEmpty: 'No active medicines currently listed.',
        medicinesActiveNote: 'Current doses only · retired doses tagged in timeline',
        labsTitle: 'Recent Lab Tests',
        labsEmpty: 'No recent lab results recorded.',
        labsRecentTag: 'Within 30 days',
        visitsTitle: 'Past Visits & Hospitals',
        visitsSummary: 'Recorded OPD & clinic encounters carried across Kolkata.',
        consentTitle: 'Consent & Privacy',
        consentGranted: 'Consent active — doctors can read your 30s briefing.',
        consentPaused: 'Sharing paused — briefing access is locked.',
        consentToggleEnable: 'Enable Sharing',
        consentTogglePause: 'Pause Sharing',
        deleteHistoryBtn: 'Delete My History',
        deleteConfirmTitle: 'Delete all test memory from this passport?',
        deleteConfirmDesc:
          'This calls Geniffy forget_space() to wipe all stored allergies, medicines, lab tests, and visit history for this test patient.',
        deleteConfirmAction: 'Yes, delete history',
        deleteCancelAction: 'Keep history',
        resetDemoBtn: 'Restore Demo Patient',
        languageTitle: 'Language Support',
        languageSummary: 'Switch interface & OPD summary language anytime.',
        languageHint: 'Supports English & বাংলা (en-IN / bn-IN voice ready)',
      },
      deletedBanner:
        'Patient memory space cleared via forget_space(). Restore sample data or capture a new visit below.',
    },
    briefing: {
      eyebrow: '02 / LIVE BRIEFING',
      titleLine1: 'More than records.',
      titleLine2Serif: 'A 30-second briefing.',
      subtitle:
        'Ask Geniffy memory before prescribing. Automatically flags drug-allergy clashes and duplicate tests done within the last 30 days.',
      reasonLabel: "Reason for today's visit?",
      reasonPlaceholder: 'e.g. Throat infection & fever',
      quickChips: ['Throat infection & fever', 'Follow-up', 'Routine check'],
      proposedLabel: 'Proposed new prescription / test? (optional)',
      proposedPlaceholder: 'e.g. Amoxicillin 500mg, HbA1c Test',
      generateBtn: 'Generate Briefing',
      generatingBtn: 'Generating Briefing…',
      sourceTagLive: 'Geniffy live briefing',
      sourceTagDemo: 'Demo memory simulation',
      redAlertTitle: 'Allergy Clash Detected',
      amberAlertTitle: 'Duplicate Lab Test Warning (Last 30 Days)',
      noClashNote:
        'No allergy clash or recent duplicate test found for the proposed items.',
      colAllergies: 'Critical Allergies',
      colActiveMeds: 'Active Medicines',
      colRecentTests: 'Recent Lab Tests',
      stopChangeDoseBtn: 'Stop / Change Dose',
      editDosePrompt: 'Update dose (calls correct())',
      stopDoseBtn: 'Mark Stopped',
      saveDoseBtn: 'Save Dose',
      cancelBtn: 'Cancel',
      within30DaysBadge: 'Done <30d ago',
      emptyColumn: 'None recorded',
      consentBlockedMsg:
        'Patient sharing consent is paused in Section 01. Re-enable consent to generate a doctor briefing.',
    },
    timeline: {
      eyebrow: '03 / VISIT TIMELINE',
      titleLine1: 'Every visit.',
      titleLine2Serif: 'Always connected.',
      searchLabel: 'Search hospital, diagnosis, medicine, or lab',
      searchPlaceholder: 'Search SSKM, NRS, Penicillin, HbA1c…',
      filters: {
        all: 'All visits',
        allergies: 'Allergies',
        labs: 'Lab Tests',
        corrections: 'Corrections',
      },
      statusLabels: {
        Active: 'Active',
        Superseded: 'Superseded',
        'Allergy Recorded': 'Allergy Recorded',
        Corrected: 'Corrected',
      },
      editCorrectBtn: 'Edit / Correct',
      saveCorrectionBtn: 'Save Correction',
      cancelEditBtn: 'Cancel',
      correctionLabel: 'Corrected note / updated details',
      emptyState: 'No matching visits or records found.',
      clearFilters: 'Clear filters',
      sampleNote:
        'Synthetic Kolkata OPD test data only (SSKM, NRS, Calcutta Medical College, Private Clinics). Never enter real patient PII.',
    },
    addVisit: {
      eyebrow: '04 / ADD A VISIT',
      titleLine1: 'Capture a',
      titleLine2Prefix: 'new',
      titleLine2Serif: 'visit.',
      description:
        'Log a consultation by typing, speaking in English or বাংলা, or uploading a prescription photo so the next hospital never starts blind.',
      privacyNoteLine1: 'Test data only · consent required before saving.',
      privacyNoteLine2: 'Do not enter real Aadhaar, phone, or patient names.',
      disclaimerNote:
        'Stored in this patient’s scoped Geniffy memory space so the next OPD doctor gets a 30-second briefing.',
      tabs: {
        text: 'Text Entry',
        voice: 'Voice Note',
        scan: 'Scan Prescription',
      },
      fields: {
        hospital: 'Hospital / Clinic',
        date: 'Visit Date',
        diagnosis: 'Diagnosis / Clinical Reason',
        diagnosisPlaceholder: 'e.g. Post-viral bronchitis & persistent cough',
        medicines: 'Prescribed Medicines (comma-separated)',
        medicinesPlaceholder: 'e.g. Azithromycin 500mg OD, Salbutamol inhaler',
        allergies: 'New Allergy Flag (optional)',
        allergiesPlaceholder: 'e.g. Ibuprofen — Gastric irritation',
        labTests: 'Lab Tests Ordered / Done (optional)',
        labTestsPlaceholder: 'e.g. CBC, Chest X-Ray',
      },
      voice: {
        title: 'Dictate visit summary',
        subtitle:
          'Speak naturally in English (India) or বাংলা (India) and apply to the visit fields.',
        languageLabel: 'Speech language',
        startBtn: 'Start Voice Note',
        stopBtn: 'Stop Listening',
        unsupported:
          'Web Speech API is unavailable in this browser. You can type or insert a sample transcript below.',
        transcriptPlaceholder: 'Your dictated OPD note will appear here…',
        applyToFormBtn: 'Fill Visit Fields from Note',
        samplePhraseBtn: 'Insert Sample Dictation',
      },
      scan: {
        title: 'Upload prescription photo',
        subtitle:
          'Sends image to /api/extract-prescription (or runs local demo extraction when offline).',
        dropHint: 'Click to choose a prescription image (.jpg, .png, .webp)',
        fileSelected: 'Selected file:',
        extracting: 'Extracting prescription fields…',
        extractedNotice:
          'Fields pre-filled from prescription scan. Review before saving.',
        noFileBtn: 'Simulate Sample Prescription Scan',
      },
      consentLabel: 'I confirm patient consent (Test Data Only)',
      saveBtn: 'Save to Patient Memory',
      savingBtn: 'Saving to Memory…',
      footnote:
        'Demo patient passport only. Always verify clinical decisions with a qualified doctor.',
      successTitle: 'Visit saved to Patient Memory.',
      successDesc:
        'The new encounter is now live in Section 01, Section 02 briefings, and the Section 03 visit timeline.',
      addAnotherBtn: 'Log another visit',
      errorGeneric: 'Could not save visit. Please check your input and try again.',
      errorConsent: 'Please confirm patient consent (Test Data Only) first.',
      errorDiagnosis: 'Please enter a diagnosis or clinical reason.',
    },
    faq: {
      eyebrow: '05 / CAREBRIDGE GUIDE',
      titleLine1: 'Clear memory.',
      titleLine2Serif: 'Safer care.',
      subtitle: 'How CareBridge keeps Kolkata hospital visits connected.',
      cta: 'Log a test visit',
      items: [
        {
          id: 'sskm-nrs',
          question: 'How does CareBridge stop drug-allergy clashes between hospitals?',
          answer:
            'When an allergy like Penicillin is saved during an SSKM visit, the next doctor at NRS or a private clinic runs a 30-second Geniffy briefing() with their proposed prescription (such as Amoxicillin 500mg) and immediately sees a red clash alert.',
        },
        {
          id: 'duplicate-tests',
          question: 'Why does it highlight lab tests from the last 30 days?',
          answer:
            'Patients moving between government OPDs and private clinics often repeat costly blood tests like HbA1c or Lipid Profile unnecessarily. CareBridge flags tests completed within the last 30 days in amber.',
        },
        {
          id: 'corrections',
          question: 'What happens when a medicine is stopped or a dose changes?',
          answer:
            'Using "Stop / Change Dose" or "Edit / Correct" calls Geniffy correct() so outdated prescriptions are marked Superseded instead of confusing the next doctor with stale doses.',
        },
        {
          id: 'privacy',
          question: 'How does patient consent and Delete My History work?',
          answer:
            'Every patient has an isolated Geniffy space. Sharing can be paused anytime in Section 01, and clicking "Delete My History" triggers forget_space() to erase all stored records.',
        },
      ],
    },
    footer: {
      taglineLine1: 'One record.',
      taglineLine2Serif: 'Every doctor.',
      nav: {
        patientMemory: 'Patient Memory',
        doctorBriefing: 'Doctor Briefing',
        visitTimeline: 'Visit Timeline',
        addVisit: 'Add Visit',
      },
      copyright: '© 2026 CareBridge · Continuity of Care Patient Passport',
      demoNote:
        'Demo Mode uses synthetic Kolkata OPD test data. Powered by Geniffy memory.',
      disclaimer:
        'Demonstration prototype only — not a certified medical record or emergency service. For medical emergencies, call your local emergency number.',
    },
  },
  bn: {
    brand: {
      name: 'carebridge',
      subtitle: 'নিরবচ্ছিন্ন চিকিৎসা সেবা',
    },
    nav: {
      overview: 'সংক্ষিপ্ত বিবরণ',
      patientMemory: 'রোগীর মেমোরি',
      doctorBriefing: 'ডাক্তার ব্রিফিং',
      addVisit: 'নতুন ভিজিট',
      demoBadge: 'ডেমো মোড: টেস্ট ডেটা',
      runDemoCta: '৩০ সেকেন্ড ডেমো চালান',
      langEn: 'English',
      langBn: 'বাংলা',
    },
    hero: {
      eyebrow: 'একটি রেকর্ড। প্রতিটি হাসপাতাল।',
      titleLine1: 'আপনার চিকিৎসা ইতিহাস।',
      titleLine2Prefix: 'প্রতিটি',
      titleLine2Serif: 'ডাক্তারের কাছে।',
      subtext:
        'এসএসকেএম, এনআরএস এবং প্রাইভেট ক্লিনিকের মধ্যে আর প্রেসক্রিপশন হারানোর ভয় নেই। জেনিফি মেমোরি দিয়ে তৈরি ৩০ সেকেন্ডের মেডিকেল ব্রিফিং।',
      cta: 'ডাক্তার ব্রিফিং খুলুন',
      overlayCard: '৩০ সেকেন্ডের ওপিডি সারাংশ। কোনো ইতিহাস হারাবে না।',
      overlayBadge: 'সম্মতি-নির্ভর রোগীর মেমোরি',
      shortcuts: [
        {
          index: '০১',
          title: 'রোগীর মেমোরি',
          subtitle: 'অ্যালার্জি, চলমান ওষুধ ও সাম্প্রতিক টেস্ট।',
          href: '#patient-memory',
        },
        {
          index: '০২',
          title: 'ডাক্তার ব্রিফিং',
          subtitle: '৩০ সেকেন্ডে ওষুধ ও টেস্ট যাচাই।',
          href: '#doctor-briefing',
        },
        {
          index: '০৩',
          title: 'ভিজিট যোগ করুন',
          subtitle: 'টেক্সট, ভয়েস নোট বা প্রেসক্রিপশন স্ক্যান।',
          href: '#add-visit',
        },
      ],
      scrollLabel: 'কলকাতার হাসপাতালগুলোর মধ্যে নিরবচ্ছিন্ন সংযোগ',
    },
    memory: {
      eyebrow: '০১ / রোগীর মেমোরি',
      titleLine1: 'যা আপনার',
      titleLine2Serif: 'সাথে থাকে।',
      aside:
        'এসএসকেএম, এনআরএস, কলকাতা মেডিকেল কলেজ এবং প্রাইভেট ক্লিনিক জুড়ে সক্রিয় জেনিফি মেমোরির সংক্ষিপ্ত চিত্র।',
      hospitalSwitcherLabel: 'বর্তমান হাসপাতালের প্রেক্ষাপট',
      activeContextPrefix: 'পাসপোর্ট দেখা হচ্ছে:',
      cards: {
        allergiesTitle: 'গুরুতর অ্যালার্জি',
        allergiesEmpty: 'কোনো সক্রিয় ওষুধের অ্যালার্জি নেই।',
        allergiesCountLabel: 'টি সক্রিয়',
        medicinesTitle: 'চলমান ওষুধ',
        medicinesEmpty: 'বর্তমানে কোনো চলমান ওষুধ নেই।',
        medicinesActiveNote: 'শুধু বর্তমান ডোজ · বন্ধ হওয়া ওষুধ টাইমলাইনে আছে',
        labsTitle: 'সাম্প্রতিক ল্যাব টেস্ট',
        labsEmpty: 'সাম্প্রতিক কোনো ল্যাব টেস্টের তথ্য নেই।',
        labsRecentTag: 'গত ৩০ দিনের মধ্যে',
        visitsTitle: 'পূর্ববর্তী ভিজিট ও হাসপাতাল',
        visitsSummary: 'কলকাতা জুড়ে নথিভুক্ত ওপিডি ও ক্লিনিক ভিজিট।',
        consentTitle: 'সম্মতি ও গোপনীয়তা',
        consentGranted: 'সম্মতি সক্রিয় — ডাক্তার ৩০ সেকেন্ডের ব্রিফিং দেখতে পারবেন।',
        consentPaused: 'শেয়ারিং বন্ধ আছে — ব্রিফিং অ্যাক্সেস লক করা হয়েছে।',
        consentToggleEnable: 'শেয়ারিং চালু করুন',
        consentTogglePause: 'শেয়ারিং বিরতি দিন',
        deleteHistoryBtn: 'আমার ইতিহাস মুছুন',
        deleteConfirmTitle: 'এই পাসপোর্টের সব টেস্ট মেমোরি মুছে ফেলবেন?',
        deleteConfirmDesc:
          'এটি Geniffy forget_space() কল করে এই টেস্ট রোগীর সব অ্যালার্জি, ওষুধ, টেস্ট এবং ভিজিট ইতিহাস মুছে দেবে।',
        deleteConfirmAction: 'হ্যাঁ, ইতিহাস মুছুন',
        deleteCancelAction: 'ইতিহাস রাখুন',
        resetDemoBtn: 'ডেমো রোগী ফিরিয়ে আনুন',
        languageTitle: 'ভাষা সহায়তা',
        languageSummary: 'যেকোনো সময় ইন্টারফেস ও ওপিডি সারাংশের ভাষা বদলান।',
        languageHint: 'English ও বাংলা (en-IN / bn-IN ভয়েস সাপোর্ট)',
      },
      deletedBanner:
        'forget_space() এর মাধ্যমে রোগীর মেমোরি মুছে ফেলা হয়েছে। নিচে ডেমো ডেটা ফিরিয়ে আনুন বা নতুন ভিজিট যোগ করুন।',
    },
    briefing: {
      eyebrow: '০২ / লাইভ ব্রিফিং',
      titleLine1: 'শুধু ফাইল নয়।',
      titleLine2Serif: '৩০ সেকেন্ডের ব্রিফিং।',
      subtitle:
        'প্রেসক্রিপশন লেখার আগে জেনিফি মেমোরি জিজ্ঞাসা করুন। ওষুধ-অ্যালার্জি সংঘাত এবং গত ৩০ দিনের মধ্যে হওয়া ডুপ্লিকেট টেস্ট স্বয়ংক্রিয়ভাবে দেখায়।',
      reasonLabel: 'আজকের ভিজিটের কারণ কী?',
      reasonPlaceholder: 'যেমন: গলা ব্যথা ও জ্বর',
      quickChips: ['গলা ব্যথা ও জ্বর', 'ফলো-আপ', 'নিয়মিত পরীক্ষা'],
      proposedLabel: 'নতুন প্রস্তাবিত ওষুধ / টেস্ট? (ঐচ্ছিক)',
      proposedPlaceholder: 'যেমন: Amoxicillin 500mg, HbA1c Test',
      generateBtn: 'ব্রিফিং তৈরি করুন',
      generatingBtn: 'ব্রিফিং তৈরি হচ্ছে…',
      sourceTagLive: 'জেনিফি লাইভ ব্রিফিং',
      sourceTagDemo: 'ডেমো মেমোরি সিমুলেশন',
      redAlertTitle: 'ওষুধ-অ্যালার্জি সংঘাত শনাক্ত হয়েছে',
      amberAlertTitle: 'ডুপ্লিকেট ল্যাব টেস্ট সতর্কতা (গত ৩০ দিন)',
      noClashNote:
        'প্রস্তাবিত ওষুধ বা টেস্টের সাথে কোনো অ্যালার্জি সংঘাত বা সাম্প্রতিক ডুপ্লিকেট পাওয়া যায়নি।',
      colAllergies: 'গুরুতর অ্যালার্জি',
      colActiveMeds: 'চলমান ওষুধ',
      colRecentTests: 'সাম্প্রতিক ল্যাব টেস্ট',
      stopChangeDoseBtn: 'বন্ধ / ডোজ পরিবর্তন',
      editDosePrompt: 'ডোজ আপডেট করুন (correct() কল হবে)',
      stopDoseBtn: 'বন্ধ চিহ্নিত করুন',
      saveDoseBtn: 'ডোজ সংরক্ষণ',
      cancelBtn: 'বাতিল',
      within30DaysBadge: '৩০ দিনের মধ্যে হয়েছে',
      emptyColumn: 'কোনো তথ্য নেই',
      consentBlockedMsg:
        'সেকশন ০১-এ রোগীর শেয়ারিং সম্মতি বন্ধ আছে। ডাক্তার ব্রিফিং দেখতে সম্মতি চালু করুন।',
    },
    timeline: {
      eyebrow: '০৩ / ভিজিট টাইমলাইন',
      titleLine1: 'প্রতিটি ভিজিট।',
      titleLine2Serif: 'সর্বদা সংযুক্ত।',
      searchLabel: 'হাসপাতাল, রোগ নির্ণয়, ওষুধ বা টেস্ট খুঁজুন',
      searchPlaceholder: 'SSKM, NRS, Penicillin, HbA1c খুঁজুন…',
      filters: {
        all: 'সব ভিজিট',
        allergies: 'অ্যালার্জি',
        labs: 'ল্যাব টেস্ট',
        corrections: 'সংশোধন',
      },
      statusLabels: {
        Active: 'সক্রিয়',
        Superseded: 'প্রতিস্থাপিত',
        'Allergy Recorded': 'অ্যালার্জি নথিভুক্ত',
        Corrected: 'সংশোধিত',
      },
      editCorrectBtn: 'সম্পাদনা / সংশোধন',
      saveCorrectionBtn: 'সংশোধন সংরক্ষণ',
      cancelEditBtn: 'বাতিল',
      correctionLabel: 'সংশোধিত নোট / আপডেটেড তথ্য',
      emptyState: 'মিল থাকা কোনো ভিজিট বা রেকর্ড পাওয়া যায়নি।',
      clearFilters: 'ফিল্টার মুছুন',
      sampleNote:
        'শুধুমাত্র কাল্পনিক কলকাতা ওপিডি টেস্ট ডেটা (SSKM, NRS, Calcutta Medical College, Private Clinics)। বাস্তব রোগীর ব্যক্তিগত তথ্য দেবেন না।',
    },
    addVisit: {
      eyebrow: '০৪ / নতুন ভিজিট যোগ',
      titleLine1: 'নতুন ভিজিট',
      titleLine2Prefix: 'নথিভুক্ত',
      titleLine2Serif: 'করুন।',
      description:
        'টাইপ করে, English বা বাংলায় ভয়েস নোট দিয়ে, অথবা প্রেসক্রিপশনের ছবি আপলোড করে ভিজিট সংরক্ষণ করুন যাতে পরের হাসপাতাল সব তথ্য পায়।',
      privacyNoteLine1: 'শুধু টেস্ট ডেটা · সংরক্ষণের আগে সম্মতি প্রয়োজন।',
      privacyNoteLine2: 'বাস্তব আধার, ফোন বা রোগীর নাম দেবেন না।',
      disclaimerNote:
        'রোগীর জেনিফি মেমোরি স্পেসে সংরক্ষিত হয় যাতে পরবর্তী ওপিডি ডাক্তার ৩০ সেকেন্ডের ব্রিফিং পান।',
      tabs: {
        text: 'টেক্সট এন্ট্রি',
        voice: 'ভয়েস নোট',
        scan: 'প্রেসক্রিপশন স্ক্যান',
      },
      fields: {
        hospital: 'হাসপাতাল / ক্লিনিক',
        date: 'ভিজিটের তারিখ',
        diagnosis: 'রোগ নির্ণয় / ক্লিনিক্যাল কারণ',
        diagnosisPlaceholder: 'যেমন: ভাইরাল পরবর্তী ব্রঙ্কাইটিস ও কাশি',
        medicines: 'নির্ধারিত ওষুধ (কমা দিয়ে আলাদা)',
        medicinesPlaceholder: 'যেমন: Azithromycin 500mg OD, Salbutamol inhaler',
        allergies: 'নতুন অ্যালার্জি সতর্কতা (ঐচ্ছিক)',
        allergiesPlaceholder: 'যেমন: Ibuprofen — পেটের জ্বালা',
        labTests: 'ল্যাব টেস্ট (ঐচ্ছিক)',
        labTestsPlaceholder: 'যেমন: CBC, Chest X-Ray',
      },
      voice: {
        title: 'ভিজিটের সারাংশ বলুন',
        subtitle:
          'English (India) অথবা বাংলা (India)-তে বলুন এবং ভিজিট ফর্মে প্রয়োগ করুন।',
        languageLabel: 'ভয়েস ভাষা',
        startBtn: 'ভয়েস নোট শুরু করুন',
        stopBtn: 'শোনা বন্ধ করুন',
        unsupported:
          'এই ব্রাউজারে Web Speech API সমর্থিত নয়। নিচে টাইপ করুন অথবা নমুনা নোট ব্যবহার করুন।',
        transcriptPlaceholder: 'আপনার বলা ওপিডি নোট এখানে দেখা যাবে…',
        applyToFormBtn: 'নোট থেকে ফর্ম পূরণ করুন',
        samplePhraseBtn: 'নমুনা ডিকটেশন দিন',
      },
      scan: {
        title: 'প্রেসক্রিপশনের ছবি আপলোড করুন',
        subtitle:
          '/api/extract-prescription-এ ছবি পাঠায় (অফলাইনে থাকলে স্থানীয় ডেমো এক্সট্র্যাকশন চলে)।',
        dropHint: 'প্রেসক্রিপশনের ছবি নির্বাচন করতে ক্লিক করুন (.jpg, .png, .webp)',
        fileSelected: 'নির্বাচিত ফাইল:',
        extracting: 'প্রেসক্রিপশন থেকে তথ্য পড়া হচ্ছে…',
        extractedNotice:
          'প্রেসক্রিপশন স্ক্যান থেকে ফর্ম পূরণ হয়েছে। সংরক্ষণের আগে যাচাই করুন।',
        noFileBtn: 'নমুনা প্রেসক্রিপশন স্ক্যান চালান',
      },
      consentLabel: 'আমি রোগীর সম্মতি নিশ্চিত করছি (শুধুমাত্র টেস্ট ডেটা)',
      saveBtn: 'রোগীর মেমোরিতে সংরক্ষণ করুন',
      savingBtn: 'মেমোরিতে সংরক্ষণ হচ্ছে…',
      footnote:
        'শুধুমাত্র ডেমো পাসপোর্ট। সর্বদা যোগ্য ডাক্তারের পরামর্শে সিদ্ধান্ত নিন।',
      successTitle: 'ভিজিট রোগীর মেমোরিতে সংরক্ষিত হয়েছে।',
      successDesc:
        'নতুন ভিজিটটি এখন সেকশন ০১, সেকশন ০২ ব্রিফিং এবং সেকশন ০৩ ভিজিট টাইমলাইনে যুক্ত হয়েছে।',
      addAnotherBtn: 'আরেকটি ভিজিট যোগ করুন',
      errorGeneric: 'ভিজিট সংরক্ষণ করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।',
      errorConsent: 'প্রথমে রোগীর সম্মতি (শুধুমাত্র টেস্ট ডেটা) নিশ্চিত করুন।',
      errorDiagnosis: 'অনুগ্রহ করে রোগ নির্ণয় বা ভিজিটের কারণ লিখুন।',
    },
    faq: {
      eyebrow: '০৫ / কেয়ারব্রিজ নির্দেশিকা',
      titleLine1: 'স্বচ্ছ মেমোরি।',
      titleLine2Serif: 'নিরাপদ চিকিৎসা।',
      subtitle: 'কলকাতার হাসপাতালগুলোর মধ্যে কেয়ারব্রিজ কীভাবে সংযোগ রাখে।',
      cta: 'একটি টেস্ট ভিজিট যোগ করুন',
      items: [
        {
          id: 'sskm-nrs',
          question: 'এক হাসপাতাল থেকে আরেক হাসপাতালে ওষুধ-অ্যালার্জি সংঘাত কীভাবে আটকায়?',
          answer:
            'এসএসকেএম ভিজিটে পেনিসিলিন অ্যালার্জি সংরক্ষিত থাকলে, পরের ডাক্তার এনআরএস বা ক্লিনিকে Amoxicillin 500mg প্রস্তাব করলে জেনিফি briefing() সাথে সাথে লাল সতর্কতা দেখায়।',
        },
        {
          id: 'duplicate-tests',
          question: 'গত ৩০ দিনের ল্যাব টেস্ট আলাদা করে কেন দেখানো হয়?',
          answer:
            'সরকারি ওপিডি ও প্রাইভেট ক্লিনিকের মধ্যে রোগীরা প্রায়ই একই HbA1c বা রক্ত পরীক্ষা অকারণে বারবার করান। কেয়ারব্রিজ ৩০ দিনের মধ্যে হওয়া টেস্ট হলুদ সতর্কতায় দেখায়।',
        },
        {
          id: 'corrections',
          question: 'কোনো ওষুধ বন্ধ হলে বা ডোজ বদলালে কী হয়?',
          answer:
            '"বন্ধ / ডোজ পরিবর্তন" বা "সম্পাদনা / সংশোধন" ব্যবহার করলে জেনিফি correct() কল হয়, ফলে পুরোনো ডোজ Superseded হিসেবে চিহ্নিত হয়।',
        },
        {
          id: 'privacy',
          question: 'সম্মতি ও "আমার ইতিহাস মুছুন" কীভাবে কাজ করে?',
          answer:
            'প্রতিটি রোগীর আলাদা জেনিফি স্পেস থাকে। সেকশন ০১ থেকে যেকোনো সময় শেয়ারিং বন্ধ করা যায় এবং "আমার ইতিহাস মুছুন" চাপলে forget_space() সব তথ্য মুছে দেয়।',
        },
      ],
    },
    footer: {
      taglineLine1: 'একটি রেকর্ড।',
      taglineLine2Serif: 'প্রতিটি ডাক্তারের কাছে।',
      nav: {
        patientMemory: 'রোগীর মেমোরি',
        doctorBriefing: 'ডাক্তার ব্রিফিং',
        visitTimeline: 'ভিজিট টাইমলাইন',
        addVisit: 'নতুন ভিজিট',
      },
      copyright: '© ২০২৬ CareBridge · নিরবচ্ছিন্ন চিকিৎসা পাসপোর্ট',
      demoNote:
        'ডেমো মোডে কলকাতার কাল্পনিক ওপিডি টেস্ট ডেটা ব্যবহৃত হয়েছে। Geniffy মেমোরি দ্বারা চালিত।',
      disclaimer:
        'শুধুমাত্র প্রদর্শনী প্রোটোটাইপ — এটি অনুমোদিত মেডিকেল রেকর্ড বা জরুরি সেবা নয়। জরুরি প্রয়োজনে স্থানীয় জরুরি নম্বরে কল করুন।',
    },
  },
};
