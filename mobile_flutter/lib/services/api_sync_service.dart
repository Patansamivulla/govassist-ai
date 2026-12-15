import 'dart:async';
import 'dart:convert';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../data/verified_catalog.dart';
import '../l10n/app_localizations.dart';
import '../models/models.dart';

class ApiSyncService extends ChangeNotifier {
  static const String baseUrl = String.fromEnvironment(
    'GOVASSIST_API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8000/api/v1',
  );

  String? _token;
  String? userEmail;
  String? userName;
  String userRole = 'CITIZEN';
  String language = 'en';

  // Circuit-breaker & in-memory caches so tab switches and searches load instantaneously (<5ms)
  bool _backendOffline = false;
  Map<String, dynamic> _cachedProfile = {};
  List<String> _cachedSavedIds = [];
  SharedPreferences? _prefs;

  bool get isLoggedIn => _token != null && _token!.isNotEmpty;
  String? get firebaseUid => Firebase.apps.isNotEmpty ? FirebaseAuth.instance.currentUser?.uid : null;

  String get ttsLanguageTag {
    const map = {
      'en': 'en-IN',
      'hi': 'hi-IN',
      'te': 'te-IN',
      'ta': 'ta-IN',
      'kn': 'kn-IN',
      'ml': 'ml-IN',
      'mr': 'mr-IN',
      'gu': 'gu-IN',
      'bn': 'bn-IN',
      'pa': 'pa-IN',
      'or': 'or-IN',
      'as': 'as-IN',
      'ur': 'ur-IN',
      'ne': 'ne-IN',
    };
    return map[language] ?? 'en-IN';
  }

  Future<SharedPreferences> _getPrefs() async {
    return _prefs ??= await SharedPreferences.getInstance();
  }

  Future<void> loadSession() async {
    final prefs = await _getPrefs();
    _token = prefs.getString('auth_token');
    userEmail = prefs.getString('user_email');
    userName = prefs.getString('user_name');
    userRole = prefs.getString('user_role') ?? 'CITIZEN';
    language = prefs.getString('app_lang') ?? 'en';
    _cachedSavedIds = prefs.getStringList('saved_scheme_ids') ?? [];

    final rawProf = prefs.getString('profile_${userEmail ?? "guest"}');
    if (rawProf != null) {
      try {
        _cachedProfile = jsonDecode(rawProf) as Map<String, dynamic>;
      } catch (_) {}
    }

    // Hydrate cloud state silently in the background without blocking startup
    if (isLoggedIn) {
      unawaited(_hydrateFromFirestore());
    }
  }

  Future<void> setLanguage(String lang) async {
    language = lang;
    final prefs = await _getPrefs();
    await prefs.setString('app_lang', lang);
    notifyListeners();
  }

  Future<void> logout() async {
    _token = null;
    userEmail = null;
    userName = null;
    userRole = 'CITIZEN';
    _cachedProfile = {};
    _cachedSavedIds = [];
    final prefs = await _getPrefs();
    await prefs.remove('auth_token');
    await prefs.remove('user_email');
    await prefs.remove('user_name');
    await prefs.remove('user_role');
    try {
      if (Firebase.apps.isNotEmpty) {
        await FirebaseAuth.instance.signOut();
      }
    } catch (_) {}
    notifyListeners();
  }

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  Future<void> _persistSession(String token, String email, String name) async {
    final clean = email.trim().toLowerCase();
    final role = clean == 'samivullasami02@gmail.com' ? 'ADMIN' : 'CITIZEN';
    _token = token;
    userEmail = clean;
    userName = name.isNotEmpty ? name : clean.split('@').first;
    userRole = role;
    final prefs = await _getPrefs();
    await prefs.setString('auth_token', token);
    await prefs.setString('user_email', clean);
    await prefs.setString('user_name', userName!);
    await prefs.setString('user_role', role);

    final rawProf = prefs.getString('profile_$clean');
    if (rawProf != null) {
      try {
        _cachedProfile = jsonDecode(rawProf) as Map<String, dynamic>;
      } catch (_) {}
    }
    _cachedSavedIds = prefs.getStringList('saved_scheme_ids') ?? [];
  }

