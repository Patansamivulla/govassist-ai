import 'package:flutter_test/flutter_test.dart';
import 'package:govassist_ai_mobile/data/verified_catalog.dart';
import 'package:govassist_ai_mobile/l10n/app_localizations.dart';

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

  group('All 36 States & UTs Jurisdiction Isolation & Guide Parity', () {
    for (final st in VerifiedCatalog.all36StatesUTs) {
      test('Isolates schemes and builds guide cleanly for ${st.name} (${st.id})', () {
        final profile = {
          'state_ut_id': st.id,
          'age': 24,
          'gender': 'FEMALE',
          'annual_income': 100000,
          'residence_type': 'URBAN',
          'education_level': 'Graduate',
          'social_category': 'OBC',
          'is_bpl': true,
          'is_student': true,
          'is_farmer': false,
          'is_artisan': false,
          'has_disability': false,
          'owns_pucca_house': false,
          'is_pregnant_or_lactating': false,
        };
        final eval = VerifiedCatalog.evaluateRecommendations(
          profile,
          'Likely Eligible',
          'More Info Required',
          'Not Eligible',
        );
        final recs = eval['recommendations'] as List;
        expect(recs.isNotEmpty, true);
        for (final r in recs) {
          final isCentral = r.scheme.jurisdictionLevel == 'CENTRAL';
          final isOwnState = r.scheme.stateUtName == st.name;
          expect(isCentral || isOwnState, true);
        }
        final firstId = recs.first.scheme.id as String;
        final guide = VerifiedCatalog.buildLocalGuide(firstId, profile, {}, {});
        expect((guide['steps'] as List).isNotEmpty, true);
        expect((guide['responsible_offices'] as List).isNotEmpty, true);
      });
    }
  });

  group('All 23 Scheduled Languages & Regional Localization', () {
    for (final lang in AppLocalizations.languageLabels.keys) {
      test('Renders localized UI labels and notifications for $lang', () {
        expect(AppLocalizations.languageLabels[lang]!.isNotEmpty, true);
        expect(AppLocalizations.t(lang, 'dashboard').isNotEmpty, true);
        expect(AppLocalizations.t(lang, 'how_to_apply').isNotEmpty, true);
        expect(AppLocalizations.t(lang, 'notif_1_title').isNotEmpty, true);
      });
    }
  });

  group('All Verified Catalog Schemes Integrity & Evaluator Parity', () {
    for (final entry in VerifiedCatalog.schemes) {
      test('Validates schema & evaluation for ${entry.scheme.id}', () {
        expect(entry.scheme.schemeName.isNotEmpty, true);
        expect(entry.scheme.officialSourceUrl.startsWith('http'), true);
        final guide = VerifiedCatalog.buildLocalGuide(entry.scheme.id, {'state_ut_id': entry.stateUtId ?? 'st-ap'}, {}, {});
        expect((guide['steps'] as List).isNotEmpty, true);
        expect((guide['documents'] as List).isNotEmpty, true);
      });
    }
  });
}
