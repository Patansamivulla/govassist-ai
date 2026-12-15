import '../l10n/app_localizations.dart';
import '../models/models.dart';

class CatalogSchemeEntry {
  final SchemeModel scheme;
  final String? stateUtId;
  final String? categorySlug;
  final String description;
  final String targetBeneficiaries;
  final String applicationProcedure;
  final String whereToApply;
  final int? minAge;
  final int? maxAge;
  final double? annualIncomeLimit;
  final String? genderRestriction;
  final String? educationRequirement;
  final String residenceType;
  final List<String>? socialCategoryTags;
  final bool? requiresBpl;
  final bool? requiresStudent;
  final bool? requiresFarmer;
  final bool? requiresArtisan;
  final bool? requiresPregnantOrLactating;
  final bool? requiresDisability;
  final bool? mustNotOwnPuccaHouse;
  final List<Map<String, dynamic>> documents;
  final List<String> officeIds;

  const CatalogSchemeEntry({
    required this.scheme,
    this.stateUtId,
    this.categorySlug,
    required this.description,
    required this.targetBeneficiaries,
    required this.applicationProcedure,
    required this.whereToApply,
    this.minAge,
    this.maxAge,
    this.annualIncomeLimit,
    this.genderRestriction,
    this.educationRequirement,
    this.residenceType = 'ALL',
    this.socialCategoryTags,
    this.requiresBpl,
    this.requiresStudent,
    this.requiresFarmer,
    this.requiresArtisan,
    this.requiresPregnantOrLactating,
    this.requiresDisability,
    this.mustNotOwnPuccaHouse,
    this.documents = const [],
    this.officeIds = const ['off-csc-all', 'off-panchayat-bdo'],
  });
}

class VerifiedCatalog {
  static final List<StateUTModel> all36StatesUTs = [
    StateUTModel(id: 'st-ap', code: 'AP', name: 'Andhra Pradesh', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-ar', code: 'AR', name: 'Arunachal Pradesh', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-as', code: 'AS', name: 'Assam', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-br', code: 'BR', name: 'Bihar', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-cg', code: 'CG', name: 'Chhattisgarh', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-ga', code: 'GA', name: 'Goa', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-gj', code: 'GJ', name: 'Gujarat', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-hr', code: 'HR', name: 'Haryana', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-hp', code: 'HP', name: 'Himachal Pradesh', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-jh', code: 'JH', name: 'Jharkhand', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-ka', code: 'KA', name: 'Karnataka', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-kl', code: 'KL', name: 'Kerala', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-mp', code: 'MP', name: 'Madhya Pradesh', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-mh', code: 'MH', name: 'Maharashtra', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-mn', code: 'MN', name: 'Manipur', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-ml', code: 'ML', name: 'Meghalaya', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-mz', code: 'MZ', name: 'Mizoram', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-nl', code: 'NL', name: 'Nagaland', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-od', code: 'OD', name: 'Odisha', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-pb', code: 'PB', name: 'Punjab', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-rj', code: 'RJ', name: 'Rajasthan', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-sk', code: 'SK', name: 'Sikkim', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-tn', code: 'TN', name: 'Tamil Nadu', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-tg', code: 'TG', name: 'Telangana', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-tr', code: 'TR', name: 'Tripura', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-up', code: 'UP', name: 'Uttar Pradesh', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-uk', code: 'UK', name: 'Uttarakhand', jurisdictionType: 'STATE'),
    StateUTModel(id: 'st-wb', code: 'WB', name: 'West Bengal', jurisdictionType: 'STATE'),
    StateUTModel(id: 'ut-an', code: 'AN', name: 'Andaman and Nicobar Islands', jurisdictionType: 'UT'),
    StateUTModel(id: 'ut-ch', code: 'CH', name: 'Chandigarh', jurisdictionType: 'UT'),
    StateUTModel(id: 'ut-dh', code: 'DH', name: 'Dadra and Nagar Haveli and Daman and Diu', jurisdictionType: 'UT'),
    StateUTModel(id: 'ut-dl', code: 'DL', name: 'Delhi', jurisdictionType: 'UT'),
    StateUTModel(id: 'ut-jk', code: 'JK', name: 'Jammu and Kashmir', jurisdictionType: 'UT'),
    StateUTModel(id: 'ut-la', code: 'LA', name: 'Ladakh', jurisdictionType: 'UT'),
    StateUTModel(id: 'ut-ld', code: 'LD', name: 'Lakshadweep', jurisdictionType: 'UT'),
    StateUTModel(id: 'ut-py', code: 'PY', name: 'Puducherry', jurisdictionType: 'UT'),
  ];

  static const Map<String, List<String>> sampleDistrictsByState = {
    'st-ap': [
      'Alluri Sitharama Raju', 'Anakapalli', 'Ananthapuramu', 'Annamayya', 'Bapatla',
      'Chittoor', 'Dr. B.R. Ambedkar Konaseema', 'East Godavari', 'Eluru', 'Guntur',
      'Kakinada', 'Krishna', 'Kurnool', 'Nandyal', 'NTR', 'Palnadu',
      'Parvathipuram Manyam', 'Prakasam', 'Sri Potti Sriramulu Nellore',
      'Sri Sathya Sai', 'Srikakulam', 'Tirupati', 'Visakhapatnam', 'Vizianagaram',
      'West Godavari', 'YSR Kadapa',
    ],
    'st-tn': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Tiruvallur', 'Kancheepuram', 'Vellore'],
    'st-tg': ['Hyderabad', 'Rangareddy', 'Medchal-Malkajgiri', 'Warangal', 'Karimnagar', 'Nizamabad', 'Khammam'],
    'st-ka': ['Bengaluru Urban', 'Mysuru', 'Mangaluru (Dakshina Kannada)', 'Hubballi-Dharwad', 'Belagavi'],
    'st-kl': ['Thiruvananthapuram', 'Ernakulam', 'Kozhikode', 'Thrissur', 'Kollam'],
    'st-mh': ['Mumbai City', 'Mumbai Suburban', 'Pune', 'Nagpur', 'Nashik', 'Thane'],
    'st-dl': ['Central Delhi', 'New Delhi', 'North Delhi', 'South Delhi', 'East Delhi', 'West Delhi'],
    'st-wb': ['Kolkata', 'Howrah', 'North 24 Parganas', 'South 24 Parganas', 'Darjeeling', 'Hooghly'],
    'st-up': ['Lucknow', 'Kanpur Nagar', 'Varanasi', 'Agra', 'Prayagraj', 'Gautam Buddha Nagar'],
    'st-od': ['Khordha', 'Cuttack', 'Puri', 'Sundargarh', 'Ganjam', 'Sambalpur'],
  };

