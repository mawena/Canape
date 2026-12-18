import 'package:flutter/material.dart';

/// Charte « Graphite » : gris neutres, encre en accent, aucune couleur décorative.
class Graphite {
  static ThemeData clair() => _theme(
        Brightness.light,
        bg: const Color(0xFFF7F7F8),
        surface: Colors.white,
        surface2: const Color(0xFFEFEFF1),
        fg: const Color(0xFF18181B),
        muted: const Color(0xFF52525B),
        line: const Color(0xFFE4E4E7),
        accentFg: Colors.white,
        error: const Color(0xFFC0392B),
      );

  static ThemeData sombre() => _theme(
        Brightness.dark,
        bg: const Color(0xFF0E0E10),
        surface: const Color(0xFF161618),
        surface2: const Color(0xFF1C1C1F),
        fg: const Color(0xFFECECEE),
        muted: const Color(0xFFA1A1AA),
        line: const Color(0x14FFFFFF),
        accentFg: const Color(0xFF111113),
        error: const Color(0xFFE5685C),
      );

  static ThemeData _theme(
    Brightness b, {
    required Color bg,
    required Color surface,
    required Color surface2,
    required Color fg,
    required Color muted,
    required Color line,
    required Color accentFg,
    required Color error,
  }) {
    final scheme = ColorScheme(
      brightness: b,
      primary: fg,
      onPrimary: accentFg,
      secondary: muted,
      onSecondary: accentFg,
      error: error,
      onError: Colors.white,
      surface: surface,
      onSurface: fg,
      surfaceTint: Colors.transparent,
      surfaceContainerLowest: bg,
      surfaceContainerLow: surface,
      surfaceContainer: surface,
      surfaceContainerHigh: surface,
      surfaceContainerHighest: surface2,
      onSurfaceVariant: muted,
      outline: line,
    );
    final rayon = BorderRadius.circular(12);
    return ThemeData(
      useMaterial3: true,
      brightness: b,
      colorScheme: scheme,
      scaffoldBackgroundColor: bg,
      dividerColor: line,
      appBarTheme: AppBarTheme(
        backgroundColor: bg,
        foregroundColor: fg,
        elevation: 0,
        scrolledUnderElevation: 0,
        titleTextStyle: TextStyle(color: fg, fontSize: 18, fontWeight: FontWeight.w600),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface,
        border: OutlineInputBorder(borderRadius: rayon, borderSide: BorderSide(color: line)),
        enabledBorder: OutlineInputBorder(borderRadius: rayon, borderSide: BorderSide(color: line)),
        focusedBorder: OutlineInputBorder(borderRadius: rayon, borderSide: BorderSide(color: fg, width: 1.5)),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: fg,
          foregroundColor: accentFg,
          minimumSize: const Size.fromHeight(48),
          shape: RoundedRectangleBorder(borderRadius: rayon),
          textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: surface2,
        side: BorderSide.none,
        shape: const StadiumBorder(),
        labelStyle: TextStyle(color: muted, fontSize: 12),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(color: fg),
      dividerTheme: DividerThemeData(color: line, space: 1, thickness: 1),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: bg,
        surfaceTintColor: Colors.transparent,
        indicatorColor: surface2,
        elevation: 0,
        height: 64,
        labelTextStyle: WidgetStateProperty.resolveWith((st) => TextStyle(
              fontSize: 11,
              fontWeight: st.contains(WidgetState.selected) ? FontWeight.w600 : FontWeight.w500,
              color: st.contains(WidgetState.selected) ? fg : muted,
            )),
        iconTheme: WidgetStateProperty.resolveWith((st) => IconThemeData(size: 22, color: st.contains(WidgetState.selected) ? fg : muted)),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: fg,
          side: BorderSide(color: line),
          minimumSize: const Size(0, 44),
          shape: RoundedRectangleBorder(borderRadius: rayon),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
        ),
      ),
      textButtonTheme: TextButtonThemeData(style: TextButton.styleFrom(foregroundColor: fg)),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: fg,
        foregroundColor: accentFg,
        elevation: 0,
        focusElevation: 0,
        hoverElevation: 0,
        highlightElevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: fg,
        contentTextStyle: TextStyle(color: accentFg, fontSize: 14),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: rayon),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((st) => st.contains(WidgetState.selected) ? accentFg : muted),
        trackColor: WidgetStateProperty.resolveWith((st) => st.contains(WidgetState.selected) ? fg : surface2),
        trackOutlineColor: WidgetStateProperty.resolveWith((st) => st.contains(WidgetState.selected) ? fg : line),
      ),
      listTileTheme: ListTileThemeData(iconColor: muted, shape: RoundedRectangleBorder(borderRadius: rayon)),
    );
  }
}
