import 'package:flutter/material.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:speech_to_text/speech_to_text.dart' as stt;
import 'package:url_launcher/url_launcher.dart';
import '../l10n/app_localizations.dart';
import '../services/api_sync_service.dart';
import 'splash_onboarding_auth.dart';

class V2HubScreen extends StatelessWidget {
  final ApiSyncService api;
  const V2HubScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    final tiles = [
      (
        'AI Welfare & Voice Assistant (RAG)',
        'Verified answers, official citations & multilingual voice',
        Icons.smart_toy,
        () => Navigator.push(context, MaterialPageRoute(builder: (_) => RagVoiceAssistantScreen(api: api))),
      ),
      (
        'Honest Application Tracker',
        'Track NOT_STARTED to COMPLETED (separated from API sync)',
        Icons.assignment_turned_in,
        () => Navigator.push(context, MaterialPageRoute(builder: (_) => ApplicationTrackerScreen(api: api))),
      ),
      (
        'Welfare Benefits Estimator',
        'Transparent annual & milestone benefit estimate',
        Icons.account_balance_wallet,
        () => Navigator.push(context, MaterialPageRoute(builder: (_) => BenefitsEstimatorScreen(api: api))),
      ),
      (
        'Consent OCR Document Scanner',
        'Extract income/category with 12-digit ID redaction & apply to profile',
        Icons.document_scanner,
        () => Navigator.push(context, MaterialPageRoute(builder: (_) => OcrDocumentScannerScreen(api: api))),
      ),
      (
        'Family Welfare Profiles',
        'Household member eligibility with explicit consent',
        Icons.family_restroom,
        () => Navigator.push(context, MaterialPageRoute(builder: (_) => FamilyWelfareScreen(api: api))),
      ),
      (
        'Education & Career Opportunities',
        'Scholarships, Skill India, NATS & NCS job portals',
        Icons.school,
        () => Navigator.push(context, MaterialPageRoute(builder: (_) => OpportunitiesScreen(api: api))),
      ),
      (
        'Citizen Grievances',
        'Report scheme discrepancies or office map corrections',
        Icons.report_problem_outlined,
        () => Navigator.push(context, MaterialPageRoute(builder: (_) => GrievancesScreen(api: api))),
      ),
      (
        'Security, Privacy & Assisted Mode',
        'Consents, active sessions, offline sync queue, JSON export & deletion',
        Icons.security,
        () => Navigator.push(context, MaterialPageRoute(builder: (_) => PrivacySecurityScreen(api: api))),
      ),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('GovAssist 2.0 Services')),
      body: ListView.separated(
        padding: const EdgeInsets.all(14),
        itemCount: tiles.length,
        separatorBuilder: (_, __) => const SizedBox(height: 8),
        itemBuilder: (_, i) {
          final item = tiles[i];
          return Card(
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: const Color(0xFFE8F0FE),
                child: Icon(item.$3, color: const Color(0xFF0B4F9C)),
              ),
              title: Text(item.$1, style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text(item.$2),
              trailing: const Icon(Icons.chevron_right),
              onTap: item.$4,
            ),
          );
        },
      ),
    );
  }
}

class ApplicationTrackerScreen extends StatefulWidget {
  final ApiSyncService api;
  const ApplicationTrackerScreen({super.key, required this.api});

  @override
  State<ApplicationTrackerScreen> createState() => _ApplicationTrackerScreenState();
}

