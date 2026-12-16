import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'services/api_sync_service.dart';
import 'theme/app_theme.dart';
import 'screens/splash_onboarding_auth.dart';

const FirebaseOptions _govAssistFirebaseOptions = FirebaseOptions(
  apiKey: 'AIzaSyC9rYui_J1bO0o2ucHl0eNV6J9OtBGENWk',
  appId: '1:198927807119:web:1fcd817b8441e4d055b6fa',
  messagingSenderId: '198927807119',
  projectId: 'govassist-ai-16a10',
  storageBucket: 'govassist-ai-16a10.firebasestorage.app',
);

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    if (Firebase.apps.isEmpty) {
      try {
        await Firebase.initializeApp();
      } catch (_) {
        await Firebase.initializeApp(options: _govAssistFirebaseOptions);
      }
    }
  } catch (_) {
    // Graceful fallback if Firebase is unreachable offline
  }
  final api = ApiSyncService();
  await api.loadSession();
  runApp(GovAssistApp(api: api));
}

class GovAssistApp extends StatelessWidget {
  final ApiSyncService api;
  const GovAssistApp({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: api,
      builder: (context, _) {
        final baseTheme = AppTheme.lightTheme;
        final activeTheme = api.accessibleMode
            ? baseTheme.copyWith(
                colorScheme: baseTheme.colorScheme.copyWith(primary: const Color(0xFF041E42)),
                textTheme: baseTheme.textTheme.apply(fontSizeFactor: 1.15),
              )
            : baseTheme;
        return MaterialApp(
          title: 'GovAssist AI',
          debugShowCheckedModeBanner: false,
          theme: activeTheme,
          home: SplashScreen(api: api),
        );
      },
    );
  }
}
