export type IndianLanguageCode =
  | 'en'
  | 'hi'
  | 'as'
  | 'bn'
  | 'brx'
  | 'doi'
  | 'gu'
  | 'kn'
  | 'ks'
  | 'kok'
  | 'mai'
  | 'ml'
  | 'mni'
  | 'mr'
  | 'ne'
  | 'or'
  | 'pa'
  | 'sa'
  | 'sat'
  | 'sd'
  | 'ta'
  | 'te'
  | 'ur';

export interface LanguageOption {
  code: IndianLanguageCode;
  nativeName: string;
  englishName: string;
  regionHint: string;
}

/**
 * English + all 22 Scheduled Languages of India (Eighth Schedule of the Constitution of India)
 */
export const INDIAN_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', regionHint: 'All India' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', regionHint: 'Madhya Pradesh & North India' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', regionHint: 'Maharashtra & Border MP' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', regionHint: 'West Bengal & Tripura' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', regionHint: 'Andhra Pradesh & Telangana' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', regionHint: 'Tamil Nadu' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', regionHint: 'Gujarat & Western MP' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', regionHint: 'Karnataka' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', regionHint: 'Kerala' },
  { code: 'or', nativeName: 'ଓଡ଼ିଆ', englishName: 'Odia', regionHint: 'Odisha' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', regionHint: 'Punjab' },
  { code: 'as', nativeName: 'অসমীয়া', englishName: 'Assamese', regionHint: 'Assam' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', regionHint: 'Pan-India' },
  { code: 'mai', nativeName: 'मैथिली', englishName: 'Maithili', regionHint: 'Bihar & Jharkhand' },
  { code: 'kok', nativeName: 'कोंकणी', englishName: 'Konkani', regionHint: 'Goa & Konkan' },
  { code: 'ne', nativeName: 'नेपाली', englishName: 'Nepali', regionHint: 'Sikkim & North Bengal' },
  { code: 'sa', nativeName: 'संस्कृतम्', englishName: 'Sanskrit', regionHint: 'Classical Pan-India' },
  { code: 'doi', nativeName: 'डोगरी', englishName: 'Dogri', regionHint: 'Jammu & Himachal' },
  { code: 'brx', nativeName: 'बड़ो', englishName: 'Bodo', regionHint: 'Assam' },
  { code: 'ks', nativeName: 'कॉशुर / کٲشُر', englishName: 'Kashmiri', regionHint: 'Jammu & Kashmir' },
  { code: 'mni', nativeName: 'ꯃꯩꯇꯩꯂꯣꯟ', englishName: 'Manipuri (Meitei)', regionHint: 'Manipur' },
  { code: 'sat', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', englishName: 'Santali', regionHint: 'Jharkhand, Odisha & WB' },
  { code: 'sd', nativeName: 'सिन्धी / سنڌي', englishName: 'Sindhi', regionHint: 'Gujarat, MP & Rajasthan' },
];

export interface UiDictionary {
  websiteLanguage: string;
  heroTitleTop: string;
  heroTitleAccent: string;
  heroSubtitle: string;
  welcomeBack: string;
  signInSubtitle: string;
  signInTab: string;
  createAccountTab: string;
  quickDemoTab: string;
  emailLabel: string;
  passphraseLabel: string;
  signInSecurely: string;
  enterCitizenEasy: string;
  enterOfficerPortal: string;
  privacyHeading: string;
  privacyBody: string;
  citizenMode: string;
  officerMode: string;
  citizenHomeTitle: string;
  citizenHomeSubtitle: string;
  reportIssueBtn: string;
  speakHelpBtn: string;
  localMapBtn: string;
  commonIssuesBtn: string;
  navOverview: string;
  navGrievances: string;
  navRecords: string;
  navClusters: string;
  navPredictions: string;
  navDistricts: string;
  nav3DGraphs: string;
  navAiInsights: string;
  navAlerts: string;
  navIntake: string;
  navInterventions: string;
  navOutcomes: string;
  navAssistant: string;
  navReports: string;
  navGovernance: string;
  navAdmin: string;
  navSecurity: string;
  navAuthorizedLog?: string;
  kpiRecords: string;
  kpiGroups: string;
  kpiAlerts: string;
  kpiRepeat: string;
  kpiInterventions: string;
  dashboardTitle: string;
  dashboardSubtitle: string;
  newIntervention: string;
  translateBtn: string;
  translatedBadge: string;
}

const EN_BASE: UiDictionary = {
  websiteLanguage: 'Website language',
  heroTitleTop: 'Better services',
  heroTitleAccent: 'begin with listening.',
  heroSubtitle:
    'JanSetu MP helps citizens and public teams examine recurring service issues, protect privacy, and track real fixes across Madhya Pradesh.',
  welcomeBack: 'Welcome back',
  signInSubtitle: 'Choose your language and enter cleanly as a Citizen or Officer.',
  signInTab: 'Sign in',
  createAccountTab: 'Create account',
  quickDemoTab: 'Easy Demo',
  emailLabel: 'Email address',
  passphraseLabel: 'Passphrase / PIN',
  signInSecurely: 'Sign in securely',
  enterCitizenEasy: 'Citizen Easy Mode (Simple Help)',
  enterOfficerPortal: 'Government Officer Preview',
  privacyHeading: 'Privacy and access',
  privacyBody:
    'Personal names, phone numbers, and Aadhaar details are automatically masked before analytics. Built-in records are illustrative demo samples.',
  citizenMode: 'Citizen Easy View',
  officerMode: 'Officer Portal',
  citizenHomeTitle: 'How can we help you today?',
  citizenHomeSubtitle:
    'Report a local water, electricity, road, pension, or ration problem in plain words—in any Indian language.',
  reportIssueBtn: 'Report a Problem',
  speakHelpBtn: 'Ask or Speak for Help',
  localMapBtn: 'Check Local Map',
  commonIssuesBtn: 'Common Area Fixes',
  navOverview: 'Overview',
  navGrievances: 'Grievance Intelligence',
  navRecords: 'Department Metrics',
  navClusters: 'Root Cause & AI Recs',
  navPredictions: 'Predictive Engine',
  navDistricts: 'District Intelligence Map',
  nav3DGraphs: '3D Graphs Studio',
  navAiInsights: 'AI Insights',
  navAlerts: 'Alert Review',
  navIntake: 'Report / Upload Issue',
  navInterventions: 'Interventions',
  navOutcomes: 'Outcome Review',
  navAssistant: 'Advisor & Voice',
  navReports: 'Reports & Exports',
  navGovernance: 'Audit & Privacy',
  navAdmin: 'Admin & Taxonomy',
  navSecurity: 'Security & MFA',
  kpiRecords: 'Records Analysed',
  kpiGroups: 'Recurring Groups',
  kpiAlerts: 'Alerts to Review',
  kpiRepeat: 'Repeat Rate',
  kpiInterventions: 'Interventions Open',
  dashboardTitle: 'Governance Intelligence',
  dashboardSubtitle: 'Clear, preventive service-delivery insights for citizens and officers',
  newIntervention: 'New Intervention',
  translateBtn: 'Translate to My Language',
  translatedBadge: 'Translated',
};

const TRANSLATIONS: Record<IndianLanguageCode, Partial<UiDictionary>> = {
  en: {},
  hi: {
    websiteLanguage: 'वेबसाइट भाषा चुनें',
    heroTitleTop: 'बेहतर सेवाएं',
    heroTitleAccent: 'सुनने से शुरू होती हैं।',
    heroSubtitle:
      'जनसेतु एमपी नागरिकों और सरकारी टीमों को बार-बार आने वाली समस्याओं को समझने, गोपनीयता सुरक्षित रखने और स्थायी समाधान करने में मदद करता है।',
    welcomeBack: 'जनसेतु एमपी में स्वागत है',
    signInSubtitle: 'अपनी भाषा चुनें और नागरिक या अधिकारी के रूप में आसानी से प्रवेश करें।',
    signInTab: 'साइन इन',
    createAccountTab: 'नया खाता',
    quickDemoTab: 'त्वरित डेमो',
    emailLabel: 'ईमेल पता',
    passphraseLabel: 'पासवर्ड / पिन',
    signInSecurely: 'सुरक्षित प्रवेश करें',
    enterCitizenEasy: 'नागरिक सरल मोड (आसान सहायता)',
    enterOfficerPortal: 'सरकारी अधिकारी पोर्टल डेमो',
    privacyHeading: 'गोपनीयता और सुरक्षा',
    privacyBody:
      'नाम, मोबाइल नंबर और आधार विवरण विश्लेषण से पहले स्वतः छिपाए जाते हैं। दिखाए गए रिकॉर्ड केवल उदाहरण डेमो डेटा हैं।',
    citizenMode: 'नागरिक सरल दृश्य',
    officerMode: 'अधिकारी पोर्टल',
    citizenHomeTitle: 'आज हम आपकी क्या सहायता कर सकते हैं?',
    citizenHomeSubtitle:
      'पानी, बिजली, सड़क, पेंशन या राशन से जुड़ी समस्या अपनी भाषा में लिखें या बोलकर बताएं।',
    reportIssueBtn: 'समस्या दर्ज करें',
    speakHelpBtn: 'बोलकर सहायता लें',
    localMapBtn: 'अपना क्षेत्र देखें',
    commonIssuesBtn: 'क्षेत्र के मुख्य सुधार',
    navOverview: 'मुख्य पृष्ठ',
    navGrievances: 'शिकायत बुद्धिमत्ता',
    navRecords: 'विभागीय प्रदर्शन',
    navClusters: 'मूल कारण और AI सुझाव',
    navPredictions: 'पूर्वानुमान इंजन',
    navDistricts: 'जिला मानचित्र',
    nav3DGraphs: '3D ग्राफ़ स्टूडियो',
    navAiInsights: 'AI विश्लेषण',
    navAlerts: 'चेतावनी समीक्षा',
    navIntake: 'शिकायत दर्ज / अपलोड',
    navInterventions: 'सुधार कार्य',
    navOutcomes: 'परिणाम समीक्षा',
    navAssistant: 'सहायक एवं आवाज़',
    navReports: 'रिपोर्ट और निर्यात',
    navGovernance: 'ऑडिट और गोपनीयता',
    navAdmin: 'प्रशासन और नियम',
    navSecurity: 'सुरक्षा और खाता',
    kpiRecords: 'विश्लेषित रिकॉर्ड',
    kpiGroups: 'दोहराव समूह',
    kpiAlerts: 'समीक्षा चेतावनियां',
    kpiRepeat: 'दोहराव दर',
    kpiInterventions: 'सक्रिय सुधार कार्य',
    dashboardTitle: 'सुशासन एवं सेवा अंतर्दृष्टि',
    dashboardSubtitle: 'नागरिकों और अधिकारियों के लिए सरल, निवारक सेवा-सुधार जानकारी',
    newIntervention: 'नया सुधार कार्य',
    translateBtn: 'मेरी भाषा में अनुवाद करें',
    translatedBadge: 'अनुवादित',
  },
  mr: {
    websiteLanguage: 'वेबसाइट भाषा निवडा',
    heroTitleTop: 'उत्तम सेवा',
    heroTitleAccent: 'ऐकण्यापासून सुरू होतात.',
    welcomeBack: 'पुन्हा स्वागत आहे',
    signInTab: 'साइन इन',
    createAccountTab: 'नवीन खाते',
    quickDemoTab: 'सोपा डेमो',
    signInSecurely: 'सुरक्षित प्रवेश करा',
    enterCitizenEasy: 'नागरिक सोपा मोड',
    enterOfficerPortal: 'अधिकारी पोर्टल डेमो',
    citizenMode: 'नागरिक सोपे दृश्य',
    officerMode: 'अधिकारी पोर्टल',
    citizenHomeTitle: 'आज आम्ही तुम्हाला कशी मदत करू शकतो?',
    reportIssueBtn: 'तक्रार नोंदवा',
    speakHelpBtn: 'बोलून मदत घ्या',
    localMapBtn: 'जिल्हा नकाशा पहा',
    commonIssuesBtn: 'परिसरातील सुधारणा',
    navOverview: 'मुख्य पान',
    navRecords: 'तक्रार नोंदी',
    navClusters: 'समस्या गट',
    navDistricts: 'जिल्हा नकाशा',
    nav3DGraphs: '3D ग्राफ स्टुडिओ',
    navAiInsights: 'AI माहिती',
    navAlerts: 'सूचना तपासणी',
    navIntake: 'तक्रार नोंदवा',
    navInterventions: 'सुधारणा कामे',
    navOutcomes: 'परिणाम तपासणी',
    navAssistant: 'सहाय्यक आणि आवाज',
    dashboardTitle: 'शासन आणि सेवा माहिती',
    translateBtn: 'माझ्या भाषेत वाचा',
  },
  bn: {
    websiteLanguage: 'ওয়েবসাইটের ভাষা',
    heroTitleTop: 'উন্নত সেবা',
    heroTitleAccent: 'শোনা দিয়েই শুরু হয়।',
    welcomeBack: 'স্বাগতম',
    signInTab: 'সাইন ইন',
    createAccountTab: 'অ্যাকাউন্ট তৈরি',
    quickDemoTab: 'সহজ ডেমো',
    signInSecurely: 'নিরাপদে প্রবেশ করুন',
    enterCitizenEasy: 'নাগরিক সহজ মোড',
    enterOfficerPortal: 'সরকারি কর্মকর্তা পোর্টাল',
    citizenMode: 'নাগরিক সহজ ভিউ',
    officerMode: 'কর্মকর্তা পোর্টাল',
    citizenHomeTitle: 'আজ আমরা আপনাকে কীভাবে সাহায্য করতে পারি?',
    reportIssueBtn: 'সমস্যা জানান',
    speakHelpBtn: 'কথা বলে সাহায্য নিন',
    localMapBtn: 'এলাকার মানচিত্র',
    commonIssuesBtn: 'এলাকার সাধারণ সমাধান',
    navOverview: 'সারসংক্ষেপ',
    navRecords: 'অভিযোগের তালিকা',
    navClusters: 'সমস্যার ধরণ',
    navDistricts: 'জেলা মানচিত্র',
    nav3DGraphs: '3D গ্রাফ স্টুডিও',
    navIntake: 'অভিযোগ জমা দিন',
    navAssistant: 'সহায়ক ও ভয়েস',
    dashboardTitle: 'জনসেবা বিশ্লেষণ',
    translateBtn: 'আমার ভাষায় পড়ুন',
  },
  te: {
    websiteLanguage: 'వెబ్‌సైట్ భాష',
    heroTitleTop: 'మెరుగైన సేవలు',
    heroTitleAccent: 'వినడంతో ప్రారంభమవుతాయి.',
    welcomeBack: 'స్వాగతం',
    signInTab: 'సైన్ ఇన్',
    createAccountTab: 'ఖాతా తెరవండి',
    quickDemoTab: 'సులభ డెమో',
    signInSecurely: 'సురక్షితంగా ప్రవేశించండి',
    enterCitizenEasy: 'పౌరుల సులభ మోడ్',
    enterOfficerPortal: 'అధికారి పోర్టల్',
    citizenMode: 'పౌర సులభ వీక్షణ',
    officerMode: 'అధికారి పోర్టల్',
    citizenHomeTitle: 'ఈరోజు మేము మీకు ఎలా సహాయం చేయగలము?',
    reportIssueBtn: 'సమస్యను నమోదు చేయండి',
    speakHelpBtn: 'మాట్లాడి సహాయం పొందండి',
    localMapBtn: 'జిల్లా మ్యాప్ చూడండి',
    navOverview: 'అవలోకనం',
    navIntake: 'సమస్య నమోదు',
    navAssistant: 'సహాయకుడు & వాయిస్',
    translateBtn: 'నా భాషలో అనువదించండి',
  },
  ta: {
    websiteLanguage: 'இணையதள மொழி',
    heroTitleTop: 'சிறந்த சேவைகள்',
    heroTitleAccent: 'கேட்பதிலிருந்து தொடங்குகின்றன.',
    welcomeBack: 'நல்வரவு',
    signInTab: 'உள்நுழைக',
    createAccountTab: 'கணக்கு தொடங்கு',
    quickDemoTab: 'எளிய டெமோ',
    signInSecurely: 'பாதுகாப்பாக உள்நுழைக',
    enterCitizenEasy: 'குடிமக்கள் எளிய முறை',
    enterOfficerPortal: 'அரசு அதிகாரி போர்டல்',
    citizenMode: 'குடிமக்கள் எளிய பார்வை',
    officerMode: 'அதிகாரி போர்டல்',
    citizenHomeTitle: 'இன்று நாங்கள் உங்களுக்கு எவ்வாறு உதவ முடியும்?',
    reportIssueBtn: 'புகார் பதிவு செய்க',
    speakHelpBtn: 'பேசி உதவி பெறுக',
    localMapBtn: 'மாவட்ட வரைபடம்',
    navOverview: 'முகப்பு',
    navIntake: 'புகார் பதிவு',
    navAssistant: 'உதவியாளர் & குரல்',
    translateBtn: 'என் மொழியில் மொழிபெயர்',
  },
  gu: {
    websiteLanguage: 'વેબસાઇટ ભાષા',
    heroTitleTop: 'વધુ સારી સેવાઓ',
    heroTitleAccent: 'સાંભળવાથી શરૂ થાય છે.',
    welcomeBack: 'સ્વાગત છે',
    signInTab: 'સાઇન ઇન',
    createAccountTab: 'નવું ખાતું',
    quickDemoTab: 'સરળ ડેમો',
    signInSecurely: 'સુરક્ષિત પ્રવેશ કરો',
    enterCitizenEasy: 'નાગરિક સરળ મોડ',
    enterOfficerPortal: 'અધિકારી પોર્ટલ',
    citizenMode: 'નાગરિક સરળ દૃશ્ય',
    officerMode: 'અધિકારી પોર્ટલ',
    citizenHomeTitle: 'આજે અમે તમને કેવી રીતે મદદ કરી શકીએ?',
    reportIssueBtn: 'સમસ્યા નોંધાવો',
    speakHelpBtn: 'બોલીને મદદ લો',
    localMapBtn: 'જિલ્લા નકશો જુઓ',
    navOverview: 'ઝાંખી',
    navIntake: 'ફરિયાદ નોંધાવો',
    navAssistant: 'સહાયક અને અવાજ',
    translateBtn: 'મારી ભાષામાં વાંચો',
  },
  kn: {
    websiteLanguage: 'ವೆಬ್‌ಸೈಟ್ ಭಾಷೆ',
    heroTitleTop: 'ಉತ್ತಮ ಸೇವೆಗಳು',
    heroTitleAccent: 'ಆಲಿಸುವುದರಿಂದ ಪ್ರಾರಂಭವಾಗುತ್ತವೆ.',
    welcomeBack: 'ಸ್ವಾಗತ',
    signInTab: 'ಸೈನ್ ಇನ್',
    createAccountTab: 'ಖಾತೆ ರಚಿಸಿ',
    quickDemoTab: 'ಸುಲಭ ಡೆಮೊ',
    signInSecurely: 'ಸುರಕ್ಷಿತವಾಗಿ ಪ್ರವೇಶಿಸಿ',
    enterCitizenEasy: 'ನಾಗರಿಕ ಸರಳ ಮೋಡ್',
    enterOfficerPortal: 'ಅಧಿಕಾರಿ ಪೋರ್ಟಲ್',
    citizenMode: 'ನಾಗರಿಕ ಸರಳ ನೋಟ',
    officerMode: 'ಅಧಿಕಾರಿ ಪೋರ್ಟಲ್',
    citizenHomeTitle: 'ಇಂದು ನಾವು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?',
    reportIssueBtn: 'ಸಮಸ್ಯೆ ದಾಖಲಿಸಿ',
    speakHelpBtn: 'ಮಾತನಾಡಿ ಸಹಾಯ ಪಡೆಯಿರಿ',
    localMapBtn: 'ಜಿಲ್ಲಾ ನಕ್ಷೆ ನೋಡಿ',
    navOverview: 'ಮುಖಪುಟ',
    navIntake: 'ದೂರು ದಾಖಲಿಸಿ',
    navAssistant: 'ಸಹಾಯಕ ಮತ್ತು ಧ್ವನಿ',
    translateBtn: 'ನನ್ನ ಭಾಷೆಯಲ್ಲಿ ಓದಿ',
  },
  ml: {
    websiteLanguage: 'വെബ്സൈറ്റ് ഭാഷ',
    heroTitleTop: 'മികച്ച സേവനങ്ങൾ',
    heroTitleAccent: 'കേൾക്കുന്നതിലൂടെ തുടങ്ങുന്നു.',
    welcomeBack: 'സ്വാഗതം',
    signInTab: 'സൈൻ ഇൻ',
    createAccountTab: 'അക്കൗണ്ട് തുടങ്ങുക',
    quickDemoTab: 'ലളിത ഡെമോ',
    signInSecurely: 'സുരക്ഷിതമായി പ്രവേശിക്കുക',
    enterCitizenEasy: 'പൗര ലളിത മോഡ്',
    enterOfficerPortal: 'ഓഫീസർ പോർട്ടൽ',
    citizenMode: 'പൗര ലളിത കാഴ്ച',
    officerMode: 'ഓഫീസർ പോർട്ടൽ',
    citizenHomeTitle: 'ഇന്ന് ഞങ്ങൾക്ക് നിങ്ങളെ എങ്ങനെ സഹായിക്കാനാകും?',
    reportIssueBtn: 'പരാതി നൽകുക',
    speakHelpBtn: 'സംസാരിച്ച് സഹായം തേടുക',
    navOverview: 'അവലോകനം',
    navIntake: 'പരാതി സമർപ്പിക്കുക',
    navAssistant: 'സഹായി & വോയ്സ്',
    translateBtn: 'എന്റെ ഭാഷയിൽ വായിക്കുക',
  },
  or: {
    websiteLanguage: 'ୱେବସାଇଟ୍ ଭାଷା',
    heroTitleTop: 'ଉନ୍ନତ ସେବା',
    heroTitleAccent: 'ଶୁଣିବାରୁ ଆରମ୍ଭ ହୁଏ।',
    welcomeBack: 'ସ୍ୱାଗତମ୍',
    signInTab: 'ସାଇନ୍ ଇନ୍',
    createAccountTab: 'ନୂଆ ଖାତା',
    quickDemoTab: 'ସହଜ ଡେମୋ',
    signInSecurely: 'ସୁରକ୍ଷିତ ପ୍ରବେଶ କରନ୍ତୁ',
    enterCitizenEasy: 'ନାଗରିକ ସହଜ ମୋଡ୍',
    enterOfficerPortal: 'ଅଧିକାରୀ ପୋର୍ଟାଲ୍',
    citizenHomeTitle: 'ଆଜି ଆମେ ଆପଣଙ୍କୁ କିପରି ସାହାଯ୍ୟ କରିପାରିବୁ?',
    reportIssueBtn: 'ସମସ୍ୟା ଜଣାନ୍ତୁ',
    speakHelpBtn: 'କହି ସାହାଯ୍ୟ ନିଅନ୍ତୁ',
    navOverview: 'ମୁଖ୍ୟ ପୃଷ୍ଠା',
    navIntake: 'ଅଭିଯୋଗ ଦାଖଲ',
    translateBtn: 'ମୋ ଭାଷାରେ ଅନୁବାଦ କରନ୍ତୁ',
  },
  pa: {
    websiteLanguage: 'ਵੈੱਬਸਾਈਟ ਭਾਸ਼ਾ',
    heroTitleTop: 'ਬਿਹਤਰ ਸੇਵਾਵਾਂ',
    heroTitleAccent: 'ਸੁਣਨ ਨਾਲ ਸ਼ੁਰੂ ਹੁੰਦੀਆਂ ਹਨ।',
    welcomeBack: 'ਜੀ ਆਇਆਂ ਨੂੰ',
    signInTab: 'ਸਾਈਨ ਇਨ',
    createAccountTab: 'ਨਵਾਂ ਖਾਤਾ',
    quickDemoTab: 'ਆਸਾਨ ਡੈਮੋ',
    signInSecurely: 'ਸੁਰੱਖਿਅਤ ਦਾਖਲ ਹੋਵੋ',
    enterCitizenEasy: 'ਨਾਗਰਿਕ ਆਸਾਨ ਮੋਡ',
    enterOfficerPortal: 'ਅਧਿਕਾਰੀ ਪੋਰਟਲ',
    citizenMode: 'ਨਾਗਰਿਕ ਆਸਾਨ ਦ੍ਰਿਸ਼',
    officerMode: 'ਅਧਿਕਾਰੀ ਪੋਰਟਲ',
    citizenHomeTitle: 'ਅੱਜ ਅਸੀਂ ਤੁਹਾਡੀ ਕੀ ਮਦਦ ਕਰ ਸਕਦੇ ਹਾਂ?',
    reportIssueBtn: 'ਸਮੱਸਿਆ ਦਰਜ ਕਰੋ',
    speakHelpBtn: 'ਬੋਲ ਕੇ ਮਦਦ ਲਓ',
    navOverview: 'ਮੁੱਖ ਪੰਨਾ',
    navIntake: 'ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ',
    navAssistant: 'ਸਹਾਇਕ ਅਤੇ ਆਵਾਜ਼',
    translateBtn: 'ਮੇਰੀ ਭਾਸ਼ਾ ਵਿੱਚ ਪੜ੍ਹੋ',
  },
  as: {
    websiteLanguage: 'ৱেবছাইটৰ ভাষা',
    heroTitleTop: 'উন্নত সেৱা',
    heroTitleAccent: 'শুনাৰ পৰা আৰম্ভ হয়।',
    welcomeBack: 'স্বাগতম',
    signInTab: 'ছাইন ইন',
    createAccountTab: 'নতুন একাউণ্ট',
    quickDemoTab: 'সহজ ডেমো',
    signInSecurely: 'সুৰক্ষিতভাৱে প্ৰৱেশ কৰক',
    enterCitizenEasy: 'নাগৰিক সহজ মোড',
    enterOfficerPortal: 'চৰকাৰী বিষয়া পৰ্টেল',
    citizenHomeTitle: 'আজি আমি আপোনাক কেনেকৈ সহায় কৰিব পাৰোঁ?',
    reportIssueBtn: 'সমস্যা জনাওক',
    navOverview: 'মুখ্য পৃষ্ঠা',
    translateBtn: 'মোৰ ভাষাত পঢ়ক',
  },
  ur: {
    websiteLanguage: 'ویب سائٹ کی زبان',
    heroTitleTop: 'بہتر خدمات',
    heroTitleAccent: 'سننے سے شروع ہوتی ہیں۔',
    welcomeBack: 'خوش آمدید',
    signInTab: 'سائن ان',
    createAccountTab: 'نیا اکاؤنٹ',
    quickDemoTab: 'آسان ڈیمو',
    signInSecurely: 'محفوظ طریقے سے داخل ہوں',
    enterCitizenEasy: 'شہری آسان موڈ',
    enterOfficerPortal: 'سرکاری افسر پورٹل',
    citizenHomeTitle: 'آج ہم آپ کی کیا مدد کر سکتے ہیں؟',
    reportIssueBtn: 'شکایت درج کریں',
    speakHelpBtn: 'بول کر مدد لیں',
    navOverview: 'جائزہ',
    navIntake: 'شکایت درج کریں',
    translateBtn: 'میری زبان میں ترجمہ کریں',
  },
  mai: {
    websiteLanguage: 'वेबसाइट भाषा',
    heroTitleTop: 'नीक सेवा',
    heroTitleAccent: 'सुनला सँ शुरू होइत अछि।',
    welcomeBack: 'स्वागत अछि',
    enterCitizenEasy: 'नागरिक सरल मोड',
    enterOfficerPortal: 'अधिकारी पोर्टल',
    citizenHomeTitle: 'आइ हम अहाँक की सहायता कऽ सकैत छी?',
    reportIssueBtn: 'समस्या दर्ज करू',
    translateBtn: 'हमर भाषा मे पढ़ू',
  },
  kok: {
    websiteLanguage: 'वेबसायट भास',
    heroTitleTop: 'बऱ्यो सेवा',
    heroTitleAccent: 'आयकपा सावन सुरू जातात.',
    welcomeBack: 'येवकार',
    enterCitizenEasy: 'नागरिक सोपो मोड',
    enterOfficerPortal: 'अधिकारी पोर्टल',
    citizenHomeTitle: 'आयज आमी तुमकां कशी मदत करूं शकतात?',
    reportIssueBtn: 'कागाळ नोंदयात',
    translateBtn: 'म्हज्या भाशेंत वाचात',
  },
  ne: {
    websiteLanguage: 'वेबसाइट भाषा',
    heroTitleTop: 'उत्कृष्ट सेवाहरू',
    heroTitleAccent: 'सुन्ने कार्यबाट सुरु हुन्छन्।',
    welcomeBack: 'स्वागत छ',
    enterCitizenEasy: 'नागरिक सरल मोड',
    enterOfficerPortal: 'सरकारी अधिकारी पोर्टल',
    citizenHomeTitle: 'आज हामी तपाईंलाई कसरी मद्दत गर्न सक्छौं?',
    reportIssueBtn: 'समस्या दर्ता गर्नुहोस्',
    translateBtn: 'मेरो भाषामा अनुवाद गर्नुहोस्',
  },
  sa: {
    websiteLanguage: 'जालपुटभाषा',
    heroTitleTop: 'उत्तमसेवाः',
    heroTitleAccent: 'श्रवणात् आरभन्ते।',
    welcomeBack: 'स्वागतम्',
    enterCitizenEasy: 'नागरिकसरलप्रकारः',
    enterOfficerPortal: 'अधिकारिपटलम्',
    citizenHomeTitle: 'अद्य वयं भवतां किं साहाय्यं कर्तुं शक्नुमः?',
    reportIssueBtn: 'समस्यां सूचयतु',
    translateBtn: 'मम भाषायाम् अनूद्यताम्',
  },
  doi: {
    websiteLanguage: 'वेबसाइट भाशा',
    heroTitleTop: 'बेहतर सेवां',
    heroTitleAccent: 'सुनने शा शुरू होंदियां न।',
    welcomeBack: 'तुंदा सुआगत ऐ',
    enterCitizenEasy: 'नागरिक सरल मोड',
    enterOfficerPortal: 'अधिकारी पोर्टल',
    citizenHomeTitle: 'अज्ज अस तुंदी क्या मदद करी सकने आं?',
    reportIssueBtn: 'शिकायत दर्ज करो',
    translateBtn: 'अपनी भाशा च पढ़ो',
  },
  brx: {
    websiteLanguage: 'वेबसाइट राव',
    heroTitleTop: 'मोजां सिबाय',
    heroTitleAccent: 'खोनासंनिफ्राय जागायो।',
    welcomeBack: 'बरायनो मोननाय',
    enterCitizenEasy: 'नोगोरारि गोरलै मोड',
    enterOfficerPortal: 'अफिसार पोर्टाल',
    citizenHomeTitle: 'दिनै जों नोंथांखौ माबोरै हेफाजाब होनो हागोन?',
    reportIssueBtn: 'जेंना फोरमाय',
    translateBtn: 'आंनि रावाव फराय',
  },
  ks: {
    websiteLanguage: 'ویب سائٹ زبان',
    heroTitleTop: 'بہتر خدمات',
    heroTitleAccent: 'بوزنہٕ سٟتؠ چھِ شۆروٗع گژھان۔',
    welcomeBack: 'خوش آمدید',
    enterCitizenEasy: 'شہری آسان موڈ',
    enterOfficerPortal: 'افسر پورٹل',
    citizenHomeTitle: 'از ہیکو اسہِ تُہنٛز کیا مدد کٔرِتھ؟',
    reportIssueBtn: 'شکایت درج کٔرِو',
    translateBtn: 'میٲنِس زبانِ منز ترجمہٕ کٔرِو',
  },
  mni: {
    websiteLanguage: 'ꯋꯦꯕꯁꯥꯏꯠ ꯂꯣꯟ',
    heroTitleTop: 'ꯐꯕꯥ ꯁꯦꯕꯥ',
    heroTitleAccent: 'ꯇꯥꯕꯗꯒꯤ ꯍꯧꯏ꯫',
    welcomeBack: 'ꯇꯔꯥꯝꯅꯥ ꯑꯣꯛꯆꯔꯤ',
    enterCitizenEasy: 'ꯃꯤꯌꯥꯝꯒꯤ ꯂꯥꯏꯕꯥ ꯃꯣꯗ',
    enterOfficerPortal: 'ꯑꯣꯐꯤꯁꯥꯔ ꯄꯣꯔꯇꯦꯜ',
    citizenHomeTitle: 'ꯉꯁꯤ ꯑꯩꯈꯣꯏꯅꯥ ꯅꯈꯣꯏꯕꯨ ꯀꯔꯝꯅꯥ ꯃꯇꯦꯡ ꯄꯥꯡꯕꯥ ꯌꯥꯒꯅꯤ?',
    reportIssueBtn: 'ꯑꯋꯥꯕꯥ ꯊꯥꯖꯤꯜꯂꯨ',
    translateBtn: 'ꯑꯩꯒꯤ ꯂꯣꯟꯗꯥ ꯍꯟꯗꯣꯛꯎ',
  },
  sat: {
    websiteLanguage: 'ᱣᱮᱵᱽᱥᱟᱭᱤᱴ ᱯᱟᱹᱨᱥᱤ',
    heroTitleTop: 'ᱱᱟᱯᱟᱭ ᱥᱮᱵᱟ',
    heroTitleAccent: 'ᱟᱸᱡᱚᱢ ᱠᱷᱚᱱ ᱮᱦᱚᱵᱚᱜᱼᱟ᱾',
    welcomeBack: 'ᱥᱟᱹᱜᱩᱱ ᱫᱟᱨᱟᱢ',
    enterCitizenEasy: 'ᱱᱟᱜᱟᱨᱤᱭᱟᱹ ᱟᱞᱜᱟ ᱢᱳᱰ',
    enterOfficerPortal: 'ᱚᱯᱷᱤᱥᱟᱨ ᱯᱳᱨᱴᱟᱞ',
    citizenHomeTitle: 'ᱛᱮᱦᱮᱧ ᱟᱞᱮ ᱟᱢᱟᱜ ᱪᱮᱫ ᱞᱮᱠᱟ ᱞᱮ ᱜᱚᱲᱚ ᱫᱟᱲᱮᱭᱟᱜᱼᱟ?',
    reportIssueBtn: 'ᱮᱴᱠᱮᱴᱚᱬᱮ ᱚᱞ ᱢᱮ',
    translateBtn: 'ᱤᱧᱟᱜ ᱯᱟᱹᱨᱥᱤ ᱛᱮ ᱯᱟᱲᱦᱟᱣ ᱢᱮ',
  },
  sd: {
    websiteLanguage: 'ويب سائيٽ ٻولي',
    heroTitleTop: 'بهتر خدمتون',
    heroTitleAccent: 'ٻڌڻ سان شروع ٿين ٿيون.',
    welcomeBack: 'ڀلي ڪري آيا',
    enterCitizenEasy: 'شهري آسان موڊ',
    enterOfficerPortal: 'آفيسر پورٽل',
    citizenHomeTitle: 'اڄ اسان توهان جي ڪهڙي مدد ڪري سگهون ٿا؟',
    reportIssueBtn: 'شڪايت داخل ڪريو',
    translateBtn: 'منهنجي ٻولي ۾ ترجمو ڪريو',
  },
};

export function getDictionary(code: IndianLanguageCode): UiDictionary {
  return {
    ...EN_BASE,
    ...(TRANSLATIONS[code] ?? {}),
  };
}

export function getLanguageOption(code: IndianLanguageCode): LanguageOption {
  return INDIAN_LANGUAGES.find((l) => l.code === code) ?? INDIAN_LANGUAGES[0];
}
