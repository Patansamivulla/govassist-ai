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
  bool accessibleMode = false;
  List<Map<String, dynamic>> _offlineQueue = [];
  List<Map<String, dynamic>> _scannedDocs = [];
  List<Map<String, dynamic>> _familyMembers = [];
  List<Map<String, dynamic>> _grievances = [];
  List<Map<String, dynamic>> _journeys = [];
  Map<String, bool> _localConsents = {
    'PROFILE_MATCHING': true,
    'OCR_SCAN': true,
    'FAMILY_SHARING': true,
    'VOICE_ASSIST': true,
    'OFFLINE_CACHE': true,
    'NOTIFICATIONS': true,
  };

  bool get isLoggedIn => _token != null && _token!.isNotEmpty;
  bool get _canCallBackend => !_backendOffline && isLoggedIn && _token != 'local-mobile-session';
  int get pendingOfflineCount => _offlineQueue.length;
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
    accessibleMode = prefs.getBool('accessible_mode') ?? false;
    _cachedSavedIds = prefs.getStringList('saved_scheme_ids') ?? [];
    try {
      _offlineQueue = List<Map<String, dynamic>>.from(jsonDecode(prefs.getString('offline_queue') ?? '[]'));
      _scannedDocs = List<Map<String, dynamic>>.from(jsonDecode(prefs.getString('ocr_docs') ?? '[]'));
      _familyMembers = List<Map<String, dynamic>>.from(jsonDecode(prefs.getString('family_members') ?? '[]'));
      _grievances = List<Map<String, dynamic>>.from(jsonDecode(prefs.getString('grievances') ?? '[]'));
      _journeys = List<Map<String, dynamic>>.from(jsonDecode(prefs.getString('app_journeys') ?? '[]'));
      final rawConsents = prefs.getString('privacy_consents');
      if (rawConsents != null) {
        _localConsents = Map<String, bool>.from(jsonDecode(rawConsents));
      }
    } catch (_) {}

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

  Future<void> setAccessibleMode(bool enabled) async {
    accessibleMode = enabled;
    final prefs = await _getPrefs();
    await prefs.setBool('accessible_mode', enabled);
    notifyListeners();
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

  Future<void> _persistSession(String token, String email, String name, {String? serverRole}) async {
    final clean = email.trim().toLowerCase();
    final role = (serverRole != null && serverRole.isNotEmpty)
        ? serverRole.toUpperCase()
        : (clean == 'samivullasami02@gmail.com' ? 'ADMIN' : 'CITIZEN');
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
          await _persistSession(
            fbToken ?? data['access_token'],
            clean,
            data['full_name'] ?? fbName ?? '',
            serverRole: data['role']?.toString(),
          );
          unawaited(_syncUserDocToFirestore());
          await _hydrateFromFirestore().timeout(const Duration(seconds: 2), onTimeout: () {});
          return null;
        }
        if (resp.statusCode == 401 || resp.statusCode == 403) {
          return 'Invalid credentials or inactive account.';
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
        if (resp.statusCode == 201 || resp.statusCode == 200) {
          final data = jsonDecode(resp.body);
          await _persistSession(
            fbToken ?? data['access_token'],
            clean,
            data['full_name'] ?? fullName.trim(),
            serverRole: data['role']?.toString(),
          );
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
    final results = <Map<String, dynamic>>[];
    if (!_backendOffline) {
      try {
        final notifResp = await http.get(Uri.parse('$baseUrl/notifications'), headers: _headers).timeout(const Duration(seconds: 3));
        if (notifResp.statusCode == 200) {
          final rows = jsonDecode(notifResp.body) as List<dynamic>;
          for (final r in rows) {
            results.add({
              'id': r['id']?.toString() ?? '',
              'title': r['title']?.toString() ?? '',
              'message': r['message']?.toString() ?? '',
              'category': r['category']?.toString() ?? 'UPDATE',
            });
          }
        }
        final remResp = await http.get(Uri.parse('$baseUrl/notifications/reminders'), headers: _headers).timeout(const Duration(seconds: 3));
        if (remResp.statusCode == 200) {
          final remData = jsonDecode(remResp.body) as Map<String, dynamic>;
          for (final r in (remData['reminders'] as List<dynamic>? ?? [])) {
            results.add({
              'id': 'rem-${r['scheme_id']}',
              'title': 'Deadline Reminder: ${r['scheme_name']}',
              'message': 'Deadline: ${r['application_deadline']} · Verified official notice',
              'category': 'DEADLINE',
            });
          }
        }
        if (results.isNotEmpty) return results;
      } catch (_) {}
    }

    return [
      {
        'id': 'notif-local-1',
        'title': AppLocalizations.t(language, 'notif_1_title'),
        'message': AppLocalizations.t(language, 'notif_1_msg'),
      },
      {
        'id': 'notif-local-2',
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

  // ---------------- GovAssist AI 2.0 Modules ----------------

  static ({String sanitized, int redactedCount}) sanitizeOcrText(String raw) {
    int count = 0;
    var sanitized = raw.replaceAllMapped(RegExp(r'\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b'), (_) {
      count += 1;
      return '[REDACTED-12DIGIT-ID]';
    });
    sanitized = sanitized.replaceAllMapped(RegExp(r'\b(?:account|a/c|acct|ifsc)[:\s#-]*[A-Z0-9]{6,18}\b', caseSensitive: false), (_) {
      count += 1;
      return '[REDACTED-BANK-DETAIL]';
    });
    return (sanitized: sanitized, redactedCount: count);
  }

  Future<Map<String, dynamic>> askWelfareRag(String question) async {
    if (_canCallBackend) {
      try {
        final resp = await http
            .post(
              Uri.parse('$baseUrl/ai/rag-chat'),
              headers: _headers,
              body: jsonEncode({'question': question, 'lang': language, 'voice_mode': true}),
            )
            .timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200) {
          return jsonDecode(resp.body) as Map<String, dynamic>;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }

    final stateId = _cachedProfile['state_ut_id']?.toString();
    final terms = question.toLowerCase().split(RegExp(r'[^a-z0-9]+')).where((t) => t.length > 2).toList();
    final scoped = VerifiedCatalog.schemes
        .where((e) => e.scheme.jurisdictionLevel == 'CENTRAL' || stateId == null || e.stateUtId == stateId)
        .toList();
    final matches = <CatalogSchemeEntry>[];
    for (final e in scoped) {
      final hay = '${e.scheme.schemeName} ${e.scheme.benefitsSummary} ${e.applicationProcedure} ${e.scheme.departmentName ?? ""}'.toLowerCase();
      if (terms.any((t) => hay.contains(t))) {
        matches.add(e);
      }
    }
    if (matches.isEmpty) {
      return {
        'grounded_in_verified_data': false,
        'answer': 'Official confirmation required. No verified record in your State/UT matched that query. Confirm with myscheme.gov.in or your District Welfare Office.',
        'citations': [],
      };
    }
    final top = matches.first;
    return {
      'grounded_in_verified_data': true,
      'answer': '${top.scheme.schemeName}: ${top.scheme.benefitsSummary}\nApply: ${top.whereToApply}\nDepartment: ${top.scheme.departmentName ?? "Official confirmation required."}',
      'citations': matches.take(3).map((m) => {
            'scheme_name': m.scheme.schemeName,
            'official_source_url': m.scheme.officialSourceUrl,
            'last_verified_date': m.scheme.verificationStatus == 'VERIFIED' ? '2026-03-01' : 'Official confirmation required.',
          }).toList(),
    };
  }

  Future<Map<String, dynamic>> computeBenefitsEstimate() async {
    if (_canCallBackend) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/benefits/estimate'), headers: _headers).timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200) {
          return jsonDecode(resp.body) as Map<String, dynamic>;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }

    final recs = await fetchRecommendations();
    int annual = 0;
    int onetime = 0;
    final items = <Map<String, dynamic>>[];
    for (final r in recs) {
      if (r.eligibilityStatus == 'NOT_ELIGIBLE') continue;
      final matches = RegExp(r'(?:rs\.?|inr|₹)\s*([\d,]{3,9})', caseSensitive: false).allMatches(r.scheme.benefitsSummary);
      int estAnnual = 0;
      int estOne = 0;
      if (matches.isNotEmpty) {
        final nums = matches.map((m) => int.tryParse((m.group(1) ?? '').replaceAll(',', '')) ?? 0).toList();
        final maxVal = nums.reduce((a, b) => a > b ? a : b);
        final lower = r.scheme.benefitsSummary.toLowerCase();
        if (lower.contains('per month') || lower.contains('/month')) {
          estAnnual = maxVal * 12;
        } else if (lower.contains('year') || lower.contains('annual') || lower.contains('annum')) {
          estAnnual = maxVal;
        } else {
          estOne = maxVal;
        }
      }
      if (r.eligibilityStatus == 'LIKELY_ELIGIBLE') {
        annual += estAnnual;
        onetime += estOne;
      }
      items.add({
        'scheme_name': r.scheme.schemeName,
        'benefits_summary': r.scheme.benefitsSummary,
        'estimated_annual_inr': estAnnual,
        'estimated_onetime_inr': estOne,
      });
    }
    return {
      'estimated_annual_direct_inr': annual,
      'estimated_onetime_or_milestone_inr': onetime,
      'likely_eligible_count': recs.where((r) => r.eligibilityStatus == 'LIKELY_ELIGIBLE').length,
      'items': items.take(20).toList(),
    };
  }

  Future<List<Map<String, dynamic>>> fetchApplications() async {
    if (_canCallBackend) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/applications'), headers: _headers).timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200) {
          final data = jsonDecode(resp.body) as Map<String, dynamic>;
          final list = List<Map<String, dynamic>>.from(data['items'] ?? []);
          _journeys = list;
          final prefs = await _getPrefs();
          await prefs.setString('app_journeys', jsonEncode(_journeys));
          return list;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }
    return List<Map<String, dynamic>>.from(_journeys);
  }

  Future<Map<String, dynamic>> updateApplicationStatus(String schemeId, String status, {String? notes}) async {
    if (_canCallBackend) {
      try {
        final resp = await http
            .put(
              Uri.parse('$baseUrl/applications/$schemeId'),
              headers: _headers,
              body: jsonEncode({'status': status, 'notes': notes}),
            )
            .timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200) {
          final item = jsonDecode(resp.body) as Map<String, dynamic>;
          _journeys.removeWhere((j) => j['scheme_id']?.toString() == item['scheme_id']?.toString());
          _journeys.insert(0, item);
          final prefs = await _getPrefs();
          await prefs.setString('app_journeys', jsonEncode(_journeys));
          notifyListeners();
          return item;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }

    final schemeEntry = VerifiedCatalog.schemes.where((e) => e.scheme.id == schemeId).firstOrNull;
    final offlineItem = {
      'id': 'offline-$schemeId',
      'scheme_id': schemeId,
      'scheme_name': schemeEntry?.scheme.schemeName ?? schemeId,
      'status': status,
      'status_source': 'OFFLINE_QUEUED',
      'notes': notes,
      'updated_at': DateTime.now().toIso8601String(),
    };
    _journeys.removeWhere((j) => j['scheme_id']?.toString() == schemeId);
    _journeys.insert(0, offlineItem);
    _offlineQueue.add({'kind': 'JOURNEY_UPDATE', 'scheme_id': schemeId, 'status': status, 'notes': notes, 'client_updated_at': DateTime.now().toIso8601String()});
    final prefs = await _getPrefs();
    await prefs.setString('app_journeys', jsonEncode(_journeys));
    await prefs.setString('offline_queue', jsonEncode(_offlineQueue));
    notifyListeners();
    return offlineItem;
  }

  Future<Map<String, dynamic>> scanDocumentOcr(String docType, String fileName, String rawText, bool consentGranted) async {
    if (!consentGranted) throw Exception('Explicit citizen consent is required before scanning OCR text.');
    final res = sanitizeOcrText(rawText);
    if (!_backendOffline) {
      try {
        final resp = await http
            .post(
              Uri.parse('$baseUrl/documents/ocr-scan'),
              headers: _headers,
              body: jsonEncode({
                'doc_type': docType,
                'file_name': fileName,
                'raw_ocr_text': res.sanitized,
                'consent_granted': true,
              }),
            )
            .timeout(const Duration(seconds: 4));
        if (resp.statusCode == 200 || resp.statusCode == 201) {
          final parsed = jsonDecode(resp.body) as Map<String, dynamic>;
          _scannedDocs.insert(0, parsed);
          final prefs = await _getPrefs();
          await prefs.setString('ocr_docs', jsonEncode(_scannedDocs));
          notifyListeners();
          return parsed;
        }
      } catch (_) {}
    }

    final suggestions = <String, dynamic>{};
    final inc = RegExp(r'(?:income|rs\.?|inr)\s*[:=-]?\s*(\d[\d,]{3,8})', caseSensitive: false).firstMatch(res.sanitized);
    if (inc != null) {
      final parsedInc = int.tryParse((inc.group(1) ?? '').replaceAll(',', ''));
      if (parsedInc != null) suggestions['annual_income'] = parsedInc;
    }
    final lower = res.sanitized.toLowerCase();
    for (final cat in ['SC', 'ST', 'OBC', 'EWS']) {
      if (RegExp('\\b$cat\\b', caseSensitive: false).hasMatch(res.sanitized)) {
        suggestions['social_category'] = cat;
        break;
      }
    }
    if (lower.contains('bpl') || lower.contains('antyodaya')) suggestions['is_bpl'] = true;
    if (lower.contains('bonafide') || lower.contains('student')) suggestions['is_student'] = true;
    if (lower.contains('udid') || lower.contains('disability')) suggestions['has_disability'] = true;
    if (lower.contains('pattadar') || lower.contains('land')) suggestions['is_farmer'] = true;

    final doc = {
      'id': 'ocr-${DateTime.now().millisecondsSinceEpoch}',
      'doc_type': docType,
      'file_name': fileName,
      'redacted_preview': res.sanitized.length > 350 ? res.sanitized.substring(0, 350) : res.sanitized,
      'pii_redacted_count': res.redactedCount,
      'suggested_profile_updates': suggestions,
      'created_at': DateTime.now().toIso8601String(),
    };
    _scannedDocs.insert(0, doc);
    final prefs = await _getPrefs();
    await prefs.setString('ocr_docs', jsonEncode(_scannedDocs));
    notifyListeners();
    return doc;
  }

  Future<List<Map<String, dynamic>>> fetchScannedDocuments() async {
    if (!_backendOffline) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/documents'), headers: _headers).timeout(const Duration(seconds: 3));
        if (resp.statusCode == 200) {
          _scannedDocs = List<Map<String, dynamic>>.from(jsonDecode(resp.body) as List<dynamic>);
          return _scannedDocs;
        }
      } catch (_) {}
    }
    return List.from(_scannedDocs);
  }

  Future<void> deleteScannedDocument(String id) async {
    if (!_backendOffline) {
      try {
        await http.delete(Uri.parse('$baseUrl/documents/$id'), headers: _headers).timeout(const Duration(seconds: 3));
      } catch (_) {}
    }
    _scannedDocs.removeWhere((d) => d['id']?.toString() == id);
    final prefs = await _getPrefs();
    await prefs.setString('ocr_docs', jsonEncode(_scannedDocs));
  }

  Future<List<Map<String, dynamic>>> fetchFamilyMembers() async {
    if (_canCallBackend) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/family'), headers: _headers).timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200) {
          _familyMembers = List<Map<String, dynamic>>.from(jsonDecode(resp.body) as List<dynamic>);
          return _familyMembers;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }
    return List.from(_familyMembers);
  }

  Future<void> addFamilyMember(Map<String, dynamic> member) async {
    if (_canCallBackend) {
      try {
        final resp = await http
            .post(Uri.parse('$baseUrl/family'), headers: _headers, body: jsonEncode(member))
            .timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200 || resp.statusCode == 201) {
          _familyMembers.add(jsonDecode(resp.body) as Map<String, dynamic>);
          notifyListeners();
          return;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }
    _familyMembers.add({'id': 'fam-${DateTime.now().millisecondsSinceEpoch}', ...member});
    final prefs = await _getPrefs();
    await prefs.setString('family_members', jsonEncode(_familyMembers));
    notifyListeners();
  }

  Future<void> deleteFamilyMember(String id) async {
    if (_canCallBackend) {
      try {
        await http.delete(Uri.parse('$baseUrl/family/$id'), headers: _headers).timeout(const Duration(milliseconds: 900));
      } catch (_) {
        _backendOffline = true;
      }
    }
    _familyMembers.removeWhere((m) => m['id']?.toString() == id);
    final prefs = await _getPrefs();
    await prefs.setString('family_members', jsonEncode(_familyMembers));
  }

  Future<List<Map<String, dynamic>>> fetchFamilyMemberRecommendations(String memberId) async {
    if (_canCallBackend) {
      try {
        final resp = await http
            .get(Uri.parse('$baseUrl/family/$memberId/recommendations'), headers: _headers)
            .timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200) {
          final data = jsonDecode(resp.body) as Map<String, dynamic>;
          return List<Map<String, dynamic>>.from(data['recommendations'] ?? []);
        }
      } catch (_) {
        _backendOffline = true;
      }
    }
    final m = _familyMembers.where((x) => x['id']?.toString() == memberId).firstOrNull;
    if (m == null) return [];
    final baseProf = await fetchProfile();
    final merged = Map<String, dynamic>.from(baseProf)
      ..['age'] = m['age'] ?? baseProf['age']
      ..['gender'] = m['gender'] ?? baseProf['gender']
      ..['occupation'] = m['occupation'] ?? baseProf['occupation']
      ..['is_student'] = m['is_student'] ?? baseProf['is_student']
      ..['has_disability'] = m['has_disability'] ?? baseProf['has_disability'];
    final eval = VerifiedCatalog.evaluateRecommendations(
      merged,
      AppLocalizations.t(language, 'likely_eligible'),
      AppLocalizations.t(language, 'more_info'),
      AppLocalizations.t(language, 'not_eligible'),
      lang: language,
    );
    final recs = eval['recommendations'] as List<RecommendationModel>;
    return recs
        .where((r) => r.eligibilityStatus != 'NOT_ELIGIBLE')
        .map((r) => {
              'scheme_id': r.scheme.id,
              'scheme_name': r.scheme.schemeName,
              'eligibility_status': r.eligibilityStatus,
              'match_score': r.matchScore,
            })
        .take(8)
        .toList();
  }

  Future<List<Map<String, dynamic>>> fetchOpportunities() async {
    if (!_backendOffline) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/opportunities'), headers: _headers).timeout(const Duration(seconds: 3));
        if (resp.statusCode == 200) {
          final data = jsonDecode(resp.body) as Map<String, dynamic>;
          return List<Map<String, dynamic>>.from(data['items'] ?? []);
        }
      } catch (_) {}
    }
    return [
      {
        'title': 'National Scholarship Portal (NSP)',
        'provider_name': 'Ministry of Education / MeitY',
        'stipend_or_grant': 'Central & State Pre/Post-Matric Scholarships',
        'official_portal_url': 'https://scholarships.gov.in/',
      },
      {
        'title': 'National Apprenticeship Training Scheme (NATS 2.0)',
        'provider_name': 'Ministry of Education',
        'stipend_or_grant': 'Rs 8,000 - Rs 9,000/month stipend',
        'official_portal_url': 'https://nats.education.gov.in/',
      },
      {
        'title': 'Skill India Digital Hub & PMKVY 4.0',
        'provider_name': 'MSDE',
        'stipend_or_grant': 'Free NSQF Skill Certification',
        'official_portal_url': 'https://www.skillindiadigital.gov.in/',
      },
      {
        'title': 'National Career Service (NCS)',
        'provider_name': 'Ministry of Labour & Employment',
        'stipend_or_grant': 'Verified job matching & career counselling',
        'official_portal_url': 'https://www.ncs.gov.in/',
      },
    ];
  }

  Future<List<Map<String, dynamic>>> fetchGrievances() async {
    if (!_backendOffline) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/grievances'), headers: _headers).timeout(const Duration(seconds: 3));
        if (resp.statusCode == 200) {
          _grievances = List<Map<String, dynamic>>.from(jsonDecode(resp.body) as List<dynamic>);
          return _grievances;
        }
      } catch (_) {}
    }
    return List.from(_grievances);
  }

  Future<void> submitGrievance(String category, String subject, String description) async {
    if (!_backendOffline) {
      try {
        final resp = await http
            .post(
              Uri.parse('$baseUrl/grievances'),
              headers: _headers,
              body: jsonEncode({'category': category, 'subject': subject, 'description': description}),
            )
            .timeout(const Duration(seconds: 4));
        if (resp.statusCode == 200 || resp.statusCode == 201) {
          _grievances.insert(0, jsonDecode(resp.body) as Map<String, dynamic>);
          notifyListeners();
          return;
        }
      } catch (_) {}
    }

    final ticket = {
      'id': 'grv-${DateTime.now().millisecondsSinceEpoch}',
      'category': category,
      'subject': subject,
      'description': description,
      'status': 'SUBMITTED',
      'created_at': DateTime.now().toIso8601String(),
    };
    _grievances.insert(0, ticket);
    _offlineQueue.add({'kind': 'GRIEVANCE_SUBMIT', 'payload': ticket, 'client_updated_at': DateTime.now().toIso8601String()});
    final prefs = await _getPrefs();
    await prefs.setString('grievances', jsonEncode(_grievances));
    await prefs.setString('offline_queue', jsonEncode(_offlineQueue));
    notifyListeners();
  }

  Future<Map<String, dynamic>> fetchPrivacyOverview() async {
    if (_canCallBackend) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/privacy/overview'), headers: _headers).timeout(const Duration(milliseconds: 900));
        if (resp.statusCode == 200) {
          return jsonDecode(resp.body) as Map<String, dynamic>;
        }
      } catch (_) {
        _backendOffline = true;
      }
    }
    return {
      'consents': _localConsents.entries.map((e) => {'consent_type': e.key, 'granted': e.value}).toList(),
      'sessions': [],
      'audit_logs': [],
    };
  }

  Future<void> updatePrivacyConsent(String consentType, bool granted) async {
    _localConsents[consentType] = granted;
    final prefs = await _getPrefs();
    await prefs.setString('privacy_consents', jsonEncode(_localConsents));
    if (_canCallBackend) {
      try {
        await http
            .put(
              Uri.parse('$baseUrl/privacy/consents'),
              headers: _headers,
              body: jsonEncode({'consent_type': consentType, 'granted': granted}),
            )
            .timeout(const Duration(milliseconds: 900));
      } catch (_) {
        _backendOffline = true;
      }
    }
    notifyListeners();
  }

  Future<Map<String, int>> flushOfflineQueue() async {
    final count = _offlineQueue.length;
    final journeyUpdates = _offlineQueue
        .where((q) => q['kind'] == 'JOURNEY_UPDATE')
        .map((q) => {
              'scheme_id': q['scheme_id'],
              'status': q['status'],
              'notes': q['notes'],
              'client_updated_at': q['client_updated_at'],
            })
        .toList();
    try {
      final resp = await http
          .post(
            Uri.parse('$baseUrl/sync/reconcile'),
            headers: _headers,
            body: jsonEncode({'saved_scheme_ids': _cachedSavedIds, 'journey_updates': journeyUpdates}),
          )
          .timeout(const Duration(seconds: 4));
      if (resp.statusCode == 200) {
        _backendOffline = false;
        final data = jsonDecode(resp.body) as Map<String, dynamic>;
        final conflicts = (data['conflicts'] as List<dynamic>? ?? []).length;
        _offlineQueue.clear();
        final prefs = await _getPrefs();
        await prefs.setString('offline_queue', '[]');
        notifyListeners();
        return {'flushed': count, 'conflicts': conflicts};
      }
    } catch (_) {}
    return {'flushed': 0, 'conflicts': 0};
  }

  Future<Map<String, dynamic>> exportPrivacyData() async {
    if (!_backendOffline) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/privacy/export'), headers: _headers).timeout(const Duration(seconds: 4));
        if (resp.statusCode == 200) {
          return jsonDecode(resp.body) as Map<String, dynamic>;
        }
      } catch (_) {}
    }
    return {
      'exported_at': DateTime.now().toIso8601String(),
      'email': userEmail,
      'role': userRole,
      'profile': _cachedProfile,
      'family_members': _familyMembers,
      'scanned_documents': _scannedDocs,
      'journeys': _journeys,
      'grievances': _grievances,
    };
  }

  Future<void> deleteMyAccount() async {
    if (!_backendOffline) {
      try {
        await http.delete(Uri.parse('$baseUrl/privacy/delete-account'), headers: _headers).timeout(const Duration(seconds: 4));
      } catch (_) {}
    }
    try {
      if (Firebase.apps.isNotEmpty) {
        await FirebaseAuth.instance.currentUser?.delete();
      }
    } catch (_) {}
    _scannedDocs.clear();
    _familyMembers.clear();
    _grievances.clear();
    _journeys.clear();
    _offlineQueue.clear();
    final prefs = await _getPrefs();
    await prefs.clear();
    await logout();
  }

  Future<Map<String, dynamic>?> fetchAdminDetailedAnalytics() async {
    if (!_backendOffline) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/admin/analytics/detailed'), headers: _headers).timeout(const Duration(seconds: 4));
        if (resp.statusCode == 200) {
          return jsonDecode(resp.body) as Map<String, dynamic>;
        }
      } catch (_) {}
    }
    return null;
  }

  Future<List<Map<String, dynamic>>> fetchAdminGrievances() async {
    if (!_backendOffline) {
      try {
        final resp = await http.get(Uri.parse('$baseUrl/grievances/admin/all'), headers: _headers).timeout(const Duration(seconds: 4));
        if (resp.statusCode == 200) {
          return List<Map<String, dynamic>>.from(jsonDecode(resp.body) as List<dynamic>);
        }
      } catch (_) {}
    }
    return [];
  }

  Future<void> resolveAdminGrievance(String ticketId) async {
    if (!_backendOffline) {
      try {
        await http
            .patch(
              Uri.parse('$baseUrl/grievances/admin/$ticketId'),
              headers: _headers,
              body: jsonEncode({'status': 'RESOLVED', 'admin_notes': 'Verified via Admin Mobile Console.'}),
            )
            .timeout(const Duration(seconds: 4));
      } catch (_) {}
    }
  }
}
