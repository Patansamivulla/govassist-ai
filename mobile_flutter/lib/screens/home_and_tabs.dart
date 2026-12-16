import 'package:flutter/material.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:speech_to_text/speech_to_text.dart' as stt;
import 'package:url_launcher/url_launcher.dart';
import '../data/verified_catalog.dart';
import '../l10n/app_localizations.dart';
import '../models/models.dart';
import '../services/api_sync_service.dart';
import 'application_guide_screen.dart';
import 'splash_onboarding_auth.dart';
import 'v2_modules_screens.dart';

class HomeDashboardShell extends StatefulWidget {
  final ApiSyncService api;
  const HomeDashboardShell({super.key, required this.api});

  @override
  State<HomeDashboardShell> createState() => _HomeDashboardShellState();
}

class _HomeDashboardShellState extends State<HomeDashboardShell> {
  int _tabIndex = 0;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.api,
      builder: (context, _) {
        final lang = widget.api.language;
        final isAdmin = widget.api.userRole == 'ADMIN';
        final screens = <Widget>[
          HomeDashboardTab(api: widget.api, onNavigateTab: (idx) => setState(() => _tabIndex = idx), onRefresh: () => setState(() {})),
          RecommendationsScreen(api: widget.api, onRefresh: () => setState(() {})),
          ExplorerCategoriesScreen(api: widget.api),
          SavedSchemesScreen(api: widget.api),
          NotificationsAndSettingsScreen(api: widget.api, onLanguageChanged: () => setState(() {})),
          if (isAdmin) AdminMobileScreen(api: widget.api),
        ];

        final safeIdx = _tabIndex >= screens.length ? 0 : _tabIndex;

        return Scaffold(
          body: screens[safeIdx],
          bottomNavigationBar: NavigationBar(
            selectedIndex: safeIdx,
            onDestinationSelected: (i) => setState(() => _tabIndex = i),
            destinations: [
              NavigationDestination(icon: const Icon(Icons.dashboard), label: AppLocalizations.t(lang, 'dashboard')),
              NavigationDestination(icon: const Icon(Icons.auto_awesome), label: AppLocalizations.t(lang, 'ai_recs')),
              NavigationDestination(icon: const Icon(Icons.explore), label: AppLocalizations.t(lang, 'all_india')),
              NavigationDestination(icon: const Icon(Icons.bookmark), label: AppLocalizations.t(lang, 'saved')),
              NavigationDestination(icon: const Icon(Icons.settings), label: AppLocalizations.t(lang, 'settings')),
              if (isAdmin) NavigationDestination(icon: const Icon(Icons.admin_panel_settings), label: AppLocalizations.t(lang, 'admin_tab')),
            ],
          ),
        );
      },
    );
  }
}

class HomeDashboardTab extends StatelessWidget {
  final ApiSyncService api;
  final void Function(int tabIndex) onNavigateTab;
  final VoidCallback onRefresh;
  const HomeDashboardTab({super.key, required this.api, required this.onNavigateTab, required this.onRefresh});

