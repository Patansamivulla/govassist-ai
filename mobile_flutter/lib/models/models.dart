class StateUTModel {
  final String id;
  final String code;
  final String name;
  final String jurisdictionType;

  StateUTModel({required this.id, required this.code, required this.name, required this.jurisdictionType});

  factory StateUTModel.fromJson(Map<String, dynamic> json) => StateUTModel(
        id: json['id'].toString(),
        code: json['code'] ?? '',
        name: json['name'] ?? '',
        jurisdictionType: json['jurisdiction_type'] ?? 'STATE',
      );
}

class SchemeModel {
  final String id;
  final String schemeCode;
  final String schemeName;
  final String jurisdictionLevel;
  final String? stateUtName;
  final String? categoryName;
  final String? departmentName;
  final String benefitsSummary;
  final String applicationMode;
  final String? officialApplicationUrl;
  final String officialSourceUrl;
  final String verificationStatus;

  SchemeModel({
    required this.id,
    required this.schemeCode,
    required this.schemeName,
    required this.jurisdictionLevel,
    this.stateUtName,
    this.categoryName,
    this.departmentName,
    required this.benefitsSummary,
    required this.applicationMode,
    this.officialApplicationUrl,
    required this.officialSourceUrl,
    required this.verificationStatus,
  });

  factory SchemeModel.fromJson(Map<String, dynamic> json) => SchemeModel(
        id: json['id'].toString(),
        schemeCode: json['scheme_code'] ?? '',
        schemeName: json['scheme_name'] ?? '',
        jurisdictionLevel: json['jurisdiction_level'] ?? 'CENTRAL',
        stateUtName: json['state_ut_name'],
        categoryName: json['category_name'],
        departmentName: json['department_name'],
        benefitsSummary: json['benefits_summary'] ?? '',
        applicationMode: json['application_mode'] ?? 'BOTH',
        officialApplicationUrl: json['official_application_url'],
        officialSourceUrl: json['official_source_url'] ?? '',
        verificationStatus: json['verification_status'] ?? 'VERIFIED',
      );
}

class RecommendationModel {
  final SchemeModel scheme;
  final String eligibilityStatus;
  final String statusLabel;
  final double matchScore;
  final List<String> explanationReasons;
  final List<String> missingFields;
  final List<String> failedCriteria;

  RecommendationModel({
    required this.scheme,
    required this.eligibilityStatus,
    required this.statusLabel,
    required this.matchScore,
    required this.explanationReasons,
    required this.missingFields,
    required this.failedCriteria,
  });

  factory RecommendationModel.fromJson(Map<String, dynamic> json) => RecommendationModel(
        scheme: SchemeModel.fromJson(json['scheme']),
        eligibilityStatus: json['eligibility_status'] ?? 'MORE_INFO_REQUIRED',
        statusLabel: json['status_label'] ?? '',
        matchScore: (json['match_score'] ?? 0).toDouble(),
        explanationReasons: List<String>.from(json['explanation_reasons'] ?? []),
        missingFields: List<String>.from(json['missing_fields'] ?? []),
        failedCriteria: List<String>.from(json['failed_criteria'] ?? []),
      );
}

class ApplicationStepModel {
  final String id;
  final int stepNumber;
  final String title;
  final String instructions;
  final String officerDesignation;
  final String signatureRequiredLabel;
  final String officialSourceUrl;
  bool isCompleted;

  ApplicationStepModel({
    required this.id,
    required this.stepNumber,
    required this.title,
    required this.instructions,
    required this.officerDesignation,
    required this.signatureRequiredLabel,
    required this.officialSourceUrl,
    this.isCompleted = false,
  });

  factory ApplicationStepModel.fromJson(Map<String, dynamic> json) => ApplicationStepModel(
        id: json['id'].toString(),
        stepNumber: json['step_number'] ?? 1,
        title: json['title'] ?? '',
        instructions: json['instructions'] ?? '',
        officerDesignation: json['officer_designation'] ?? 'Official confirmation required.',
        signatureRequiredLabel: json['signature_required_label'] ?? 'Official confirmation required.',
        officialSourceUrl: json['official_source_url'] ?? '',
        isCompleted: json['is_completed'] ?? false,
      );
}

class OfficeModel {
  final String id;
  final String name;
  final String officeType;
  final String jurisdictionLevel;
  final String? stateUtId;
  final String addressLine;
  final double? latitude;
  final double? longitude;
  final String officialContact;
  final String officialSourceUrl;
  final String verificationStatus;
  final double? distanceKm;

  OfficeModel({
    required this.id,
    required this.name,
    required this.officeType,
    this.jurisdictionLevel = 'CENTRAL',
    this.stateUtId,
    required this.addressLine,
    this.latitude,
    this.longitude,
    required this.officialContact,
    required this.officialSourceUrl,
    required this.verificationStatus,
    this.distanceKm,
  });

  factory OfficeModel.fromJson(Map<String, dynamic> json) => OfficeModel(
        id: json['id'].toString(),
        name: json['name'] ?? '',
        officeType: json['office_type'] ?? '',
        jurisdictionLevel: json['jurisdiction_level'] ?? 'CENTRAL',
        stateUtId: json['state_ut_id']?.toString(),
        addressLine: json['address_line'] ?? '',
        latitude: json['latitude']?.toDouble(),
        longitude: json['longitude']?.toDouble(),
        officialContact: json['official_contact'] ?? 'Official confirmation required.',
        officialSourceUrl: json['official_source_url'] ?? '',
        verificationStatus: json['verification_status'] ?? 'VERIFIED',
        distanceKm: json['distance_km']?.toDouble(),
      );
}