  static final List<Map<String, dynamic>> verifiedOffices = [
    {
      'id': 'off-csc-all',
      'name': 'Common Service Centre (CSC Digital Seva)',
      'office_type': 'Common Service Centre (CSC)',
      'jurisdiction_level': 'CENTRAL',
      'state_ut_id': null,
      'address_line': 'Nearest Authorized CSC / e-Seva / MeeSeva Kendra (Verify at locator.csccloud.in)',
      'official_contact': 'Official confirmation required.',
      'official_website': 'https://locator.csccloud.in/',
      'official_source_url': 'https://locator.csccloud.in/',
    },
    {
      'id': 'off-panchayat-bdo',
      'name': 'Gram Panchayat / Block / Taluk Welfare Office',
      'office_type': 'Taluk / Block / Gram Panchayat Office',
      'jurisdiction_level': 'CENTRAL',
      'state_ut_id': null,
      'address_line': 'Local Taluk Office / Block Development Office / Gram Panchayat',
      'official_contact': 'Official confirmation required.',
      'official_website': 'https://nsap.nic.in/',
      'official_source_url': 'https://nsap.nic.in/',
    },
    {
      'id': 'off-ayushman-mitra',
      'name': 'Ayushman Mitra Helpdesk / Empanelled Hospital',
      'office_type': 'Ayushman Mitra / Empanelled Hospital',
      'jurisdiction_level': 'CENTRAL',
      'state_ut_id': null,
      'address_line': 'Ayushman Mitra Desk at nearest AB-PMJAY Empanelled Hospital',
      'official_contact': '14555 (National Helpline)',
      'official_website': 'https://beneficiary.nha.gov.in/',
      'official_source_url': 'https://pmjay.gov.in/',
    },
    {
      'id': 'off-ulb-housing',
      'name': 'Municipal Corporation / Urban Local Body (ULB)',
      'office_type': 'Municipal Corporation / ULB',
      'jurisdiction_level': 'CENTRAL',
      'state_ut_id': null,
      'address_line': 'Local Municipal Corporation / Municipality Welfare Cell',
      'official_contact': 'Official confirmation required.',
      'official_website': 'https://pmaymis.gov.in/',
      'official_source_url': 'https://pmaymis.gov.in/',
    },
    {
      'id': 'off-bank-branch',
      'name': 'Scheduled Commercial Bank / RRB Branch',
      'office_type': 'Scheduled Commercial Bank',
      'jurisdiction_level': 'CENTRAL',
      'state_ut_id': null,
      'address_line': 'Nearest Nationalized / Regional Rural Bank Branch',
      'official_contact': 'Official confirmation required.',
      'official_website': 'https://www.jansamarth.in/',
      'official_source_url': 'https://www.jansamarth.in/',
    },
    {
      'id': 'off-indiapost',
      'name': 'India Post Office Branch Network',
      'office_type': 'India Post Office',
      'jurisdiction_level': 'CENTRAL',
      'state_ut_id': null,
      'address_line': 'Nearest Head or Sub Post Office',
      'official_contact': 'Official confirmation required.',
      'official_website': 'https://www.indiapost.gov.in/',
      'official_source_url': 'https://www.indiapost.gov.in/',
    },
    {
      'id': 'off-ap-gsws',
      'name': 'Grama / Ward Sachivalayam (AP GSWS)',
      'office_type': 'Grama / Ward Sachivalayam (AP)',
      'jurisdiction_level': 'STATE',
      'state_ut_id': 'st-ap',
      'address_line': 'Local Grama / Ward Sachivalayam Secretariat, Andhra Pradesh',
      'official_contact': 'Official confirmation required.',
      'official_website': 'https://gramawardsachivalayam.ap.gov.in/',
      'official_source_url': 'https://gramawardsachivalayam.ap.gov.in/',
    },
  ];

  static CatalogSchemeEntry _build({
    required String id,
    required String code,
    required String name,
    required String level,
    String? stateId,
    String? stateName,
    required String catSlug,
    required String catName,
    required String dept,
    required String benefits,
    String mode = 'BOTH',
    required String portal,
    String source = 'https://www.myscheme.gov.in/',
    required String procedure,
    int? minAge,
    int? maxAge,
    double? incomeLimit,
    String? gender,
    String? edu,
    String residence = 'ALL',
    List<String>? socialTags,
    bool? bpl,
    bool? student,
    bool? farmer,
    bool? artisan,
    bool? pregnant,
    bool? disability,
    bool? noPucca,
    List<String> officeIds = const ['off-csc-all', 'off-panchayat-bdo'],
    List<String> docNames = const ['Aadhaar Card', 'Bank Passbook'],
  }) {
    return CatalogSchemeEntry(
      scheme: SchemeModel(
        id: id,
        schemeCode: code,
        schemeName: name,
        jurisdictionLevel: level,
        stateUtName: stateName ?? 'All India (Central)',
        categoryName: catName,
        departmentName: dept,
        benefitsSummary: benefits,
        applicationMode: mode,
        officialApplicationUrl: portal,
        officialSourceUrl: source,
        verificationStatus: 'VERIFIED',
      ),
      stateUtId: stateId,
      categorySlug: catSlug,
      description: benefits,
      targetBeneficiaries: 'Eligible Indian citizens meeting official scheme guidelines.',
      applicationProcedure: procedure,
      whereToApply: '$portal or nearest authorized facilitation desk.',
      minAge: minAge,
      maxAge: maxAge,
      annualIncomeLimit: incomeLimit,
      genderRestriction: gender,
      educationRequirement: edu,
      residenceType: residence,
      socialCategoryTags: socialTags,
      requiresBpl: bpl,
      requiresStudent: student,
      requiresFarmer: farmer,
      requiresArtisan: artisan,
      requiresPregnantOrLactating: pregnant,
      requiresDisability: disability,
      mustNotOwnPuccaHouse: noPucca,
      officeIds: officeIds,
      documents: docNames
          .asMap()
          .entries
          .map((e) => {
                'id': 'doc-$id-${e.key + 1}',
                'document_name': e.value,
                'is_mandatory': true,
                'copy_requirement': 'ORIGINAL / PHOTOCOPY',
                'where_to_obtain': 'Concerned Issuing Authority',
              })
          .toList(),
    );
  }

