import 'package:flutter_test/flutter_test.dart';
import 'package:govassist_ai_mobile/data/verified_catalog.dart';
import 'package:govassist_ai_mobile/l10n/app_localizations.dart';
import 'package:govassist_ai_mobile/services/api_sync_service.dart';
import 'package:govassist_ai_mobile/theme/app_theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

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

  group('GovAssist AI 2.0 OCR Redaction, RAG Groundedness, Benefits & Privacy', () {
    test('OCR sanitizer scrubs 12-digit Aadhaar and bank details', () {
      final res = ApiSyncService.sanitizeOcrText('Income Rs 95000 Aadhaar 1234 5678 9012 Account: 998877665544');
      expect(res.redactedCount, greaterThanOrEqualTo(2));
      expect(res.sanitized.contains('1234 5678 9012'), false);
      expect(res.sanitized.contains('998877665544'), false);
    });

    test('RAG assistant, benefits estimator, family & privacy lifecycle work offline-first', () async {
      SharedPreferences.setMockInitialValues({});
      final api = ApiSyncService();
      await api.loadSession();

      final grounded = await api.askWelfareRag('Where do farmers apply for PM-KISAN?');
      expect(grounded['grounded_in_verified_data'], true);

      final unknown = await api.askWelfareRag('xyzzyunmatchedquery987');
      expect(unknown['grounded_in_verified_data'], false);
      expect(unknown['answer'].toString().contains('Official confirmation required'), true);

      final est = await api.computeBenefitsEstimate();
      expect(est.containsKey('estimated_annual_direct_inr'), true);

      await api.addFamilyMember({'member_label': 'Father', 'relationship': 'Parent', 'age': 62, 'consent_confirmed': true});
      final famList = await api.fetchFamilyMembers();
      expect(famList.length, 1);
      final famRecs = await api.fetchFamilyMemberRecommendations('${famList.first['id']}');
      expect(famRecs.isNotEmpty, true);

      final appItem = await api.updateApplicationStatus('sch-pm-kisan', 'DOCUMENTS_READY');
      expect(appItem['status'], 'DOCUMENTS_READY');
      expect(api.pendingOfflineCount, greaterThanOrEqualTo(1));

      await api.updatePrivacyConsent('OCR_SCAN', false);
      final priv = await api.fetchPrivacyOverview();
      expect((priv['consents'] as List).isNotEmpty, true);

      await api.setAccessibleMode(true);
      expect(api.accessibleMode, true);
      expect(AppTheme.buildTheme(accessibleMode: true).scaffoldBackgroundColor, isNotNull);

      final exportData = await api.exportPrivacyData();
      expect((exportData['family_members'] as List).length, 1);
    });
  });
}
