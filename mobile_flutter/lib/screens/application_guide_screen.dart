import 'package:flutter/material.dart';
import 'package:flutter_tts/flutter_tts.dart';
import '../l10n/app_localizations.dart';
import '../models/models.dart';
import '../services/api_sync_service.dart';
import 'office_map_screen.dart';

class ApplicationGuideScreen extends StatefulWidget {
  final ApiSyncService api;
  final String schemeId;
  const ApplicationGuideScreen({super.key, required this.api, required this.schemeId});

  @override
  State<ApplicationGuideScreen> createState() => _ApplicationGuideScreenState();
}

class _ApplicationGuideScreenState extends State<ApplicationGuideScreen> {
  Map<String, dynamic>? _guide;
  bool _loading = true;
  final _qaCtrl = TextEditingController();
  String? _qaAnswer;
  final _tts = FlutterTts();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final g = await widget.api.fetchApplicationGuide(widget.schemeId);
    if (mounted) {
      setState(() {
        _guide = g;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    if (_guide == null) return const Scaffold(body: Center(child: Text('Unable to load application guide.')));

    final steps = (_guide!['steps'] as List).map((e) => ApplicationStepModel.fromJson(e)).toList();
    final docs = _guide!['documents'] as List;
    final docReadiness = Map<String, bool>.from((_guide!['document_readiness'] as Map?) ?? {});
    final offices = (_guide!['responsible_offices'] as List).map((e) => OfficeModel.fromJson(e)).toList();

    return DefaultTabController(
      length: 4,
      child: Scaffold(
        appBar: AppBar(
          title: Text(AppLocalizations.t(widget.api.language, 'app_guide_title')),
          bottom: TabBar(
            isScrollable: true,
            labelColor: Colors.white,
            unselectedLabelColor: Colors.white70,
            tabs: [
              Tab(text: AppLocalizations.t(widget.api.language, 'timeline')),
              Tab(text: AppLocalizations.t(widget.api.language, 'documents')),
              Tab(text: AppLocalizations.t(widget.api.language, 'offices_map')),
              Tab(text: AppLocalizations.t(widget.api.language, 'ai_qa')),
            ],
          ),
        ),
        body: TabBarView(
          children: [
            ListView(
              padding: const EdgeInsets.all(14),
              children: [
                if (_guide!['eligibility_warning'] != null)
                  Card(color: Colors.orange.shade50, child: Padding(padding: const EdgeInsets.all(12), child: Text(_guide!['eligibility_warning']))),
                ...steps.map((s) => Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: CheckboxListTile(
                        value: s.isCompleted,
                        title: Text('${AppLocalizations.t(widget.api.language, 'step_word')} ${s.stepNumber}: ${s.title}', style: const TextStyle(fontWeight: FontWeight.bold)),
                        subtitle: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(s.instructions),
                            const SizedBox(height: 4),
                            Text('${AppLocalizations.t(widget.api.language, 'officer_label')}: ${s.officerDesignation}', style: const TextStyle(fontSize: 12)),
                            Text('${AppLocalizations.t(widget.api.language, 'signature_label')}: ${s.signatureRequiredLabel}', style: const TextStyle(fontSize: 12)),
                          ],
                        ),
                        onChanged: (val) async {
                          await widget.api.toggleStepProgress(widget.schemeId, s.id, val ?? false);
                          _load();
                        },
                      ),
                    )),
              ],
            ),
            ListView.builder(
              padding: const EdgeInsets.all(14),
              itemCount: docs.length,
              itemBuilder: (_, i) {
                final d = docs[i];
                final docId = (d['id'] ?? 'doc-$i').toString();
                final isReady = docReadiness[docId] ?? false;
                return Card(
                  child: CheckboxListTile(
                    value: isReady,
                    title: Text(d['document_name'] ?? ''),
                    subtitle: Text(
                      '${d['is_mandatory'] == true ? AppLocalizations.t(widget.api.language, 'mandatory') : AppLocalizations.t(widget.api.language, 'optional')} · ${AppLocalizations.t(widget.api.language, 'copy_label')}: ${d['copy_requirement']} · ${AppLocalizations.t(widget.api.language, 'obtain_label')}: ${d['where_to_obtain'] ?? AppLocalizations.t(widget.api.language, 'official_source')}',
                    ),
                    onChanged: (val) async {
                      await widget.api.toggleDocumentReadiness(widget.schemeId, docId, val ?? false);
                      _load();
                    },
                  ),
                );
              },
            ),
            OfficeMapScreen(offices: offices, language: widget.api.language),
            ListView(
              padding: const EdgeInsets.all(14),
              children: [
                Text(AppLocalizations.t(widget.api.language, 'title'), style: const TextStyle(fontWeight: FontWeight.bold)),
                const SizedBox(height: 8),
                TextField(
                  controller: _qaCtrl,
                  decoration: InputDecoration(labelText: AppLocalizations.t(widget.api.language, 'ask_placeholder'), border: const OutlineInputBorder()),
                ),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: () async {
                    final res = await widget.api.askAssistant(widget.schemeId, _qaCtrl.text);
                    setState(() => _qaAnswer = res['answer']);
                  },
                  child: Text(AppLocalizations.t(widget.api.language, 'ask_assistant')),
                ),
                if (_qaAnswer != null)
                  Card(
                    margin: const EdgeInsets.only(top: 12),
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(_qaAnswer!),
                          TextButton.icon(
                            icon: const Icon(Icons.volume_up),
                            label: Text(AppLocalizations.t(widget.api.language, 'read_aloud')),
                            onPressed: () async {
                              await _tts.setLanguage(widget.api.ttsLanguageTag);
                              await _tts.speak(_qaAnswer!);
                            },
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
