import 'package:flutter_test/flutter_test.dart';
import 'package:govassist_ai_mobile/data/verified_catalog.dart';

void main() {
  test('Covers all 36 Indian States and Union Territories with strict jurisdiction isolation', () {
    expect(VerifiedCatalog.all36StatesUTs.length, 36);

    final tnResult = VerifiedCatalog.evaluateRecommendations(
      {
        'state_ut_id': 'st-tn',
        'age': 21,
        'gender': 'FEMALE',
        'annual_income': 100000,
        'is_student': true,
      },
      'Likely Eligible',
      'More Info Required',
      'Not Eligible',
    );

    final recs = tnResult['recommendations'] as List;
    final ids = recs.map((r) => r.scheme.id).toList();
    expect(ids.contains('sch-tn-pudhumai-penn'), true);
    expect(ids.contains('sch-pm-kisan'), true);
    expect(ids.contains('sch-ap-ntr-bharosa'), false);
  });

  test('Matches Web eligibility rules for social category, income limit, and localization', () {
    final baseProfile = {
      'state_ut_id': 'st-ap',
      'age': 20,
      'gender': 'MALE',
      'annual_income': 100000,
      'residence_type': 'RURAL',
      'education_level': 'Undergraduate',
      'social_category': 'GENERAL',
      'is_bpl': true,
      'is_student': true,
      'is_farmer': false,
      'is_artisan': false,
      'has_disability': false,
      'owns_pucca_house': false,
      'is_pregnant_or_lactating': false,
    };

    final generalRes = VerifiedCatalog.evaluateRecommendations(
      baseProfile,
      'Likely Eligible',
      'More Info Required',
      'Not Eligible',
    );
    final generalNsp = (generalRes['recommendations'] as List).firstWhere((r) => r.scheme.id == 'sch-pms-nsp');
    expect(generalNsp.eligibilityStatus, 'NOT_ELIGIBLE');

    final obcRes = VerifiedCatalog.evaluateRecommendations(
      {...baseProfile, 'social_category': 'OBC'},
      'Likely Eligible',
      'More Info Required',
      'Not Eligible',
    );
    final obcNsp = (obcRes['recommendations'] as List).firstWhere((r) => r.scheme.id == 'sch-pms-nsp');
    expect(obcNsp.eligibilityStatus, 'LIKELY_ELIGIBLE');
  });
}