  @override
  Widget build(BuildContext context) {
    final lang = api.language;
    return Scaffold(
      appBar: AppBar(
        title: Text('GovAssist AI · ${api.userName ?? "Citizen"}'),
        actions: [
          IconButton(
            tooltip: 'Accessible Assisted Mode',
            icon: Icon(api.accessibleMode ? Icons.accessibility_new : Icons.accessibility),
            onPressed: () => api.setAccessibleMode(!api.accessibleMode),
          ),
          IconButton(
            tooltip: AppLocalizations.t(lang, 'edit_profile'),
            icon: const Icon(Icons.person),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => ProfileSetupScreen(api: api)),
            ).then((_) => onRefresh()),
          ),
        ],
      ),
      body: FutureBuilder<List<dynamic>>(
        future: Future.wait([api.fetchRecommendations(), api.fetchSavedSchemes(), api.fetchSchemes(), api.fetchProfile()]),
        builder: (context, snap) {
          final recs = (snap.data?[0] as List<RecommendationModel>?) ?? [];
          final saved = (snap.data?[1] as List<SchemeModel>?) ?? [];
          final allSchemes = (snap.data?[2] as List<SchemeModel>?) ?? [];
          final prof = (snap.data?[3] as Map<String, dynamic>?) ?? {};
          final eligibleCount = recs.where((r) => r.eligibilityStatus == 'LIKELY_ELIGIBLE').length;
          final moreInfoCount = recs.where((r) => r.eligibilityStatus == 'MORE_INFO_REQUIRED').length;
          final stateName = VerifiedCatalog.all36StatesUTs
              .where((s) => s.id == prof['state_ut_id'])
              .map((s) => s.name)
              .firstOrNull;
          final profileSummary = [
            if (stateName != null) stateName,
            if (prof['district_id'] != null) prof['district_id'].toString(),
            if (prof['age'] != null) '${AppLocalizations.t(lang, 'age')}: ${prof['age']}',
            if (prof['annual_income'] != null) 'Rs. ${prof['annual_income']}',
            if (prof['social_category'] != null) prof['social_category'].toString(),
          ].join(' · ');

          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: const Color(0xFF0B4F9C),
                    child: Text(
                      (api.userName ?? 'C').isNotEmpty ? (api.userName ?? 'C')[0].toUpperCase() : 'C',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                    ),
                  ),
                  title: Text(api.userName ?? 'Citizen', style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Text(
                    [
                      if (api.userEmail != null) api.userEmail!,
                      if (profileSummary.isNotEmpty) profileSummary,
                    ].join('\n'),
                  ),
                  trailing: const Icon(Icons.edit_outlined),
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => ProfileSetupScreen(api: api)),
                  ).then((_) => onRefresh()),
                ),
              ),
              const SizedBox(height: 10),
              Card(
                color: const Color(0xFF0B4F9C),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(AppLocalizations.t(lang, 'all_states'), style: const TextStyle(color: Colors.white70, fontSize: 12)),
                      const SizedBox(height: 6),
                      Text(
                        '$eligibleCount ${AppLocalizations.t(lang, 'likely_eligible')}',
                        style: const TextStyle(color: Colors.white, fontSize: 21, fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 10,
                        runSpacing: 8,
                        children: [
                          FilledButton(
                            style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: const Color(0xFF0B4F9C)),
                            onPressed: () => onNavigateTab(1),
                            child: Text(AppLocalizations.t(lang, 'view_recs')),
                          ),
                          OutlinedButton(
                            style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: Colors.white70)),
                            onPressed: () => Navigator.of(context).push(
                              MaterialPageRoute(builder: (_) => ProfileSetupScreen(api: api)),
                            ).then((_) => onRefresh()),
                            child: Text(AppLocalizations.t(lang, 'edit_profile')),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: Card(
                      child: ListTile(
                        leading: const Icon(Icons.verified, color: Color(0xFF0D7C66)),
                        title: Text('$eligibleCount', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18)),
                        subtitle: Text(AppLocalizations.t(lang, 'likely_eligible')),
                        onTap: () => onNavigateTab(1),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Card(
                      child: ListTile(
                        leading: const Icon(Icons.info_outline, color: Colors.orange),
                        title: Text('$moreInfoCount', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18)),
                        subtitle: Text(AppLocalizations.t(lang, 'more_info')),
                        onTap: () => onNavigateTab(1),
                      ),
                    ),
                  ),
                ],
              ),
              Row(
                children: [
                  Expanded(
                    child: Card(
                      child: ListTile(
                        leading: const Icon(Icons.bookmark, color: Color(0xFF0B4F9C)),
                        title: Text('${saved.length}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18)),
                        subtitle: Text(AppLocalizations.t(lang, 'saved_schemes')),
                        onTap: () => onNavigateTab(3),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Card(
                      child: ListTile(
                        leading: const Icon(Icons.explore, color: Color(0xFF1E40AF)),
                        title: Text('${allSchemes.length}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18)),
                        subtitle: Text(AppLocalizations.t(lang, 'all_india')),
                        onTap: () => onNavigateTab(2),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Card(
                color: const Color(0xFFEFF6FF),
                child: ListTile(
                  leading: const Icon(Icons.auto_awesome, color: Color(0xFF0B4F9C)),
                  title: const Text('GovAssist 2.0 Citizen Services', style: TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: const Text('RAG Assistant, Benefits Estimator, OCR Scanner, Family, Opportunities & Privacy'),
                  trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => V2HubScreen(api: api)),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Card(
                color: const Color(0xFFFFF8E1),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(AppLocalizations.t(lang, 'advisory'), style: const TextStyle(fontSize: 12)),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class RecommendationsScreen extends StatefulWidget {
  final ApiSyncService api;
  final VoidCallback onRefresh;
  const RecommendationsScreen({super.key, required this.api, required this.onRefresh});

  @override
  State<RecommendationsScreen> createState() => _RecommendationsScreenState();
}

class _RecommendationsScreenState extends State<RecommendationsScreen> {
  String _filter = 'ALL';
  final _tts = FlutterTts();

  @override
  Widget build(BuildContext context) {
    final lang = widget.api.language;
    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.t(lang, 'ai_recs'))),
      body: FutureBuilder<List<RecommendationModel>>(
        future: widget.api.fetchRecommendations(),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          final allRecs = snapshot.data ?? [];
          final recs = _filter == 'ALL' ? allRecs : allRecs.where((r) => r.eligibilityStatus == _filter).toList();
          return ListView(
            padding: const EdgeInsets.all(14),
            children: [
              Card(
                color: const Color(0xFFFFF8E1),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(AppLocalizations.t(lang, 'advisory'), style: const TextStyle(fontSize: 12)),
                ),
              ),
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final tab in [
                      ('ALL', '${AppLocalizations.t(lang, 'all_tab')} (${allRecs.length})'),
                      ('LIKELY_ELIGIBLE', '${AppLocalizations.t(lang, 'likely_eligible')} (${allRecs.where((e) => e.eligibilityStatus == 'LIKELY_ELIGIBLE').length})'),
                      ('MORE_INFO_REQUIRED', '${AppLocalizations.t(lang, 'more_info')} (${allRecs.where((e) => e.eligibilityStatus == 'MORE_INFO_REQUIRED').length})'),
                      ('NOT_ELIGIBLE', '${AppLocalizations.t(lang, 'not_eligible')} (${allRecs.where((e) => e.eligibilityStatus == 'NOT_ELIGIBLE').length})'),
                    ])
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(tab.$2),
                          selected: _filter == tab.$1,
                          onSelected: (_) => setState(() => _filter = tab.$1),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              if (recs.isEmpty)
                Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('${AppLocalizations.t(lang, 'all_tab')}: 0'))),
              ...recs.map((item) {
                final title = AppLocalizations.schemeName(item.scheme.id, item.scheme.schemeName, lang);
                final benefits = AppLocalizations.schemeBenefits(item.scheme.id, item.scheme.benefitsSummary, lang);
                final localizedStatus = item.eligibilityStatus == 'LIKELY_ELIGIBLE'
                    ? AppLocalizations.t(lang, 'likely_eligible')
                    : item.eligibilityStatus == 'MORE_INFO_REQUIRED'
                        ? AppLocalizations.t(lang, 'more_info')
                        : AppLocalizations.t(lang, 'not_eligible');
                return Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: [
                            Chip(label: Text(item.scheme.stateUtName ?? item.scheme.jurisdictionLevel)),
                            Chip(
                              label: Text('$localizedStatus (${item.matchScore}%)'),
                              backgroundColor: item.eligibilityStatus == 'LIKELY_ELIGIBLE'
                                  ? Colors.green.shade50
                                  : item.eligibilityStatus == 'MORE_INFO_REQUIRED'
                                      ? Colors.orange.shade50
                                      : Colors.red.shade50,
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 6),
                        LinearProgressIndicator(value: item.matchScore / 100.0, minHeight: 6),
                        const SizedBox(height: 6),
                        Text('${AppLocalizations.t(lang, 'benefits')}: $benefits'),
                        if (item.explanationReasons.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: Text(
                              '${AppLocalizations.t(lang, 'why_matched')}: ${item.explanationReasons.join(" · ")}',
                              style: TextStyle(color: Colors.green.shade800, fontSize: 12),
                            ),
                          ),
                        if (item.missingFields.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: InkWell(
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(builder: (_) => ProfileSetupScreen(api: widget.api)),
                              ).then((_) => widget.onRefresh()),
                              child: Text(
                                '${AppLocalizations.t(lang, 'missing_info')}: ${item.missingFields.join(", ")}',
                                style: const TextStyle(color: Colors.orange, decoration: TextDecoration.underline, fontSize: 12),
                              ),
                            ),
                          ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 6,
                          children: [
                            if (item.eligibilityStatus == 'LIKELY_ELIGIBLE')
                              FilledButton.icon(
                                icon: const Icon(Icons.map),
                                label: Text(AppLocalizations.t(lang, 'how_to_apply')),
                                onPressed: () => Navigator.of(context).push(
                                  MaterialPageRoute(builder: (_) => ApplicationGuideScreen(api: widget.api, schemeId: item.scheme.id)),
                                ),
                              )
                            else if (item.eligibilityStatus == 'MORE_INFO_REQUIRED')
                              OutlinedButton(
                                onPressed: () => Navigator.of(context).push(
                                  MaterialPageRoute(builder: (_) => ApplicationGuideScreen(api: widget.api, schemeId: item.scheme.id)),
                                ),
                                child: Text(AppLocalizations.t(lang, 'how_to_apply')),
                              ),
                            OutlinedButton(
                              onPressed: () => Navigator.of(context).push(
                                MaterialPageRoute(builder: (_) => SchemeDetailsScreen(api: widget.api, scheme: item.scheme)),
                              ),
                              child: Text(AppLocalizations.t(lang, 'details')),
                            ),
                            TextButton.icon(
                              icon: const Icon(Icons.bookmark_add_outlined),
                              label: Text(AppLocalizations.t(lang, 'save')),
                              onPressed: () async {
                                await widget.api.toggleBookmark(item.scheme.id, true);
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('${AppLocalizations.t(lang, 'save')}: $title')));
                                }
                              },
                            ),
                            TextButton.icon(
                              icon: const Icon(Icons.volume_up),
                              label: Text(AppLocalizations.t(lang, 'read_aloud')),
                              onPressed: () async {
                                await _tts.setLanguage(widget.api.ttsLanguageTag);
                                await _tts.speak('$title. $localizedStatus. ${AppLocalizations.t(lang, 'benefits')}: $benefits');
                              },
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              }),
            ],
          );
        },
      ),
    );
  }
}

class ExplorerCategoriesScreen extends StatefulWidget {
  final ApiSyncService api;
  const ExplorerCategoriesScreen({super.key, required this.api});

  @override
  State<ExplorerCategoriesScreen> createState() => _ExplorerCategoriesScreenState();
}

class _ExplorerCategoriesScreenState extends State<ExplorerCategoriesScreen> {
  String _query = '';
  String? _selectedStateId;
  String? _selectedCategory;
  final Set<String> _compareIds = {};
  final _searchCtrl = TextEditingController();
  final _speech = stt.SpeechToText();

  Future<void> _startVoiceSearch() async {
    final available = await _speech.initialize();
    if (!available) return;
    await _speech.listen(
      listenOptions: stt.SpeechListenOptions(),
      localeId: widget.api.ttsLanguageTag,
      onResult: (r) {
        setState(() {
          _query = r.recognizedWords;
          _searchCtrl.text = r.recognizedWords;
        });
      },
    );
  }

  void _openCompareSheet(List<SchemeModel> all) {
    final lang = widget.api.language;
    final selected = all.where((s) => _compareIds.contains(s.id)).toList();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (_) => Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Scheme Comparison', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            const SizedBox(height: 10),
            ...selected.map((s) => Card(
                  child: ListTile(
                    title: Text(AppLocalizations.schemeName(s.id, s.schemeName, lang), style: const TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('${s.stateUtName ?? s.jurisdictionLevel} · ${s.applicationMode}\n${AppLocalizations.schemeBenefits(s.id, s.benefitsSummary, lang)}'),
                  ),
                )),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final lang = widget.api.language;
    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.t(lang, 'all_india'))),
      body: FutureBuilder<List<SchemeModel>>(
        future: widget.api.fetchSchemes(q: _query, stateUtId: _selectedStateId, categorySlug: _selectedCategory),
        builder: (context, snap) {
          final list = snap.data ?? [];
          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    TextField(
                      controller: _searchCtrl,
                      decoration: InputDecoration(
                        prefixIcon: const Icon(Icons.search),
                        suffixIcon: IconButton(icon: const Icon(Icons.mic), tooltip: AppLocalizations.t(lang, 'voice_search'), onPressed: _startVoiceSearch),
                        labelText: AppLocalizations.t(lang, 'search_hint'),
                        border: const OutlineInputBorder(),
                      ),
                      onChanged: (v) => setState(() => _query = v),
                    ),
                    const SizedBox(height: 8),
                    FutureBuilder<List<StateUTModel>>(
                      future: widget.api.fetchStatesUTs(),
                      builder: (context, stSnap) {
                        final states = stSnap.data ?? VerifiedCatalog.all36StatesUTs;
                        return DropdownButtonFormField<String>(
                          isExpanded: true,
                          decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'filter_state'), border: const OutlineInputBorder()),
                          value: _selectedStateId,
                          items: [
                            DropdownMenuItem(value: null, child: Text(AppLocalizations.t(lang, 'all_states'), overflow: TextOverflow.ellipsis)),
                            ...states.map((s) => DropdownMenuItem(value: s.id, child: Text('${s.name} (${s.jurisdictionType})', overflow: TextOverflow.ellipsis))),
                          ],
                          onChanged: (v) => setState(() => _selectedStateId = v),
                        );
                      },
                    ),
                    const SizedBox(height: 8),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: [
                          for (final c in [
                            (null, AppLocalizations.t(lang, 'cat_all')),
                            ('education-scholarships', AppLocalizations.t(lang, 'cat_education')),
                            ('agriculture-farmers', AppLocalizations.t(lang, 'cat_farmers')),
                            ('women-empowerment', AppLocalizations.t(lang, 'cat_women')),
                            ('healthcare', AppLocalizations.t(lang, 'cat_healthcare')),
                            ('housing', AppLocalizations.t(lang, 'cat_housing')),
                            ('business-entrepreneurship', AppLocalizations.t(lang, 'cat_business')),
                            ('senior-citizens', AppLocalizations.t(lang, 'cat_seniors')),
                          ])
                            Padding(
                              padding: const EdgeInsets.only(right: 6),
                              child: ChoiceChip(
                                label: Text(c.$2),
                                selected: _selectedCategory == c.$1,
                                onSelected: (_) => setState(() => _selectedCategory = c.$1),
                              ),
                            ),
                        ],
                      ),
                    ),
                    if (_compareIds.length >= 2)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: FilledButton.icon(
                          icon: const Icon(Icons.compare_arrows),
                          label: Text('${AppLocalizations.t(lang, 'compare')} (${_compareIds.length})'),
                          onPressed: () => _openCompareSheet(list),
                        ),
                      ),
                  ],
                ),
              ),
              Expanded(
                child: ListView.builder(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  itemCount: list.length,
                  itemBuilder: (_, i) {
                    final s = list[i];
                    final selected = _compareIds.contains(s.id);
                    return Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: ListTile(
                        leading: Checkbox(
                          value: selected,
                          onChanged: (v) => setState(() {
                            if (v == true) {
                              _compareIds.add(s.id);
                            } else {
                              _compareIds.remove(s.id);
                            }
                          }),
                        ),
                        title: Text(AppLocalizations.schemeName(s.id, s.schemeName, lang), style: const TextStyle(fontWeight: FontWeight.bold)),
                        subtitle: Text('${s.stateUtName ?? s.jurisdictionLevel} · ${AppLocalizations.schemeBenefits(s.id, s.benefitsSummary, lang)}'),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute(builder: (_) => SchemeDetailsScreen(api: widget.api, scheme: s)),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class SchemeDetailsScreen extends StatelessWidget {
  final ApiSyncService api;
  final SchemeModel scheme;
  const SchemeDetailsScreen({super.key, required this.api, required this.scheme});

  @override
  Widget build(BuildContext context) {
    final lang = api.language;
    final tts = FlutterTts();
    final title = AppLocalizations.schemeName(scheme.id, scheme.schemeName, lang);
    final benefits = AppLocalizations.schemeBenefits(scheme.id, scheme.benefitsSummary, lang);

    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Wrap(
            spacing: 8,
            children: [
              Chip(label: Text('${scheme.stateUtName ?? scheme.jurisdictionLevel} · ${scheme.applicationMode}')),
              if (scheme.categoryName != null) Chip(label: Text(AppLocalizations.categoryLabel(scheme.categoryName, lang))),
            ],
          ),
          const SizedBox(height: 12),
          Text('${AppLocalizations.t(lang, 'benefits')}: $benefits', style: const TextStyle(fontSize: 16)),
          const SizedBox(height: 12),
          Text('${AppLocalizations.t(lang, 'department')}: ${scheme.departmentName ?? AppLocalizations.t(lang, 'official_confirm')}'),
          Text('${AppLocalizations.t(lang, 'official_source')}: ${scheme.officialSourceUrl}', style: const TextStyle(color: Colors.blue)),
          const SizedBox(height: 20),
          FilledButton.icon(
            icon: const Icon(Icons.map),
            label: Text(AppLocalizations.t(lang, 'how_to_apply')),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => ApplicationGuideScreen(api: api, schemeId: scheme.id)),
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            children: [
              OutlinedButton.icon(
                icon: const Icon(Icons.bookmark_add),
                label: Text(AppLocalizations.t(lang, 'save')),
                onPressed: () async {
                  await api.toggleBookmark(scheme.id, true);
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('${AppLocalizations.t(lang, 'save')}: $title')));
                  }
                },
              ),
              OutlinedButton.icon(
                icon: const Icon(Icons.volume_up),
                label: Text(AppLocalizations.t(lang, 'read_aloud')),
                onPressed: () async {
                  await tts.setLanguage(api.ttsLanguageTag);
                  await tts.speak('$title. ${AppLocalizations.t(lang, 'benefits')}: $benefits');
                },
              ),
            ],
          ),
          if (scheme.officialApplicationUrl != null)
            TextButton.icon(
              icon: const Icon(Icons.open_in_new),
              label: Text(AppLocalizations.t(lang, 'official_portal')),
              onPressed: () => launchUrl(Uri.parse(scheme.officialApplicationUrl!), mode: LaunchMode.externalApplication),
            ),
        ],
      ),
    );
  }
}