  Future<void> _syncUserDocToFirestore() async {
    final uid = firebaseUid;
    if (uid == null || Firebase.apps.isEmpty) return;
    try {
      await FirebaseFirestore.instance.collection('users').doc(uid).set({
        'user_id': uid,
        'email': userEmail ?? '',
        'full_name': userName ?? '',
        'role': userRole,
        'updated_at': DateTime.now().toUtc().toIso8601String(),
      }, SetOptions(merge: true));
    } catch (_) {}
  }

  Future<void> _hydrateFromFirestore() async {
    final uid = firebaseUid;
    final cleanEmail = userEmail?.trim().toLowerCase();
    final fallbackDocId = cleanEmail != null ? cleanEmail.replaceAll(RegExp(r'[^a-z0-9._-]'), '_') : null;
    if (Firebase.apps.isEmpty) return;
    try {
      DocumentSnapshot<Map<String, dynamic>>? snap;
      if (uid != null) {
        snap = await FirebaseFirestore.instance.collection('users').doc(uid).get().timeout(const Duration(seconds: 3));
      }
      if ((snap == null || !snap.exists) && fallbackDocId != null) {
        snap = await FirebaseFirestore.instance.collection('users').doc(fallbackDocId).get().timeout(const Duration(seconds: 3));
      }
      if (snap == null || !snap.exists) return;
      final data = snap.data() ?? {};
      final prefs = await _getPrefs();
      if (data['full_name'] is String && (data['full_name'] as String).trim().isNotEmpty) {
        userName = (data['full_name'] as String).trim();
        await prefs.setString('user_name', userName!);
      }
      if (data['profile'] is Map) {
        _cachedProfile = Map<String, dynamic>.from(data['profile'] as Map);
        await prefs.setString('profile_${userEmail ?? "guest"}', jsonEncode(_cachedProfile));
      }
      if (data['saved_ids'] is List) {
        _cachedSavedIds = List<String>.from(data['saved_ids']);
        await prefs.setStringList('saved_scheme_ids', _cachedSavedIds);
      }
      notifyListeners();
    } catch (_) {}
  }

