import 'package:flutter/material.dart';

class AppTheme {
  static const Color primaryBlue = Color(0xFF0B4F9C);
  static const Color accessibleBlue = Color(0xFF041E42);
  static const Color secondaryTeal = Color(0xFF0D7C66);
  static const Color backgroundLight = Color(0xFFF4F7FB);

  static ThemeData buildTheme({bool accessibleMode = false}) {
    final primary = accessibleMode ? accessibleBlue : primaryBlue;
    final base = ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(
        seedColor: primary,
        primary: primary,
        secondary: accessibleMode ? const Color(0xFF065F46) : secondaryTeal,
        surface: Colors.white,
      ),
      scaffoldBackgroundColor: accessibleMode ? Colors.white : backgroundLight,
      appBarTheme: AppBarTheme(
        backgroundColor: primary,
        foregroundColor: Colors.white,
        elevation: 0,
      ),
      cardTheme: CardThemeData(
        color: Colors.white,
        elevation: accessibleMode ? 0 : 1,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: accessibleMode ? const Color(0xFF0F172A) : const Color(0xFFE2E8F0), width: accessibleMode ? 1.8 : 1.0),
        ),
      ),
    );
    if (!accessibleMode) return base;
    return base.copyWith(
      textTheme: const TextTheme(
        headlineMedium: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: Colors.black),
        titleLarge: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: Colors.black),
        titleMedium: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Colors.black),
        bodyLarge: TextStyle(fontSize: 18, color: Colors.black),
        bodyMedium: TextStyle(fontSize: 16, color: Colors.black87),
        bodySmall: TextStyle(fontSize: 14, color: Colors.black87),
      ),
      filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(minimumSize: const Size(48, 48))),
      outlinedButtonTheme: OutlinedButtonThemeData(style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48))),
    );
  }

  static ThemeData get lightTheme => buildTheme(accessibleMode: false);
}