  static final List<CatalogSchemeEntry> schemes = [
    // Central Flagship Schemes
    _build(
      id: 'sch-pm-kisan', code: 'CENT-PMKISAN-001', name: 'Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)',
      level: 'CENTRAL', catSlug: 'agriculture-farmers', catName: 'Agriculture and Farmers',
      dept: 'Ministry of Agriculture & Farmers Welfare',
      benefits: 'Rs. 6,000 per year in three equal installments of Rs. 2,000 via DBT.',
      portal: 'https://pmkisan.gov.in/', source: 'https://pmkisan.gov.in/',
      procedure: 'Register on pmkisan.gov.in or visit CSC / Agriculture Office for e-KYC and land verification.',
      minAge: 18, farmer: true, officeIds: ['off-csc-all', 'off-panchayat-bdo', 'off-ap-gsws'],
      docNames: ['Aadhaar Card', 'Land Records / Pattadar Passbook', 'DBT Bank Passbook'],
    ),
    _build(
      id: 'sch-pmay-u', code: 'CENT-PMAYU-002', name: 'Pradhan Mantri Awas Yojana – Urban (PMAY-U)',
      level: 'CENTRAL', catSlug: 'housing', catName: 'Housing',
      dept: 'Ministry of Housing & Urban Affairs',
      benefits: 'Central housing assistance / interest subsidy for construction or acquisition of an affordable pucca house.',
      portal: 'https://pmaymis.gov.in/', source: 'https://pmaymis.gov.in/',
      procedure: 'Apply via pmaymis.gov.in or Municipal Corporation / ULB / CSC.',
      minAge: 18, incomeLimit: 600000, residence: 'URBAN', noPucca: true, officeIds: ['off-ulb-housing', 'off-csc-all'],
      docNames: ['Aadhaar Card', 'Income Certificate', 'Non-Ownership Self-Declaration'],
    ),
    _build(
      id: 'sch-pm-jay', code: 'CENT-PMJAY-003', name: 'Ayushman Bharat – Pradhan Mantri Jan Arogya Yojana (PM-JAY)',
      level: 'CENTRAL', catSlug: 'healthcare', catName: 'Healthcare',
      dept: 'National Health Authority (NHA)',
      benefits: 'Cashless secondary and tertiary hospitalization cover up to Rs. 5,00,000 per family per year.',
      portal: 'https://beneficiary.nha.gov.in/', source: 'https://pmjay.gov.in/',
      procedure: 'Verify family eligibility on beneficiary.nha.gov.in and generate Ayushman Card at CSC or hospital Ayushman Mitra.',
      incomeLimit: 250000, bpl: true, officeIds: ['off-ayushman-mitra', 'off-csc-all'],
      docNames: ['Aadhaar Card', 'Ration Card / SECC Record'],
    ),
    _build(
      id: 'sch-pms-nsp', code: 'CENT-PMS-004', name: 'Post Matric Scholarship Scheme (National Scholarship Portal)',
      level: 'CENTRAL', catSlug: 'education-scholarships', catName: 'Education and Scholarships',
      dept: 'Ministry of Social Justice / Tribal / Minority Affairs',
      benefits: 'Tuition fee reimbursement and maintenance allowance credited via DBT for post-matric students.',
      mode: 'ONLINE', portal: 'https://scholarships.gov.in/', source: 'https://scholarships.gov.in/',
      procedure: 'Complete OTR and submit post-matric scholarship form on scholarships.gov.in.',
      minAge: 15, maxAge: 35, incomeLimit: 250000, edu: 'Class 10+ / Post-Matric', student: true,
      socialTags: ['SC', 'ST', 'OBC', 'EWS', 'MINORITY'],
      docNames: ['Aadhaar Card', 'Income Certificate', 'Marksheet & Bonafide', 'Bank Passbook'],
    ),
    _build(
      id: 'sch-ssy', code: 'CENT-SSY-005', name: 'Sukanya Samriddhi Yojana (SSY)',
      level: 'CENTRAL', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'Ministry of Finance',
      benefits: 'High-interest government savings scheme with Section 80C tax exemption for the girl child.',
      mode: 'OFFLINE', portal: 'https://www.indiapost.gov.in/', source: 'https://www.nsiindia.gov.in/',
      procedure: 'Open an SSY account at India Post Office or authorized bank branch with birth certificate.',
      minAge: 0, maxAge: 9, gender: 'FEMALE', officeIds: ['off-indiapost', 'off-bank-branch'],
      docNames: ['Girl Child Birth Certificate', 'Parent Aadhaar & PAN'],
    ),
    _build(
      id: 'sch-pmmy', code: 'CENT-PMMY-006', name: 'Pradhan Mantri Mudra Yojana (PMMY)',
      level: 'CENTRAL', catSlug: 'business-entrepreneurship', catName: 'Business and Entrepreneurship',
      dept: 'Department of Financial Services',
      benefits: 'Collateral-free micro-enterprise loans up to Rs. 20 Lakh across Shishu, Kishore, Tarun & Tarun Plus.',
      portal: 'https://www.jansamarth.in/', source: 'https://www.mudra.org.in/',
      procedure: 'Apply on jansamarth.in or nearest Bank / MFI branch with business plan.',
      minAge: 18, maxAge: 65, officeIds: ['off-bank-branch', 'off-csc-all'],
      docNames: ['Aadhaar Card & PAN', 'Business Plan / Udyam Registration'],
    ),
    _build(
      id: 'sch-pm-vishwakarma', code: 'CENT-PMV-007', name: 'PM Vishwakarma Scheme',
      level: 'CENTRAL', catSlug: 'employment', catName: 'Employment and Skill Development',
      dept: 'Ministry of Micro, Small & Medium Enterprises',
      benefits: 'PM Vishwakarma ID, Rs. 15,000 toolkit e-voucher, Rs. 500/day stipend & collateral-free credit up to Rs. 3 Lakh.',
      portal: 'https://pmvishwakarma.gov.in/', source: 'https://pmvishwakarma.gov.in/',
      procedure: 'Register via CSC Digital Seva biometric e-KYC and obtain Gram Panchayat / ULB verification.',
      minAge: 18, artisan: true,
      docNames: ['Aadhaar Card', 'Ration Card', 'Bank Passbook'],
    ),
    _build(
      id: 'sch-pmmvy', code: 'CENT-PMMVY-010', name: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
      level: 'CENTRAL', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'Ministry of Women & Child Development',
      benefits: 'Rs. 5,000 maternity cash incentive (Rs. 6,000 for second girl child) via DBT.',
      portal: 'https://pmmvy.wcd.gov.in/',
      procedure: 'Register at Anganwadi Centre / Health facility or apply via PMMVY Citizen Portal / UMANG.',
      minAge: 19, gender: 'FEMALE', pregnant: true,
      docNames: ['Aadhaar Card', 'Mother & Child Protection (MCP) Card', 'Bank Passbook'],
    ),
    _build(
      id: 'sch-pmfby', code: 'CENT-PMFBY-012', name: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)',
      level: 'CENTRAL', catSlug: 'agriculture-farmers', catName: 'Agriculture and Farmers',
      dept: 'Ministry of Agriculture & Farmers Welfare',
      benefits: 'Comprehensive crop insurance covering natural calamities and yield loss at subsidized premiums.',
      portal: 'https://pmfby.gov.in/',
      procedure: 'Enroll via pmfby.gov.in, bank branch, or CSC before seasonal Kharif/Rabi cut-off dates.',
      minAge: 18, farmer: true, officeIds: ['off-csc-all', 'off-bank-branch'],
    ),
    _build(
      id: 'sch-pm-surya-ghar', code: 'CENT-SURYAGHAR-014', name: 'PM Surya Ghar: Muft Bijli Yojana',
      level: 'CENTRAL', catSlug: 'housing', catName: 'Housing',
      dept: 'Ministry of New & Renewable Energy',
      benefits: 'Central subsidy up to Rs. 78,000 for residential rooftop solar installation (up to 3 kW).',
      mode: 'ONLINE', portal: 'https://pmsuryaghar.gov.in/',
      procedure: 'Register on pmsuryaghar.gov.in with domestic electricity consumer number.',
      minAge: 18,
    ),
    _build(
      id: 'sch-pm-svanidhi', code: 'CENT-SVANIDHI-011', name: 'PM Street Vendor AtmaNirbhar Nidhi (PM SVANidhi)',
      level: 'CENTRAL', catSlug: 'business-entrepreneurship', catName: 'Business and Entrepreneurship',
      dept: 'Ministry of Housing and Urban Affairs',
      benefits: 'Collateral-free micro-credit tranches (Rs. 10,000, Rs. 20,000 & Rs. 50,000) with 7% interest subsidy.',
      portal: 'https://pmsvanidhi.mohua.gov.in/',
      procedure: 'Apply on pmsvanidhi.mohua.gov.in or ULB / CSC with Certificate of Vending / LoR.',
      minAge: 18, residence: 'URBAN', officeIds: ['off-ulb-housing', 'off-bank-branch', 'off-csc-all'],
    ),
    _build(
      id: 'sch-pmsby', code: 'CENT-PMSBY-013', name: 'Pradhan Mantri Suraksha Bima Yojana (PMSBY)',
      level: 'CENTRAL', catSlug: 'financial-assistance', catName: 'Financial Assistance',
      dept: 'Department of Financial Services',
      benefits: 'Rs. 2 Lakh accidental death & permanent disability cover at Rs. 20/year premium.',
      portal: 'https://jansuraksha.gov.in/',
      procedure: 'Submit auto-debit consent at Bank Branch, India Post, or netbanking.',
      minAge: 18, maxAge: 70, officeIds: ['off-bank-branch', 'off-indiapost'],
    ),
    _build(
      id: 'sch-apy', code: 'CENT-APY-009', name: 'Atal Pension Yojana (APY)',
      level: 'CENTRAL', catSlug: 'senior-citizens', catName: 'Senior Citizens',
      dept: 'PFRDA / Ministry of Finance',
      benefits: 'Guaranteed monthly pension of Rs. 1,000 to Rs. 5,000 from age 60.',
      portal: 'https://www.npscra.nsdl.co.in/',
      procedure: 'Apply through savings bank branch or India Post.',
      minAge: 18, maxAge: 40, officeIds: ['off-bank-branch', 'off-indiapost'],
    ),
    _build(
      id: 'sch-standup-india', code: 'CENT-STANDUP-015', name: 'Stand-Up India Scheme',
      level: 'CENTRAL', catSlug: 'business-entrepreneurship', catName: 'Business and Entrepreneurship',
      dept: 'Department of Financial Services',
      benefits: 'Bank loans from Rs. 10 Lakh to Rs. 1 Crore for SC/ST and Women greenfield entrepreneurs.',
      portal: 'https://www.standupmitra.in/',
      procedure: 'Apply on standupmitra.in / JanSamarth or Scheduled Commercial Bank branch.',
      minAge: 18, officeIds: ['off-bank-branch', 'off-csc-all'],
    ),
    _build(
      id: 'sch-ap-rbk', code: 'AP-RYTHUBHAROSA-013', name: 'Andhra Pradesh Farmer Investment Support (RBK)',
      level: 'STATE', stateId: 'st-ap', stateName: 'Andhra Pradesh', catSlug: 'agriculture-farmers', catName: 'Agriculture and Farmers',
      dept: 'Department of Agriculture, AP',
      benefits: 'Annual crop investment assistance via DBT for AP farmers.',
      mode: 'OFFLINE', portal: 'https://bm-sgsw.ap.gov.in/',
      procedure: 'Verify Webland & e-Crop at Rythu Seva Kendra (RBK) / Grama Sachivalayam.',
      minAge: 18, farmer: true, officeIds: ['off-ap-gsws'],
    ),
    _build(
      id: 'sch-ignoaps', code: 'CENT-IGNOAPS-009', name: 'Indira Gandhi National Old Age Pension Scheme (IGNOAPS)',
      level: 'CENTRAL', catSlug: 'senior-citizens', catName: 'Senior Citizens',
      dept: 'Ministry of Rural Development (NSAP)',
      benefits: 'Monthly central pension assistance (plus state top-up) for BPL citizens aged 60+.',
      portal: 'https://nsap.nic.in/', source: 'https://nsap.nic.in/',
      procedure: 'Apply at Gram Panchayat / Block / Municipal Welfare Office with age proof and BPL card.',
      minAge: 60, incomeLimit: 120000, bpl: true,
    ),