class SavedSchemesScreen extends StatefulWidget {
  final ApiSyncService api;
  const SavedSchemesScreen({super.key, required this.api});

  @override
  State<SavedSchemesScreen> createState() => _SavedSchemesScreenState();
}

class _SavedSchemesScreenState extends State<SavedSchemesScreen> {
  @override
  Widget build(BuildContext context) {
    final lang = widget.api.language;
    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.t(lang, 'saved_schemes'))),
      body: FutureBuilder<List<SchemeModel>>(
        future: widget.api.fetchSavedSchemes(),
        builder: (context, snap) {
          final items = snap.data ?? [];
          if (items.isEmpty) return Center(child: Text(AppLocalizations.t(lang, 'no_saved')));
          return ListView.builder(
            padding: const EdgeInsets.all(12),
            itemCount: items.length,
            itemBuilder: (_, i) => Card(
              child: ListTile(
                title: Text(AppLocalizations.schemeName(items[i].id, items[i].schemeName, lang), style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text(AppLocalizations.schemeBenefits(items[i].id, items[i].benefitsSummary, lang)),
                trailing: IconButton(
                  icon: const Icon(Icons.delete_outline),
                  onPressed: () async {
                    await widget.api.toggleBookmark(items[i].id, false);
                    setState(() {});
                  },
                ),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => SchemeDetailsScreen(api: widget.api, scheme: items[i])),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class NotificationsAndSettingsScreen extends StatefulWidget {
  final ApiSyncService api;
  final VoidCallback onLanguageChanged;
  const NotificationsAndSettingsScreen({super.key, required this.api, required this.onLanguageChanged});

  @override
  State<NotificationsAndSettingsScreen> createState() => _NotificationsAndSettingsScreenState();
}

class _NotificationsAndSettingsScreenState extends State<NotificationsAndSettingsScreen> {
  final _feedbackCtrl = TextEditingController();

  @override
  Widget build(BuildContext context) {
    final lang = widget.api.language;
    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.t(lang, 'settings'))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          DropdownButtonFormField<String>(
            isExpanded: true,
            decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'preferred_language'), border: const OutlineInputBorder()),
            value: AppLocalizations.languageLabels.containsKey(lang) ? lang : 'en',
            items: AppLocalizations.languageLabels.entries
                .map((e) => DropdownMenuItem(value: e.key, child: Text(e.value, overflow: TextOverflow.ellipsis)))
                .toList(),
            onChanged: (v) async {
              if (v != null) {
                await widget.api.setLanguage(v);
                widget.onLanguageChanged();
              }
            },
          ),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            icon: const Icon(Icons.person),
            label: Text(AppLocalizations.t(lang, 'edit_profile')),
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProfileSetupScreen(api: widget.api))).then((_) => widget.onLanguageChanged()),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            icon: const Icon(Icons.apps),
            label: const Text('GovAssist 2.0 Services (AI, OCR, Family, Privacy)'),
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => V2HubScreen(api: widget.api))),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            icon: const Icon(Icons.logout, color: Colors.red),
            label: Text(AppLocalizations.t(lang, 'sign_out'), style: const TextStyle(color: Colors.red)),
            onPressed: () async {
              await widget.api.logout();
              if (context.mounted) {
                Navigator.of(context).pushAndRemoveUntil(
                  MaterialPageRoute(builder: (_) => AuthScreen(api: widget.api)),
                  (_) => false,
                );
              }
            },
          ),
          const SizedBox(height: 18),
          Text(AppLocalizations.t(lang, 'notifications'), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
          FutureBuilder<List<dynamic>>(
            future: widget.api.fetchNotifications(),
            builder: (context, snap) {
              final list = snap.data ?? [];
              return Column(
                children: list
                    .map((n) => Card(
                          child: ListTile(
                            leading: const Icon(Icons.notifications_active_outlined, color: Color(0xFF0B4F9C)),
                            title: Text(n['title'] ?? ''),
                            subtitle: Text(n['message'] ?? ''),
                          ),
                        ))
                    .toList(),
              );
            },
          ),
          const SizedBox(height: 18),
          TextField(
            controller: _feedbackCtrl,
            maxLines: 3,
            decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'report_feedback'), border: const OutlineInputBorder()),
          ),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: () async {
              if (_feedbackCtrl.text.trim().isEmpty) return;
              await widget.api.submitFeedback('GENERAL_FEEDBACK', _feedbackCtrl.text.trim());
              _feedbackCtrl.clear();
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(AppLocalizations.t(lang, 'feedback_sent'))));
              }
            },
            child: Text(AppLocalizations.t(lang, 'submit_feedback')),
          ),
        ],
      ),
    );
  }
}