class _ApplicationTrackerScreenState extends State<ApplicationTrackerScreen> {
  static const List<String> _statuses = [
    'NOT_STARTED',
    'IN_PROGRESS',
    'DOCUMENTS_READY',
    'SUBMITTED',
    'AWAITING_VERIFICATION',
    'COMPLETED',
    'REJECTED',
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Honest Application Tracker')),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: widget.api.fetchApplications(),
        builder: (context, snap) {
          if (snap.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          final items = snap.data ?? [];
          return ListView(
            padding: const EdgeInsets.all(14),
            children: [
              const Card(
                color: Color(0xFFEFF6FF),
                child: Padding(
                  padding: EdgeInsets.all(12),
                  child: Text(
                    'Statuses marked USER_SELF_REPORTED / OFFLINE_QUEUED reflect your personal checklist progress separately from OFFICIAL_API_SYNC.',
                    style: TextStyle(fontSize: 12),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              if (items.isEmpty)
                const Card(
                  child: Padding(
                    padding: EdgeInsets.all(16),
                    child: Text('No applications tracked yet. Open any eligible scheme guide to start tracking.'),
                  ),
                ),
              for (final j in items)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${j['scheme_name']}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                        const SizedBox(height: 4),
                        Text('Source: ${j['status_source']}', style: const TextStyle(fontSize: 12, color: Colors.black54)),
                        const SizedBox(height: 8),
                        DropdownButtonFormField<String>(
                          value: _statuses.contains(j['status']) ? '${j['status']}' : 'IN_PROGRESS',
                          decoration: const InputDecoration(labelText: 'Application Status', border: OutlineInputBorder()),
                          items: _statuses
                              .map((s) => DropdownMenuItem(value: s, child: Text(s.replaceAll('_', ' '))))
                              .toList(),
                          onChanged: (val) async {
                            if (val != null) {
                              await widget.api.updateApplicationStatus('${j['scheme_id']}', val);
                              if (mounted) setState(() {});
                            }
                          },
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}

class RagVoiceAssistantScreen extends StatefulWidget {
  final ApiSyncService api;
  const RagVoiceAssistantScreen({super.key, required this.api});

  @override
  State<RagVoiceAssistantScreen> createState() => _RagVoiceAssistantScreenState();
}

class _RagVoiceAssistantScreenState extends State<RagVoiceAssistantScreen> {
  final _ctrl = TextEditingController();
  final _tts = FlutterTts();
  final _speech = stt.SpeechToText();
  Map<String, dynamic>? _resp;
  bool _loading = false;
  bool _listening = false;

  Future<void> _ask([String? override]) async {
    final q = (override ?? _ctrl.text).trim();
    if (q.isEmpty) return;
    setState(() => _loading = true);
    final res = await widget.api.askWelfareRag(q);
    if (mounted) {
      setState(() {
        _resp = res;
        _loading = false;
      });
    }
  }

  Future<void> _listen() async {
    final ok = await _speech.initialize();
    if (!ok) return;
    setState(() => _listening = true);
    _speech.listen(
      localeId: widget.api.ttsLanguageTag,
      onResult: (r) {
        _ctrl.text = r.recognizedWords;
        if (r.finalResult) {
          setState(() => _listening = false);
          _ask(r.recognizedWords);
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final lang = widget.api.language;
    return Scaffold(
      appBar: AppBar(title: const Text('AI Welfare & Voice Assistant')),
      body: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Card(
            color: const Color(0xFFEFF6FF),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(AppLocalizations.t(lang, 'advisory'), style: const TextStyle(fontSize: 12)),
            ),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _ctrl,
            maxLines: 2,
            decoration: const InputDecoration(
              labelText: 'Ask about scheme eligibility, documents, or offices',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              FilledButton.icon(
                onPressed: _loading ? null : () => _ask(),
                icon: const Icon(Icons.send),
                label: Text(_loading ? 'Retrieving...' : 'Ask Verified AI'),
              ),
              OutlinedButton.icon(
                onPressed: _listening ? null : _listen,
                icon: const Icon(Icons.mic),
                label: Text(_listening ? 'Listening...' : 'Voice Query'),
              ),
              if (_resp != null)
                OutlinedButton.icon(
                  onPressed: () async {
                    await _tts.setLanguage(widget.api.ttsLanguageTag);
                    await _tts.speak('${_resp?['tts_speech_text'] ?? _resp?['answer'] ?? ''}');
                  },
                  icon: const Icon(Icons.volume_up),
                  label: Text(AppLocalizations.t(lang, 'read_aloud')),
                ),
            ],
          ),
          const SizedBox(height: 14),
          if (_resp != null)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (_resp?['grounded_in_verified_data'] == true) ? 'Grounded in Verified Records' : 'Official Confirmation Required',
                      style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF0B4F9C)),
                    ),
                    const SizedBox(height: 8),
                    Text('${_resp?['answer'] ?? ''}'),
                    const SizedBox(height: 8),
                    for (final c in (_resp?['citations'] as List<dynamic>? ?? []))
                      TextButton.icon(
                        icon: const Icon(Icons.open_in_new, size: 16),
                        label: Text('${c['scheme_name'] ?? c['title']} (${c['last_verified_date'] ?? 'Verify'})'),
                        onPressed: () => launchUrl(
                          Uri.parse('${c['official_source_url'] ?? c['url'] ?? 'https://www.myscheme.gov.in/'}'),
                          mode: LaunchMode.externalApplication,
                        ),
                      ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class BenefitsEstimatorScreen extends StatelessWidget {
  final ApiSyncService api;
  const BenefitsEstimatorScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Welfare Benefits Estimator')),
      body: FutureBuilder<Map<String, dynamic>>(
        future: api.computeBenefitsEstimate(),
        builder: (context, snap) {
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());
          final data = snap.data!;
          final items = (data['items'] as List<dynamic>? ?? []);
          return ListView(
            padding: const EdgeInsets.all(14),
            children: [
              Card(
                color: const Color(0xFFF0FDF4),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Estimated Annual Recurring: Rs ${data['estimated_annual_direct_inr']}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17)),
                      const SizedBox(height: 4),
                      Text('Estimated Milestone Support: Rs ${data['estimated_onetime_or_milestone_inr']}'),
                      const SizedBox(height: 4),
                      Text('Eligible Schemes: ${data['likely_eligible_count']}', style: const TextStyle(color: Color(0xFF065F46))),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              for (final item in items)
                Card(
                  child: ListTile(
                    title: Text('${item['scheme_name']}', style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${item['benefits_summary']}'),
                    trailing: Text(
                      (item['estimated_annual_inr'] ?? 0) > 0
                          ? 'Rs ${item['estimated_annual_inr']}/yr'
                          : (item['estimated_onetime_inr'] ?? 0) > 0
                              ? 'Rs ${item['estimated_onetime_inr']}'
                              : 'Subsidy',
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}

class OcrDocumentScannerScreen extends StatefulWidget {
  final ApiSyncService api;
  const OcrDocumentScannerScreen({super.key, required this.api});

  @override
  State<OcrDocumentScannerScreen> createState() => _OcrDocumentScannerScreenState();
}

class _OcrDocumentScannerScreenState extends State<OcrDocumentScannerScreen> {
  final _textCtrl = TextEditingController();
  String _docType = 'INCOME_CERTIFICATE';
  bool _consent = false;
  String _banner = '';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Consent OCR Scanner')),
      body: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          const Card(
            color: Color(0xFFF0FDF4),
            child: Padding(
              padding: EdgeInsets.all(12),
              child: Text('12-digit Aadhaar-like numbers and bank/IFSC strings are automatically scrubbed before saving.'),
            ),
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            value: _docType,
            decoration: const InputDecoration(labelText: 'Document Type', border: OutlineInputBorder()),
            items: const [
              DropdownMenuItem(value: 'INCOME_CERTIFICATE', child: Text('Income Certificate')),
              DropdownMenuItem(value: 'CASTE_CERTIFICATE', child: Text('Caste / Category Certificate')),
              DropdownMenuItem(value: 'RATION_CARD', child: Text('Ration / BPL Card')),
              DropdownMenuItem(value: 'BONAFIDE_STUDENT', child: Text('Student Bonafide / ID')),
            ],
            onChanged: (v) => setState(() => _docType = v ?? _docType),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _textCtrl,
            maxLines: 4,
            decoration: const InputDecoration(labelText: 'Paste recognized certificate OCR text', border: OutlineInputBorder()),
          ),
          SwitchListTile(
            title: const Text('Explicit citizen consent for OCR extraction'),
            value: _consent,
            onChanged: (v) => setState(() => _consent = v),
          ),
          FilledButton.icon(
            icon: const Icon(Icons.document_scanner),
            label: const Text('Scan & Redact PII'),
            onPressed: () async {
              if (!_consent || _textCtrl.text.trim().isEmpty) return;
              final doc = await widget.api.scanDocumentOcr(_docType, 'mobile_ocr.txt', _textCtrl.text.trim(), _consent);
              final updates = (doc['suggested_profile_updates'] as Map?)?.cast<String, dynamic>() ?? {};
              if (updates.isNotEmpty) {
                final cur = await widget.api.fetchProfile();
                await widget.api.saveProfile({...cur, ...updates});
              }
              _textCtrl.clear();
              setState(() => _banner = 'Redacted ${doc['pii_redacted_count'] ?? 0} sensitive ID/bank patterns & updated profile hints.');
            },
          ),
          if (_banner.isNotEmpty) ...[const SizedBox(height: 8), Text(_banner, style: const TextStyle(color: Colors.green))],
          const SizedBox(height: 14),
          FutureBuilder<List<Map<String, dynamic>>>(
            future: widget.api.fetchScannedDocuments(),
            builder: (context, snap) {
              final list = snap.data ?? [];
              return Column(
                children: list
                    .map((d) => Card(
                          child: ListTile(
                            title: Text('${d['doc_type']}'),
                            subtitle: Text('${d['sanitized_preview'] ?? d['redacted_preview'] ?? d['redacted_summary'] ?? ''}'),
                            trailing: IconButton(
                              icon: const Icon(Icons.delete_outline, color: Colors.red),
                              onPressed: () async {
                                await widget.api.deleteScannedDocument('${d['id']}');
                                setState(() {});
                              },
                            ),
                          ),
                        ))
                    .toList(),
              );
            },
          ),
        ],
      ),
    );
  }
}

class FamilyWelfareScreen extends StatefulWidget {
  final ApiSyncService api;
  const FamilyWelfareScreen({super.key, required this.api});

  @override
  State<FamilyWelfareScreen> createState() => _FamilyWelfareScreenState();
}

class _FamilyWelfareScreenState extends State<FamilyWelfareScreen> {
  final _nameCtrl = TextEditingController();
  final _ageCtrl = TextEditingController(text: '45');
  String _rel = 'PARENT';
  bool _consent = false;
  List<Map<String, dynamic>>? _selectedRecs;
  String _selectedName = '';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Family Welfare Profiles')),
      body: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Member Full Name / Label', border: OutlineInputBorder())),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  value: _rel,
                  decoration: const InputDecoration(labelText: 'Relation', border: OutlineInputBorder()),
                  items: ['PARENT', 'SPOUSE', 'CHILD', 'DEPENDENT'].map((r) => DropdownMenuItem(value: r, child: Text(r))).toList(),
                  onChanged: (v) => setState(() => _rel = v ?? _rel),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(child: TextField(controller: _ageCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Age', border: OutlineInputBorder()))),
            ],
          ),
          SwitchListTile(
            title: const Text('Family member consent confirmed'),
            value: _consent,
            onChanged: (v) => setState(() => _consent = v),
          ),
          FilledButton(
            onPressed: () async {
              if (!_consent || _nameCtrl.text.trim().isEmpty) return;
              await widget.api.addFamilyMember({
                'full_name': _nameCtrl.text.trim(),
                'relation': _rel,
                'age': int.tryParse(_ageCtrl.text),
                'consent_granted': true,
              });
              _nameCtrl.clear();
              setState(() {});
            },
            child: const Text('Add Household Member'),
          ),
          const SizedBox(height: 12),
          FutureBuilder<List<Map<String, dynamic>>>(
            future: widget.api.fetchFamilyMembers(),
            builder: (context, snap) {
              final list = snap.data ?? [];
              return Column(
                children: list
                    .map((m) => Card(
                          child: ListTile(
                            title: Text('${m['full_name'] ?? m['member_label']} (${m['relation'] ?? m['relationship']})'),
                            subtitle: Text('Age: ${m['age'] ?? 'N/A'} · Tap star to evaluate schemes'),
                            trailing: Wrap(
                              spacing: 4,
                              children: [
                                IconButton(
                                  icon: const Icon(Icons.auto_awesome, color: Color(0xFF0B4F9C)),
                                  onPressed: () async {
                                    final recs = await widget.api.fetchFamilyMemberRecommendations('${m['id']}');
                                    setState(() {
                                      _selectedName = '${m['full_name'] ?? m['member_label']}';
                                      _selectedRecs = recs;
                                    });
                                  },
                                ),
                                IconButton(
                                  icon: const Icon(Icons.delete_outline, color: Colors.red),
                                  onPressed: () async {
                                    await widget.api.deleteFamilyMember('${m['id']}');
                                    setState(() {});
                                  },
                                ),
                              ],
                            ),
                          ),
                        ))
                    .toList(),
              );
            },
          ),
          if (_selectedRecs != null) ...[
            const SizedBox(height: 12),
            Text('Eligible Schemes for $_selectedName', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
            for (final r in _selectedRecs!)
              Card(
                child: ListTile(
                  title: Text('${r['scheme_name']}'),
                  trailing: Chip(label: Text('${r['eligibility_status']}')),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class OpportunitiesScreen extends StatelessWidget {
  final ApiSyncService api;
  const OpportunitiesScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Education & Career Finder')),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: api.fetchOpportunities(),
        builder: (context, snap) {
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());
          final list = snap.data ?? [];
          return ListView(
            padding: const EdgeInsets.all(14),
            children: list
                .map((o) => Card(
                      child: ListTile(
                        title: Text('${o['title']}', style: const TextStyle(fontWeight: FontWeight.bold)),
                        subtitle: Text('${o['provider_name'] ?? o['provider']} · ${o['stipend_or_grant'] ?? o['benefits_or_stipend']}'),
                        trailing: const Icon(Icons.open_in_new),
                        onTap: () => launchUrl(
                          Uri.parse('${o['official_portal_url'] ?? o['official_url'] ?? 'https://scholarships.gov.in/'}'),
                          mode: LaunchMode.externalApplication,
                        ),
                      ),
                    ))
                .toList(),
          );
        },
      ),
    );
  }
}

class GrievancesScreen extends StatefulWidget {
  final ApiSyncService api;
  const GrievancesScreen({super.key, required this.api});

  @override
  State<GrievancesScreen> createState() => _GrievancesScreenState();
}

class _GrievancesScreenState extends State<GrievancesScreen> {
  final _subj = TextEditingController();
  final _desc = TextEditingController();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Citizen Grievances')),
      body: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          TextField(controller: _subj, decoration: const InputDecoration(labelText: 'Subject (4+ chars)', border: OutlineInputBorder())),
          const SizedBox(height: 8),
          TextField(controller: _desc, maxLines: 3, decoration: const InputDecoration(labelText: 'Describe issue (10+ chars)', border: OutlineInputBorder())),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: () async {
              if (_subj.text.trim().length < 4 || _desc.text.trim().length < 10) return;
              await widget.api.submitGrievance('ELIGIBILITY_DISPUTE', _subj.text.trim(), _desc.text.trim());
              _subj.clear();
              _desc.clear();
              setState(() {});
            },
            child: const Text('Submit Grievance'),
          ),
          const SizedBox(height: 12),
          FutureBuilder<List<Map<String, dynamic>>>(
            future: widget.api.fetchGrievances(),
            builder: (context, snap) {
              final list = snap.data ?? [];
              return Column(
                children: list
                    .map((g) => Card(
                          child: ListTile(
                            title: Text('${g['subject']}'),
                            subtitle: Text('${g['description']}'),
                            trailing: Chip(label: Text('${g['status']}')),
                          ),
                        ))
                    .toList(),
              );
            },
          ),
        ],
      ),
    );
  }
}

class PrivacySecurityScreen extends StatefulWidget {
  final ApiSyncService api;
  const PrivacySecurityScreen({super.key, required this.api});

  @override
  State<PrivacySecurityScreen> createState() => _PrivacySecurityScreenState();
}

class _PrivacySecurityScreenState extends State<PrivacySecurityScreen> {
  String _msg = '';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Security & Privacy Centre')),
      body: FutureBuilder<Map<String, dynamic>>(
        future: widget.api.fetchPrivacyOverview(),
        builder: (context, snap) {
          final consents = (snap.data?['consents'] as List<dynamic>? ?? []);
          final sessions = (snap.data?['sessions'] as List<dynamic>? ?? []);
          return ListView(
            padding: const EdgeInsets.all(14),
            children: [
              SwitchListTile(
                title: const Text('Accessible Assisted Application Mode (High Contrast + Large Text)'),
                value: widget.api.accessibleMode,
                onChanged: (v) async {
                  await widget.api.setAccessibleMode(v);
                  setState(() {});
                },
              ),
              Card(
                child: ListTile(
                  leading: const Icon(Icons.sync),
                  title: Text('Pending Offline Sync Queue: ${widget.api.pendingOfflineCount}'),
                  subtitle: const Text('Conflict-aware sync reconciles safely with server timestamps'),
                  trailing: TextButton(
                    onPressed: () async {
                      final res = await widget.api.flushOfflineQueue();
                      setState(() => _msg = 'Reconciled ${res['flushed']} pending updates (${res['conflicts']} conflicts).');
                    },
                    child: const Text('Sync Now'),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              const Text('DPDP Privacy Consent Toggles', style: TextStyle(fontWeight: FontWeight.bold)),
              for (final c in consents)
                SwitchListTile(
                  title: Text('${c['consent_type']}'.replaceAll('_', ' ')),
                  value: c['granted'] == true,
                  onChanged: (v) async {
                    await widget.api.updatePrivacyConsent('${c['consent_type']}', v);
                    setState(() => _msg = 'Updated ${c['consent_type']}.');
                  },
                ),
              Text('Active Server Sessions: ${sessions.length}', style: const TextStyle(fontSize: 12, color: Colors.black54)),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                icon: const Icon(Icons.download),
                label: const Text('Inspect Personal Privacy JSON Export'),
                onPressed: () async {
                  final data = await widget.api.exportPrivacyData();
                  if (!context.mounted) return;
                  showDialog(
                    context: context,
                    builder: (_) => AlertDialog(
                      title: const Text('Privacy Data Export'),
                      content: SingleChildScrollView(child: SelectableText(data.toString())),
                      actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close'))],
                    ),
                  );
                },
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                icon: const Icon(Icons.delete_forever, color: Colors.red),
                label: const Text('Delete Account & Stored Data', style: TextStyle(color: Colors.red)),
                onPressed: () async {
                  await widget.api.deleteMyAccount();
                  if (context.mounted) {
                    Navigator.of(context).pushAndRemoveUntil(
                      MaterialPageRoute(builder: (_) => AuthScreen(api: widget.api)),
                      (_) => false,
                    );
                  }
                },
              ),
              if (_msg.isNotEmpty) ...[const SizedBox(height: 10), Text(_msg, style: const TextStyle(color: Color(0xFF0B4F9C)))],
            ],
          );
        },
      ),
    );
  }
}