    // Representative Verified State & UT Flagship Schemes across all regions
    _build(
      id: 'sch-ap-ntr-bharosa', code: 'AP-NTRBHAROSA-011', name: 'NTR Bharosa Social Security Pension Scheme (Andhra Pradesh)',
      level: 'STATE', stateId: 'st-ap', stateName: 'Andhra Pradesh', catSlug: 'social-welfare', catName: 'Social Welfare',
      dept: 'SERP / AP Grama Sachivalayam',
      benefits: 'Monthly social security pension (Rs. 4,000–Rs. 15,000 by category) for eligible AP seniors, widows & PwDs.',
      mode: 'OFFLINE', portal: 'https://sspensions.ap.gov.in/', source: 'https://sspensions.ap.gov.in/',
      procedure: 'Apply via Welfare & Education Assistant at Grama / Ward Sachivalayam.',
      minAge: 18, incomeLimit: 144000, bpl: true, officeIds: ['off-ap-gsws'],
      docNames: ['Aadhaar Card', 'AP White Rice Card', 'Age / SADAREM Certificate'],
    ),
    _build(
      id: 'sch-ap-talliki', code: 'AP-TALLIKI-012', name: 'Talliki Vandanam Education Assistance (Andhra Pradesh)',
      level: 'STATE', stateId: 'st-ap', stateName: 'Andhra Pradesh', catSlug: 'education-scholarships', catName: 'Education and Scholarships',
      dept: 'School Education / AP GSWS',
      benefits: 'Annual education financial assistance via DBT to mothers/guardians of Class 1–12 students.',
      portal: 'https://bm-sgsw.ap.gov.in/', source: 'https://bm-sgsw.ap.gov.in/',
      procedure: 'Confirm 75% school attendance & mother NPCI bank link at Grama / Ward Sachivalayam.',
      minAge: 5, maxAge: 20, incomeLimit: 144000, student: true, bpl: true, officeIds: ['off-ap-gsws'],
    ),
    _build(
      id: 'sch-tn-pudhumai-penn', code: 'TN-PUDHUMAIPENN-001', name: 'Pudhumai Penn Higher Education Assurance Scheme (Tamil Nadu)',
      level: 'STATE', stateId: 'st-tn', stateName: 'Tamil Nadu', catSlug: 'education-scholarships', catName: 'Education and Scholarships',
      dept: 'Social Welfare & Women Empowerment, TN',
      benefits: 'Rs. 1,000/month DBT directly to bank accounts of eligible college girl students from TN govt/aided schools.',
      mode: 'ONLINE', portal: 'https://www.pudhumaipenn.tn.gov.in/',
      procedure: 'Register via college Nodal Officer on pudhumaipenn.tn.gov.in with EMIS ID.',
      gender: 'FEMALE', student: true,
    ),
    _build(
      id: 'sch-tn-kmut', code: 'TN-KMUT-002', name: 'Kalaignar Magalir Urimai Thittam (Tamil Nadu)',
      level: 'STATE', stateId: 'st-tn', stateName: 'Tamil Nadu', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'Special Programme Implementation Dept, TN',
      benefits: 'Rs. 1,000 monthly rights grant credited directly to eligible women household heads in Tamil Nadu.',
      portal: 'https://kmut.tn.gov.in/',
      procedure: 'Apply via Fair Price Shop camps / e-Sevai / kmut.tn.gov.in.',
      minAge: 21, incomeLimit: 250000, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-tg-rythu-bharosa', code: 'TG-RYTHUBHAROSA-001', name: 'Rythu Bharosa (Telangana Farmer Investment Support)',
      level: 'STATE', stateId: 'st-tg', stateName: 'Telangana', catSlug: 'agriculture-farmers', catName: 'Agriculture and Farmers',
      dept: 'Department of Agriculture, Telangana',
      benefits: 'Seasonal agricultural investment assistance per acre via DBT.',
      mode: 'OFFLINE', portal: 'https://www.telangana.gov.in/',
      procedure: 'Verify Pattadar passbook and Aadhaar with Village/Mandal AEO.',
      minAge: 18, farmer: true,
    ),
    _build(
      id: 'sch-ka-gruha-lakshmi', code: 'KA-GRUHALAKSHMI-001', name: 'Gruha Lakshmi Scheme (Karnataka)',
      level: 'STATE', stateId: 'st-ka', stateName: 'Karnataka', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'Dept of Women & Child Development, Karnataka',
      benefits: 'Rs. 2,000/month directly to woman head of eligible Karnataka Ration Card households.',
      portal: 'https://sevasindhu.karnataka.gov.in/',
      procedure: 'Register at Seva Sindhu / Grama One / Karnataka One centres.',
      minAge: 18, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-mh-ladki-bahin', code: 'MH-LADKIBAHIN-001', name: 'Mukhyamantri Majhi Ladki Bahin Yojana (Maharashtra)',
      level: 'STATE', stateId: 'st-mh', stateName: 'Maharashtra', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'WCD Department, Maharashtra',
      benefits: 'Rs. 1,500 per month DBT directly to eligible Maharashtra women aged 21–65.',
      portal: 'https://ladakibahin.maharashtra.gov.in/',
      procedure: 'Apply via ladakibahin.maharashtra.gov.in or Setu Kendra / Anganwadi.',
      minAge: 21, maxAge: 65, incomeLimit: 250000, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-wb-lakshmir-bhandar', code: 'WB-LAKSHMIRBHANDAR-001', name: 'Lakshmir Bhandar Scheme (West Bengal)',
      level: 'STATE', stateId: 'st-wb', stateName: 'West Bengal', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'WCD & Social Welfare, West Bengal',
      benefits: 'Monthly financial support of Rs. 1,200 (SC/ST) or Rs. 1,000 (General/OBC) to women aged 25–60.',
      mode: 'OFFLINE', portal: 'https://socialsecurity.wb.gov.in/',
      procedure: 'Apply at Duare Sarkar camp or BDO/Municipal Office.',
      minAge: 25, maxAge: 60, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-od-subhadra', code: 'OD-SUBHADRA-001', name: 'SUBHADRA Yojana (Odisha)',
      level: 'STATE', stateId: 'st-od', stateName: 'Odisha', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'WCD Department, Odisha',
      benefits: 'Rs. 10,000 per year (total Rs. 50,000 over 5 years) via Aadhaar DBT.',
      portal: 'https://subhadra.odisha.gov.in/',
      procedure: 'Apply at Mo Seba Kendra / CSC / Anganwadi with Aadhaar e-KYC.',
      minAge: 21, maxAge: 60, incomeLimit: 250000, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-up-kanya-sumangala', code: 'UP-KANYASUMANGALA-001', name: 'Mukhyamantri Kanya Sumangala Yojana (Uttar Pradesh)',
      level: 'STATE', stateId: 'st-up', stateName: 'Uttar Pradesh', catSlug: 'education-scholarships', catName: 'Education and Scholarships',
      dept: 'WCD Department, Uttar Pradesh',
      benefits: 'Total Rs. 25,000 across 6 education & immunization milestones for girl children.',
      mode: 'ONLINE', portal: 'https://mksy.up.gov.in/',
      procedure: 'Register online on mksy.up.gov.in or Jan Seva Kendra.',
      incomeLimit: 300000, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-dl-ladli', code: 'DL-LADLI-001', name: 'Delhi Ladli Scheme',
      level: 'UT', stateId: 'ut-dl', stateName: 'Delhi', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'WCD Department, Govt of NCT of Delhi',
      benefits: 'Stage-linked deposits payable with accrued interest at age 18 + Class 10/12 milestones.',
      portal: 'https://edistrict.delhigovt.nic.in/',
      procedure: 'Apply via Delhi e-District portal / District WCD office.',
      maxAge: 18, incomeLimit: 100000, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-ar-ddusy', code: 'AR-DDUSY-001', name: 'Deen Dayal Upadhyaya Swavalamban Yojana (Arunachal Pradesh)',
      level: 'STATE', stateId: 'st-ar', stateName: 'Arunachal Pradesh', catSlug: 'business-entrepreneurship', catName: 'Business and Entrepreneurship',
      dept: 'Dept of Planning & Investment, AP', benefits: 'Capital investment subsidy for APST youth entrepreneurship.',
      portal: 'https://arunachalpradesh.gov.in/', procedure: 'Submit DPR to District Planning Office & partner banks.', minAge: 18, socialTags: ['ST'],
    ),
    _build(
      id: 'sch-as-orunodoi', code: 'AS-ORUNODOI-001', name: 'Orunodoi Scheme (Assam)',
      level: 'STATE', stateId: 'st-as', stateName: 'Assam', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'Finance Department, Assam', benefits: 'Monthly DBT household assistance for eligible women nominees.',
      portal: 'https://assam.gov.in/', procedure: 'Apply via Gram Panchayat / ULB verification camps.', minAge: 18, incomeLimit: 200000, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-br-udyami', code: 'BR-UDYAMI-001', name: 'Mukhyamantri Udyami Yojana (Bihar)',
      level: 'STATE', stateId: 'st-br', stateName: 'Bihar', catSlug: 'business-entrepreneurship', catName: 'Business and Entrepreneurship',
      dept: 'Dept of Industries, Bihar', benefits: 'Up to Rs. 10 Lakh MSME assistance (50% grant + 50% concessional loan).',
      portal: 'https://udyami.bihar.gov.in/', procedure: 'Register online at udyami.bihar.gov.in.', minAge: 18, maxAge: 50,
    ),
    _build(
      id: 'sch-cg-mahatari-vandan', code: 'CG-MAHATARI-001', name: 'Mahatari Vandan Yojana (Chhattisgarh)',
      level: 'STATE', stateId: 'st-cg', stateName: 'Chhattisgarh', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'WCD Dept, Chhattisgarh', benefits: 'Rs. 1,000/month DBT to eligible married/widowed/divorced women.',
      portal: 'https://mahtarivandan.cgstate.gov.in/', procedure: 'Apply via mahtarivandan.cgstate.gov.in or Anganwadi.', minAge: 21, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-ga-dsss', code: 'GA-DSSS-001', name: 'Dayanand Social Security Scheme (Goa)',
      level: 'STATE', stateId: 'st-ga', stateName: 'Goa', catSlug: 'social-welfare', catName: 'Social Welfare',
      dept: 'Social Welfare Dept, Goa', benefits: 'Monthly social security pension starting from Rs. 2,000.',
      portal: 'https://goaonline.gov.in/', procedure: 'Apply via goaonline.gov.in or Social Welfare Directorate.',
    ),
    _build(
      id: 'sch-gj-vridha-sahay', code: 'GJ-VRIDHA-002', name: 'Vridha Sahay Yojana (Gujarat)',
      level: 'STATE', stateId: 'st-gj', stateName: 'Gujarat', catSlug: 'senior-citizens', catName: 'Senior Citizens',
      dept: 'Social Justice Dept, Gujarat', benefits: 'Monthly old-age pension via DBT for eligible senior citizens.',
      portal: 'https://www.digitalgujarat.gov.in/', procedure: 'Apply via Digital Gujarat or Mamlatdar Office.', minAge: 60, incomeLimit: 150000,
    ),
    _build(
      id: 'sch-hr-mmpuy', code: 'HR-MMPUY-001', name: 'Mukhyamantri Antyodaya Parivar Utthan Abhiyan (Haryana)',
      level: 'STATE', stateId: 'st-hr', stateName: 'Haryana', catSlug: 'social-welfare', catName: 'Social Welfare',
      dept: 'CRID, Haryana', benefits: 'Integrated livelihood loans & social security linkage for PPP families.',
      portal: 'https://saralharyana.gov.in/', procedure: 'Apply via saralharyana.gov.in or Antyodaya Melas.', incomeLimit: 180000,
    ),
    _build(
      id: 'sch-hp-himcare', code: 'HP-HIMCARE-001', name: 'HIMCARE Health Insurance (Himachal Pradesh)',
      level: 'STATE', stateId: 'st-hp', stateName: 'Himachal Pradesh', catSlug: 'healthcare', catName: 'Healthcare',
      dept: 'Health & Family Welfare, HP', benefits: 'Cashless hospitalization up to Rs. 5,00,000 per family/year.',
      portal: 'https://hpsbys.in/', procedure: 'Enroll via hpsbys.in or Lok Mitra Kendra.', officeIds: ['off-ayushman-mitra', 'off-csc-all'],
    ),
    _build(
      id: 'sch-jh-mmmsy', code: 'JH-MMMSY-001', name: 'Jharkhand Mukhyamantri Maiya Samman Yojana (MMMSY)',
      level: 'STATE', stateId: 'st-jh', stateName: 'Jharkhand', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'WCD & Social Security, Jharkhand', benefits: 'Monthly DBT financial assistance to eligible women aged 18–50.',
      portal: 'https://mmmsy.jharkhand.gov.in/', procedure: 'Apply via Pragya Kendra (CSC) or mmmsy.jharkhand.gov.in.', minAge: 18, maxAge: 50, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-kl-auegs', code: 'KL-AUEGS-002', name: 'Ayyankali Urban Employment Guarantee Scheme (Kerala)',
      level: 'STATE', stateId: 'st-kl', stateName: 'Kerala', catSlug: 'employment', catName: 'Employment and Skill Development',
      dept: 'LSGD, Kerala', benefits: 'Guaranteed 100 days urban wage employment per household/year.',
      portal: 'https://kerala.gov.in/', procedure: 'Register at Municipality / Municipal Corporation office.', minAge: 18, residence: 'URBAN',
    ),
    _build(
      id: 'sch-mp-ladli-behna', code: 'MP-LADLIBEHNA-001', name: 'Mukhyamantri Ladli Behna Yojana (Madhya Pradesh)',
      level: 'STATE', stateId: 'st-mp', stateName: 'Madhya Pradesh', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'WCD Dept, Madhya Pradesh', benefits: 'Rs. 1,250/month DBT directly to eligible MP women aged 21–60.',
      portal: 'https://cmladlibahna.mp.gov.in/', procedure: 'Register at Gram Panchayat / Ward Office with Samagra ID.', minAge: 21, maxAge: 60, incomeLimit: 250000, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-mn-cmht', code: 'MN-CMHT-001', name: 'Chief Minister-gi Hakshelgi Tengbang (CMHT - Manipur)',
      level: 'STATE', stateId: 'st-mn', stateName: 'Manipur', catSlug: 'healthcare', catName: 'Healthcare',
      dept: 'Health & Family Welfare, Manipur', benefits: 'Cashless hospitalization cover up to Rs. 5,00,000 per family/year.',
      portal: 'https://manipur.gov.in/', procedure: 'Enroll at CMHT hospital kiosk or CSC.', bpl: true, officeIds: ['off-ayushman-mitra', 'off-csc-all'],
    ),
    _build(
      id: 'sch-ml-mhis', code: 'ML-MHIS-001', name: 'Megha Health Insurance Scheme (Meghalaya)',
      level: 'STATE', stateId: 'st-ml', stateName: 'Meghalaya', catSlug: 'healthcare', catName: 'Healthcare',
      dept: 'Health & Family Welfare, Meghalaya', benefits: 'Universal cashless health cover up to Rs. 5,00,000 per household/year.',
      portal: 'https://mhis.org.in/', procedure: 'Enroll at MHIS enrolment kiosk or empaneled hospital.', officeIds: ['off-ayushman-mitra', 'off-csc-all'],
    ),
    _build(
      id: 'sch-mz-muhcs', code: 'MZ-MUHCS-002', name: 'Mizoram Universal Healthcare Scheme (MUHCS)',
      level: 'STATE', stateId: 'st-mz', stateName: 'Mizoram', catSlug: 'healthcare', catName: 'Healthcare',
      dept: 'Health & Family Welfare, Mizoram', benefits: 'Cashless inpatient health insurance up to Rs. 5 Lakh/year.',
      portal: 'https://mizoram.gov.in/', procedure: 'Enroll via Mizoram State Health Care Society.', officeIds: ['off-ayushman-mitra', 'off-csc-all'],
    ),
    _build(
      id: 'sch-nl-cmhis', code: 'NL-CMHIS-001', name: 'Chief Minister Health Insurance Scheme (CMHIS - Nagaland)',
      level: 'STATE', stateId: 'st-nl', stateName: 'Nagaland', catSlug: 'healthcare', catName: 'Healthcare',
      dept: 'Health & Family Welfare, Nagaland', benefits: 'Cashless health coverage up to Rs. 5,00,000 per family/year.',
      portal: 'https://cmhis.nagaland.gov.in/', procedure: 'Enroll via cmhis.nagaland.gov.in or CSC.', officeIds: ['off-ayushman-mitra', 'off-csc-all'],
    ),
    _build(
      id: 'sch-pb-smart-ration', code: 'PB-SMARTRATION-001', name: 'Punjab Atta-Dal / Smart Ration Card Scheme',
      level: 'STATE', stateId: 'st-pb', stateName: 'Punjab', catSlug: 'social-welfare', catName: 'Social Welfare',
      dept: 'Food & Civil Supplies, Punjab', benefits: 'Subsidized foodgrains via Smart Ration Cards.',
      portal: 'https://foodsuppb.gov.in/', procedure: 'Apply via Sewa Kendra or DFSC office.', bpl: true,
    ),
    _build(
      id: 'sch-rj-chiranjeevi', code: 'RJ-CHIRANJEEVI-001', name: 'Mukhyamantri Chiranjeevi / Ayushman Arogya Health Insurance (Rajasthan)',
      level: 'STATE', stateId: 'st-rj', stateName: 'Rajasthan', catSlug: 'healthcare', catName: 'Healthcare',
      dept: 'Medical & Health Dept, Rajasthan', benefits: 'Cashless inpatient hospitalization cover via Jan Aadhaar.',
      portal: 'https://chiranjeevi.rajasthan.gov.in/', procedure: 'Enroll via SSO Rajasthan portal or e-Mitra.', officeIds: ['off-ayushman-mitra', 'off-csc-all'],
    ),
    _build(
      id: 'sch-sk-sgky', code: 'SK-SGKY-002', name: 'Sikkim Garib Kalyan Yojana (SGKY)',
      level: 'STATE', stateId: 'st-sk', stateName: 'Sikkim', catSlug: 'social-welfare', catName: 'Social Welfare',
      dept: 'Social Welfare Dept, Sikkim', benefits: 'Targeted welfare, health & livelihood assistance for low-income families.',
      portal: 'https://sikkim.gov.in/', procedure: 'Apply via District Social Welfare Office / Gram Panchayat.', bpl: true,
    ),
    _build(
      id: 'sch-tr-trlm', code: 'TR-TRLM-001', name: 'Tripura Rural Livelihood Mission (TRLM) SHG Support',
      level: 'STATE', stateId: 'st-tr', stateName: 'Tripura', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'Rural Development Dept, Tripura', benefits: 'Revolving Fund & Community Investment Fund grants for rural women SHGs.',
      portal: 'https://trlm.tripura.gov.in/', procedure: 'Join/register SHG at Block Mission Management Unit.', minAge: 18, gender: 'FEMALE', residence: 'RURAL',
    ),
    _build(
      id: 'sch-uk-nanda-gaura', code: 'UK-NANDAGAURA-001', name: 'Nanda Gaura Yojana (Uttarakhand)',
      level: 'STATE', stateId: 'st-uk', stateName: 'Uttarakhand', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'WCD Dept, Uttarakhand', benefits: 'Rs. 11,000 on girl birth & Rs. 51,000 after Class 12.',
      portal: 'https://nandagaurauk.in/', procedure: 'Apply via nandagaurauk.in through Anganwadi / CDPO.', maxAge: 25, incomeLimit: 72000, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-an-dulari', code: 'AN-DULARI-001', name: 'DULARI Scheme (Andaman & Nicobar Islands)',
      level: 'UT', stateId: 'ut-an', stateName: 'Andaman and Nicobar Islands', catSlug: 'women-empowerment', catName: 'Women Empowerment',
      dept: 'Directorate of Health Services, A&N', benefits: 'Fixed deposit milestone incentives safeguarding newborn girl children.',
      portal: 'https://www.andaman.gov.in/', procedure: 'Register at District Hospital / PHC.', maxAge: 18, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-ch-widow-pension', code: 'CH-WIDOWPENSION-001', name: 'Pension to Widows & Destitute Women (Chandigarh)',
      level: 'UT', stateId: 'ut-ch', stateName: 'Chandigarh', catSlug: 'social-welfare', catName: 'Social Welfare',
      dept: 'Social Welfare Dept, Chandigarh', benefits: 'Rs. 1,000/month pension directly credited to bank account.',
      portal: 'https://chandigarh.gov.in/', procedure: 'Apply via Sampark Centre or Sector 17 Social Welfare Dept.', minAge: 18, maxAge: 59, gender: 'FEMALE',
    ),
    _build(
      id: 'sch-dh-old-age', code: 'DH-OAPENSION-001', name: 'Old Age Pension Scheme (DNH & DD)',
      level: 'UT', stateId: 'ut-dh', stateName: 'Dadra and Nagar Haveli and Daman and Diu', catSlug: 'senior-citizens', catName: 'Senior Citizens',
      dept: 'Social Welfare Dept, DNH & DD', benefits: 'Rs. 1,500–Rs. 2,000/month senior citizen pension.',
      portal: 'https://ddd.gov.in/', procedure: 'Apply via Mamlatdar / CSC in Silvassa, Daman, or Diu.', minAge: 60, incomeLimit: 150000,
    ),
    _build(
      id: 'sch-jk-sehat', code: 'JK-SEHAT-002', name: 'AB-PMJAY SEHAT Universal Health Cover (Jammu & Kashmir)',
      level: 'UT', stateId: 'ut-jk', stateName: 'Jammu and Kashmir', catSlug: 'healthcare', catName: 'Healthcare',
      dept: 'State Health Agency, J&K', benefits: 'Universal Rs. 5,00,000 cashless family health cover across J&K residents.',
      portal: 'https://jk.gov.in/', procedure: 'Generate Golden Card at Khidmat Centre / CSC / Hospital.', officeIds: ['off-ayushman-mitra', 'off-csc-all'],
    ),
    _build(
      id: 'sch-la-yountab', code: 'LA-YOUNTAB-001', name: 'YounTab Scheme (UT Ladakh Digital Education)',
      level: 'UT', stateId: 'ut-la', stateName: 'Ladakh', catSlug: 'education-scholarships', catName: 'Education and Scholarships',
      dept: 'School Education & IT, Ladakh', benefits: 'Free pre-loaded learning tablets for govt school students (Classes 6–12).',
      portal: 'https://ladakh.nic.in/', procedure: 'Distributed through Govt Schools under LAHDC.', minAge: 10, maxAge: 19, student: true,
    ),
    _build(
      id: 'sch-ld-scholarship', code: 'LD-SCHOLARSHIP-001', name: 'Lakshadweep Scholarship Scheme',
      level: 'UT', stateId: 'ut-ld', stateName: 'Lakshadweep', catSlug: 'education-scholarships', catName: 'Education and Scholarships',
      dept: 'Department of Education, Lakshadweep', benefits: 'Monthly stipends up to Rs. 3,000/month plus book grants for island students.',
      portal: 'https://scholarships.gov.in/', procedure: 'Apply online via scholarships.gov.in.', incomeLimit: 200000, student: true,
    ),
    _build(
      id: 'sch-py-oap-pension', code: 'PY-OAPENSION-002', name: 'Old Age and Destitute Pension Scheme (Puducherry)',
      level: 'UT', stateId: 'ut-py', stateName: 'Puducherry', catSlug: 'senior-citizens', catName: 'Senior Citizens',
      dept: 'WCD Department, Puducherry', benefits: 'Monthly pension Rs. 2,500–Rs. 3,500+ across Puducherry, Karaikal, Mahe & Yanam.',
      portal: 'https://www.py.gov.in/', procedure: 'Apply via Anganwadi / WCD Office / CSC.', minAge: 60, incomeLimit: 75000,
    ),
  ];

  static Map<String, dynamic> evaluateRecommendations(Map<String, dynamic> profile, String statusEligibleLabel, String statusMoreInfoLabel, String statusNotEligibleLabel, {String lang = 'en'}) {
    final userStateId = profile['state_ut_id'] as String?;
    final age = (profile['age'] as num?)?.toInt();
    final gender = profile['gender']?.toString().toUpperCase();
    final income = (profile['annual_income'] as num?)?.toDouble();
    final residence = profile['residence_type']?.toString().toUpperCase();
    final socialCategory = profile['social_category']?.toString().toUpperCase();
    final edu = profile['education_level'] as String?;
    final isBpl = profile['is_bpl'] as bool?;
    final isStudent = profile['is_student'] as bool?;
    final isFarmer = profile['is_farmer'] as bool?;
    final isArtisan = profile['is_artisan'] as bool?;
    final isPregnant = profile['is_pregnant_or_lactating'] as bool?;
    final hasDisability = profile['has_disability'] as bool?;
    final ownsPucca = profile['owns_pucca_house'] as bool?;

    final scoped = schemes.where((e) {
      if (e.scheme.jurisdictionLevel == 'CENTRAL') return true;
      return userStateId != null && e.stateUtId == userStateId;
    }).toList();

    final recs = <RecommendationModel>[];

    for (final entry in scoped) {
      final reasons = <String>[];
      final missing = <String>[];
      final failed = <String>[];
      var checksTotal = 0;
      var checksPassed = 0;

      reasons.add(
        entry.scheme.jurisdictionLevel == 'CENTRAL'
            ? AppLocalizations.t(lang, 'reason_central')
            : '${AppLocalizations.t(lang, 'reason_state')} (${entry.scheme.stateUtName}).',
      );

      if (entry.minAge != null || entry.maxAge != null) {
        checksTotal++;
        if (age == null) {
          missing.add(AppLocalizations.missingFieldLabel('age', lang));
        } else if ((entry.minAge != null && age < entry.minAge!) || (entry.maxAge != null && age > entry.maxAge!)) {
          failed.add('Age $age outside permitted range.');
        } else {
          checksPassed++;
          reasons.add('${AppLocalizations.t(lang, 'reason_age_ok')} ($age)');
        }
      }

      if (entry.annualIncomeLimit != null) {
        checksTotal++;
        if (income == null) {
          missing.add(AppLocalizations.missingFieldLabel('annual_income', lang));
        } else if (income > entry.annualIncomeLimit!) {
          failed.add('Annual income exceeds limit of Rs. ${entry.annualIncomeLimit!.toInt()}.');
        } else {
          checksPassed++;
          reasons.add(AppLocalizations.t(lang, 'reason_income_ok'));
        }
      }

      if (entry.genderRestriction != null && entry.genderRestriction != 'ANY') {
        checksTotal++;
        if (gender == null || gender.isEmpty) {
          missing.add(AppLocalizations.missingFieldLabel('gender', lang));
        } else if (gender != entry.genderRestriction!.toUpperCase()) {
          failed.add('Restricted to ${entry.genderRestriction} applicants.');
        } else {
          checksPassed++;
          reasons.add(AppLocalizations.t(lang, 'reason_gender_ok'));
        }
      }

      if (entry.residenceType != 'ALL' && entry.residenceType != 'BOTH') {
        checksTotal++;
        if (residence == null || residence.isEmpty) {
          missing.add(AppLocalizations.missingFieldLabel('residence_type', lang));
        } else if (residence != entry.residenceType.toUpperCase()) {
          failed.add('Applicable to ${entry.residenceType} locations.');
        } else {
          checksPassed++;
          reasons.add('${AppLocalizations.t(lang, 'reason_res_ok')} (${entry.residenceType})');
        }
      }

      if (entry.socialCategoryTags != null && entry.socialCategoryTags!.isNotEmpty) {
        checksTotal++;
        if (socialCategory == null || socialCategory.isEmpty) {
          missing.add(AppLocalizations.missingFieldLabel('social_category', lang));
        } else if (!entry.socialCategoryTags!.map((c) => c.toUpperCase()).contains(socialCategory)) {
          failed.add('Requires category in ${entry.socialCategoryTags!.join(", ")}.');
        } else {
          checksPassed++;
          reasons.add('${AppLocalizations.t(lang, 'social_category')} ($socialCategory)');
        }
      }

      void checkFlag(bool? req, bool? val, String field, String label) {
        if (req == true) {
          checksTotal++;
          if (val == null) {
            missing.add(AppLocalizations.missingFieldLabel(field, lang));
          } else if (!val) {
            failed.add('Requires $label.');
          } else {
            checksPassed++;
            reasons.add('${AppLocalizations.t(lang, 'reason_matches')}: ${AppLocalizations.missingFieldLabel(field, lang)}');
          }
        }
      }

      checkFlag(entry.requiresBpl, isBpl, 'is_bpl', AppLocalizations.t(lang, 'chk_bpl'));
      checkFlag(entry.requiresStudent, isStudent, 'is_student', AppLocalizations.t(lang, 'chk_student'));
      checkFlag(entry.requiresFarmer, isFarmer, 'is_farmer', AppLocalizations.t(lang, 'chk_farmer'));
      checkFlag(entry.requiresArtisan, isArtisan, 'is_artisan', AppLocalizations.t(lang, 'chk_artisan'));
      checkFlag(entry.requiresPregnantOrLactating, isPregnant, 'is_pregnant_or_lactating', AppLocalizations.t(lang, 'chk_pregnant'));
      checkFlag(entry.requiresDisability, hasDisability, 'has_disability', AppLocalizations.t(lang, 'chk_disability'));

      if (entry.educationRequirement != null) {
        checksTotal++;
        if (edu == null || edu.isEmpty) {
          missing.add(AppLocalizations.missingFieldLabel('education_level', lang));
        } else {
          checksPassed++;
          reasons.add('${AppLocalizations.t(lang, 'reason_edu_ok')} ($edu)');
        }
      }

      if (entry.mustNotOwnPuccaHouse == true) {
        checksTotal++;
        if (ownsPucca == null) {
          missing.add(AppLocalizations.missingFieldLabel('owns_pucca_house', lang));
        } else if (ownsPucca) {
          failed.add('Households owning a pucca house are excluded.');
        } else {
          checksPassed++;
          reasons.add(AppLocalizations.t(lang, 'reason_pucca_ok'));
        }
      }

      var status = 'LIKELY_ELIGIBLE';
      var label = statusEligibleLabel;
      if (failed.isNotEmpty) {
        status = 'NOT_ELIGIBLE';
        label = statusNotEligibleLabel;
      } else if (missing.isNotEmpty) {
        status = 'MORE_INFO_REQUIRED';
        label = statusMoreInfoLabel;
      }

      final baseScore = checksTotal == 0 ? (failed.isNotEmpty ? 15.0 : 75.0) : (checksPassed / checksTotal) * 80.0;
      final bonus = entry.scheme.jurisdictionLevel != 'CENTRAL' && failed.isEmpty ? 15.0 : 10.0;
      final penalty = (missing.length * 8.0).clamp(0.0, 35.0);
      final score = status == 'NOT_ELIGIBLE'
          ? (baseScore * 0.35).clamp(5.0, 45.0)
          : (baseScore + bonus - penalty + (missing.isEmpty ? 5.0 : 0.0)).clamp(10.0, 98.0);

      recs.add(RecommendationModel(
        scheme: entry.scheme,
        eligibilityStatus: status,
        statusLabel: label,
        matchScore: double.parse(score.toStringAsFixed(1)),
        explanationReasons: reasons,
        missingFields: missing.toSet().toList(),
        failedCriteria: failed,
      ));
    }

    const order = {'LIKELY_ELIGIBLE': 0, 'MORE_INFO_REQUIRED': 1, 'NOT_ELIGIBLE': 2};
    recs.sort((a, b) {
      final c = (order[a.eligibilityStatus] ?? 9).compareTo(order[b.eligibilityStatus] ?? 9);
      return c != 0 ? c : b.matchScore.compareTo(a.matchScore);
    });

    return {
      'recommendations': recs,
      'likely_eligible': recs.where((r) => r.eligibilityStatus == 'LIKELY_ELIGIBLE').length,
      'more_info': recs.where((r) => r.eligibilityStatus == 'MORE_INFO_REQUIRED').length,
    };
  }

  static Map<String, dynamic> buildLocalGuide(
    String schemeId,
    Map<String, dynamic> profile,
    Map<String, bool> stepDone,
    Map<String, bool> docDone, {
    String lang = 'en',
  }) {
    final entry = schemes.firstWhere((e) => e.scheme.id == schemeId, orElse: () => schemes.first);
    final userStateId = profile['state_ut_id'] as String?;
    final targetStateId = entry.scheme.jurisdictionLevel != 'CENTRAL' ? entry.stateUtId : userStateId;

    final offices = verifiedOffices.where((o) {
      if (!entry.officeIds.contains(o['id'])) return false;
      if (o['jurisdiction_level'] == 'CENTRAL') return true;
      return targetStateId != null && o['state_ut_id'] == targetStateId;
    }).toList();

    final steps = [
      {
        'id': '$schemeId-step-1',
        'step_number': 1,
        'title': AppLocalizations.t(lang, 'step1_title'),
        'instructions': entry.applicationProcedure,
        'officer_designation': targetStateId == 'st-ap'
            ? 'Welfare and Education Assistant / MPDO (AP GSWS)'
            : 'Authorized Department / CSC / Taluk Nodal Officer',
        'signature_required_label': AppLocalizations.t(lang, 'official_confirm'),
        'official_source_url': entry.scheme.officialSourceUrl,
        'is_completed': stepDone['$schemeId-step-1'] ?? false,
      },
      {
        'id': '$schemeId-step-2',
        'step_number': 2,
        'title': AppLocalizations.t(lang, 'step2_title'),
        'instructions': '${AppLocalizations.t(lang, 'official_portal')}: ${entry.scheme.officialApplicationUrl ?? entry.whereToApply}',
        'officer_designation': 'District / Block Sanctioning Authority',
        'signature_required_label': AppLocalizations.t(lang, 'official_confirm'),
        'official_source_url': entry.scheme.officialSourceUrl,
        'is_completed': stepDone['$schemeId-step-2'] ?? false,
      },
    ];

    return {
      'scheme': entry.scheme,
      'where_to_apply': entry.whereToApply,
      'steps': steps,
      'documents': entry.documents,
      'document_readiness': docDone,
      'responsible_offices': offices,
    };
  }
}