class AdminMobileScreen extends StatefulWidget {
  final ApiSyncService api;
  const AdminMobileScreen({super.key, required this.api});

  @override
  State<AdminMobileScreen> createState() => _AdminMobileScreenState();
}

class _AdminMobileScreenState extends State<AdminMobileScreen> {
  String _syncMsg = '';
  bool _syncing = false;
  List<Map<String, dynamic>> _users = [];

  @override
  void initState() {
    super.initState();
    widget.api.fetchAdminUsers().then((list) {
      if (mounted) setState(() => _users = list);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Admin Governance Console')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: ListTile(
              leading: const Icon(Icons.verified_user, color: Color(0xFF0B4F9C)),
              title: Text('${VerifiedCatalog.schemes.length} Verified Schemes Across 36 States/UTs'),
              subtitle: Text('Firestore Users Loaded: ${_users.length}'),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            icon: const Icon(Icons.sync),
            label: Text(_syncing ? 'Syncing...' : 'Sync All Schemes & 36 States/UTs to Firestore'),
            onPressed: _syncing
                ? null
                : () async {
                    setState(() => _syncing = true);
                    final msg = await widget.api.syncAllCatalogToFirestore();
                    if (mounted) {
                      setState(() {
                        _syncing = false;
                        _syncMsg = msg;
                      });
                    }
                  },
          ),
          if (_syncMsg.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Card(color: Colors.blue.shade50, child: Padding(padding: const EdgeInsets.all(12), child: Text(_syncMsg))),
            ),
          const SizedBox(height: 16),
          FutureBuilder<Map<String, dynamic>?>(
            future: widget.api.fetchAdminDetailedAnalytics(),
            builder: (context, snap) {
              final det = snap.data;
              if (det == null) return const SizedBox.shrink();
              return Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(
                    '2.0 Telemetry · Family Profiles: ${det['family_profiles_count'] ?? 0} · OCR Scans: ${det['scanned_docs_count'] ?? 0} · Open Grievances: ${det['open_grievances'] ?? 0}',
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
              );
            },
          ),
          const SizedBox(height: 10),
          FutureBuilder<List<Map<String, dynamic>>>(
            future: widget.api.fetchAdminGrievances(),
            builder: (context, snap) {
              final list = snap.data ?? [];
              if (list.isEmpty) return const SizedBox.shrink();
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Pending Grievances (Backend)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                  for (final g in list.take(10))
                    Card(
                      child: ListTile(
                        title: Text('${g['subject']}'),
                        subtitle: Text('${g['status']} · ${g['description']}'),
                        trailing: g['status'] != 'RESOLVED'
                            ? TextButton(
                                onPressed: () async {
                                  await widget.api.resolveAdminGrievance('${g['id']}');
                                  if (mounted) setState(() {});
                                },
                                child: const Text('Resolve'),
                              )
                            : const Icon(Icons.check_circle, color: Colors.green),
                      ),
                    ),
                ],
              );
            },
          ),
          const SizedBox(height: 16),
          const Text('Registered Accounts (Cloud Firestore)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
          ..._users.map((u) => Card(
                child: ListTile(
                  title: Text((u['full_name'] ?? 'Citizen').toString()),
                  subtitle: Text('${u['email'] ?? ''} · ${u['role'] ?? 'CITIZEN'}'),
                ),
              )),
        ],
      ),
    );
  }
}