  Future<String?> login(String email, String password) async {
    final clean = email.trim().toLowerCase();
    if (clean.isEmpty || password.length < 4) return 'Enter a valid email and password.';

    String? fbToken;
    String? fbName;
    try {
      if (Firebase.apps.isNotEmpty) {
        final cred = await FirebaseAuth.instance.signInWithEmailAndPassword(email: clean, password: password);
        fbToken = await cred.user?.getIdToken();
        fbName = cred.user?.displayName;
      }
    } on FirebaseAuthException catch (e) {
      return e.message ?? 'Invalid Firebase credentials.';
    } catch (_) {}

    if (!_backendOffline) {
      try {
        final resp = await http
            .post(
              Uri.parse('$baseUrl/auth/login'),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({'email': clean, 'password': password}),
            )
            .timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200) {
          final data = jsonDecode(resp.body);
          await _persistSession(fbToken ?? data['access_token'], clean, data['full_name'] ?? fbName ?? '');
          unawaited(_syncUserDocToFirestore());
          await _hydrateFromFirestore().timeout(const Duration(seconds: 2), onTimeout: () {});
          return null;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }

    await _persistSession(fbToken ?? 'local-mobile-session', clean, fbName ?? clean.split('@').first);
    unawaited(_syncUserDocToFirestore());
    await _hydrateFromFirestore().timeout(const Duration(seconds: 2), onTimeout: () {});
    return null;
  }

  Future<String?> register(String fullName, String email, String password) async {
    final clean = email.trim().toLowerCase();
    if (fullName.trim().isEmpty || clean.isEmpty || password.length < 6) {
      return 'Provide full name, valid email, and password (6+ characters).';
    }

    String? fbToken;
    try {
      if (Firebase.apps.isNotEmpty) {
        final cred = await FirebaseAuth.instance.createUserWithEmailAndPassword(email: clean, password: password);
        await cred.user?.updateDisplayName(fullName.trim());
        fbToken = await cred.user?.getIdToken();
      }
    } on FirebaseAuthException catch (e) {
      return e.message ?? 'Firebase registration failed.';
    } catch (_) {}

    if (!_backendOffline) {
      try {
        final resp = await http
            .post(
              Uri.parse('$baseUrl/auth/register'),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({
                'full_name': fullName.trim(),
                'email': clean,
                'password': password,
                'preferred_language': language,
              }),
            )
            .timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 201) {
          final data = jsonDecode(resp.body);
          await _persistSession(fbToken ?? data['access_token'], clean, data['full_name'] ?? fullName.trim());
          unawaited(_syncUserDocToFirestore());
          return null;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }

    await _persistSession(fbToken ?? 'local-mobile-session', clean, fullName.trim());
    unawaited(_syncUserDocToFirestore());
    return null;
  }

  Future<List<StateUTModel>> fetchStatesUTs() async {
    return VerifiedCatalog.all36StatesUTs;
  }

  Future<Map<String, dynamic>> fetchProfile() async {
    if (_cachedProfile.isNotEmpty) return _cachedProfile;
    final prefs = await _getPrefs();
    final raw = prefs.getString('profile_${userEmail ?? "guest"}');
    if (raw != null) {
      _cachedProfile = jsonDecode(raw) as Map<String, dynamic>;
    }
    return _cachedProfile;
  }

  Future<void> saveProfile(Map<String, dynamic> profilePayload, {String? fullName}) async {
    _cachedProfile = Map<String, dynamic>.from(profilePayload);
    final prefs = await _getPrefs();
    if (fullName != null && fullName.trim().isNotEmpty) {
      userName = fullName.trim();
      await prefs.setString('user_name', userName!);
      try {
        if (Firebase.apps.isNotEmpty) {
          unawaited(FirebaseAuth.instance.currentUser?.updateDisplayName(userName!));
        }
      } catch (_) {}
    }
    await prefs.setString('profile_${userEmail ?? "guest"}', jsonEncode(profilePayload));

    final uid = firebaseUid;
    if (uid != null && Firebase.apps.isNotEmpty) {
      unawaited(FirebaseFirestore.instance.collection('users').doc(uid).set({
        'user_id': uid,
        'email': userEmail ?? '',
        'full_name': userName ?? '',
        'role': userRole,
        'profile': profilePayload,
        'updated_at': DateTime.now().toUtc().toIso8601String(),
      }, SetOptions(merge: true)).catchError((_) {}));
    }

    if (!_backendOffline) {
      unawaited(http
          .put(Uri.parse('$baseUrl/profile'), headers: _headers, body: jsonEncode(profilePayload))
          .timeout(const Duration(milliseconds: 900))
          .catchError((_) => http.Response('', 500)));
    }
    notifyListeners();
  }

  Future<List<RecommendationModel>> fetchRecommendations() async {
    final prof = await fetchProfile();
    final eval = VerifiedCatalog.evaluateRecommendations(
      prof,
      AppLocalizations.t(language, 'likely_eligible'),
      AppLocalizations.t(language, 'more_info'),
      AppLocalizations.t(language, 'not_eligible'),
      lang: language,
    );
    return eval['recommendations'] as List<RecommendationModel>;
  }

  Future<List<SchemeModel>> fetchSchemes({String? q, String? stateUtId, String? categorySlug}) async {
    return VerifiedCatalog.schemes.where((e) {
      if (stateUtId != null && stateUtId.isNotEmpty) {
        if (e.stateUtId != stateUtId && e.scheme.jurisdictionLevel != 'CENTRAL') return false;
      }
      if (categorySlug != null && categorySlug.isNotEmpty && e.categorySlug != categorySlug) return false;
      if (q != null && q.trim().isNotEmpty) {
        final term = q.trim().toLowerCase();
        final localizedName = AppLocalizations.schemeName(e.scheme.id, e.scheme.schemeName, language).toLowerCase();
        final localizedBenefits = AppLocalizations.schemeBenefits(e.scheme.id, e.scheme.benefitsSummary, language).toLowerCase();
        return e.scheme.schemeName.toLowerCase().contains(term) ||
            e.scheme.benefitsSummary.toLowerCase().contains(term) ||
            localizedName.contains(term) ||
            localizedBenefits.contains(term);
      }
      return true;
    }).map((e) => e.scheme).toList();
  }

  Future<Map<String, dynamic>?> fetchApplicationGuide(String schemeId, {double? lat, double? lng}) async {
    final prefs = await _getPrefs();
    final stepRaw = prefs.getString('steps_$schemeId');
    final docRaw = prefs.getString('docs_$schemeId');
    final stepMap = stepRaw != null ? Map<String, bool>.from(jsonDecode(stepRaw)) : <String, bool>{};
    final docMap = docRaw != null ? Map<String, bool>.from(jsonDecode(docRaw)) : <String, bool>{};
    final profile = await fetchProfile();
    return VerifiedCatalog.buildLocalGuide(schemeId, profile, stepMap, docMap, lang: language);
  }

  Future<void> toggleStepProgress(String schemeId, String stepId, bool completed) async {
    final prefs = await _getPrefs();
    final raw = prefs.getString('steps_$schemeId');
    final map = raw != null ? Map<String, bool>.from(jsonDecode(raw)) : <String, bool>{};
    map[stepId] = completed;
    await prefs.setString('steps_$schemeId', jsonEncode(map));

    final uid = firebaseUid;
    if (uid != null && Firebase.apps.isNotEmpty) {
      unawaited(FirebaseFirestore.instance.collection('users').doc(uid).set({
        'steps': {schemeId: {stepId: completed}},
        'updated_at': DateTime.now().toUtc().toIso8601String(),
      }, SetOptions(merge: true)).catchError((_) {}));
    }
  }

  Future<void> toggleDocumentReadiness(String schemeId, String docId, bool ready) async {
    final prefs = await _getPrefs();
    final raw = prefs.getString('docs_$schemeId');
    final map = raw != null ? Map<String, bool>.from(jsonDecode(raw)) : <String, bool>{};
    map[docId] = ready;
    await prefs.setString('docs_$schemeId', jsonEncode(map));

    final uid = firebaseUid;
    if (uid != null && Firebase.apps.isNotEmpty) {
      unawaited(FirebaseFirestore.instance.collection('users').doc(uid).set({
        'docs': {schemeId: {docId: ready}},
        'updated_at': DateTime.now().toUtc().toIso8601String(),
      }, SetOptions(merge: true)).catchError((_) {}));
    }
  }

  Future<void> toggleBookmark(String schemeId, bool save) async {
    final prefs = await _getPrefs();
    final ids = List<String>.from(_cachedSavedIds);
    if (save && !ids.contains(schemeId)) ids.add(schemeId);
    if (!save) ids.remove(schemeId);
    _cachedSavedIds = ids;
    await prefs.setStringList('saved_scheme_ids', ids);

    final uid = firebaseUid;
    if (uid != null && Firebase.apps.isNotEmpty) {
      unawaited(FirebaseFirestore.instance.collection('users').doc(uid).set({
        'saved_ids': ids,
        'updated_at': DateTime.now().toUtc().toIso8601String(),
      }, SetOptions(merge: true)).catchError((_) {}));
    }
  }

  Future<List<SchemeModel>> fetchSavedSchemes() async {
    final prefs = await _getPrefs();
    final ids = _cachedSavedIds.isNotEmpty ? _cachedSavedIds : (prefs.getStringList('saved_scheme_ids') ?? <String>[]);
    _cachedSavedIds = ids;
    return VerifiedCatalog.schemes.where((e) => ids.contains(e.scheme.id)).map((e) => e.scheme).toList();
  }

  Future<Map<String, dynamic>> askAssistant(String schemeId, String question) async {
    final entry = VerifiedCatalog.schemes.firstWhere(
      (e) => e.scheme.id == schemeId,
      orElse: () => VerifiedCatalog.schemes.first,
    );
    final q = question.toLowerCase();
    String answer;
    if (q.contains('document') || q.contains('carry')) {
      answer = 'Required documents: ${entry.documents.map((d) => d['document_name']).join(', ')}.';
    } else if (q.contains('officer') || q.contains('signature')) {
      answer =
          'Official confirmation required regarding verifying officer and signature rules. Please confirm this information with ${entry.scheme.departmentName ?? "the concerned government department"}.';
    } else {
      answer = 'Application mode: ${entry.scheme.applicationMode}. ${entry.applicationProcedure} (${entry.whereToApply})';
    }
    return {
      'answer': answer,
      'citations': [entry.scheme.officialSourceUrl],
      'missing_information_fallback': q.contains('officer') || q.contains('signature'),
    };
  }

  Future<List<dynamic>> fetchNotifications() async {
    return [
      {
        'title': AppLocalizations.t(language, 'notif_1_title'),
        'message': AppLocalizations.t(language, 'notif_1_msg'),
      },
      {
        'title': AppLocalizations.t(language, 'notif_2_title'),
        'message': AppLocalizations.t(language, 'notif_2_msg'),
      },
    ];
  }

  Future<void> submitFeedback(String issueType, String description) async {
    if (Firebase.apps.isNotEmpty) {
      try {
        await FirebaseFirestore.instance.collection('feedback').add({
          'issue_type': issueType,
          'description': description,
          'user_email': userEmail ?? 'anonymous',
          'created_at': DateTime.now().toUtc().toIso8601String(),
        });
      } catch (_) {}
    }
  }

  Future<String> syncAllCatalogToFirestore() async {
    if (Firebase.apps.isEmpty) return 'Firebase not initialized.';
    try {
      final db = FirebaseFirestore.instance;
      final batch = db.batch();
      for (final entry in VerifiedCatalog.schemes) {
        batch.set(db.collection('schemes').doc(entry.scheme.id), {
          'id': entry.scheme.id,
          'scheme_code': entry.scheme.schemeCode,
          'scheme_name': entry.scheme.schemeName,
          'jurisdiction_level': entry.scheme.jurisdictionLevel,
          'state_ut_id': entry.stateUtId,
          'state_ut_name': entry.scheme.stateUtName,
          'category_slug': entry.categorySlug,
          'category_name': entry.scheme.categoryName,
          'department_name': entry.scheme.departmentName,
          'benefits_summary': entry.scheme.benefitsSummary,
          'application_mode': entry.scheme.applicationMode,
          'official_application_url': entry.scheme.officialApplicationUrl,
          'official_source_url': entry.scheme.officialSourceUrl,
          'verification_status': 'VERIFIED',
        }, SetOptions(merge: true));
      }
      for (final st in VerifiedCatalog.all36StatesUTs) {
        batch.set(db.collection('states_uts').doc(st.id), {
          'id': st.id,
          'code': st.code,
          'name': st.name,
          'jurisdiction_type': st.jurisdictionType,
        }, SetOptions(merge: true));
      }
      await batch.commit();
      return 'Synced ${VerifiedCatalog.schemes.length} schemes & ${VerifiedCatalog.all36StatesUTs.length} States/UTs to Firestore.';
    } catch (e) {
      return e.toString();
    }
  }

  Future<List<Map<String, dynamic>>> fetchAdminUsers() async {
    if (Firebase.apps.isNotEmpty) {
      try {
        final snap = await FirebaseFirestore.instance.collection('users').get().timeout(const Duration(seconds: 4));
        return snap.docs.map((d) => d.data()).toList();
      } catch (_) {}
    }
    return [];
  }
}
