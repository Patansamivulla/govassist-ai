import 'package:flutter/material.dart';
import '../data/verified_catalog.dart';
import '../l10n/app_localizations.dart';
import '../models/models.dart';
import '../services/api_sync_service.dart';
import 'home_and_tabs.dart';

class SplashScreen extends StatefulWidget {
  final ApiSyncService api;
  const SplashScreen({super.key, required this.api});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      Future.delayed(const Duration(milliseconds: 100), () {
        if (!mounted) return;
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(
            builder: (_) => widget.api.isLoggedIn
                ? HomeDashboardShell(api: widget.api)
                : AuthScreen(api: widget.api),
          ),
        );
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: Color(0xFF0B4F9C),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.account_balance, size: 76, color: Colors.white),
            SizedBox(height: 16),
            Text('GovAssist AI', style: TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.bold)),
            SizedBox(height: 8),
            Text('All 28 States & 8 UTs Welfare Guidance', style: TextStyle(color: Colors.white70, fontSize: 14)),
          ],
        ),
      ),
    );
  }
}

class AuthScreen extends StatefulWidget {
  final ApiSyncService api;
  const AuthScreen({super.key, required this.api});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  bool _isLogin = true;
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _loading = false;
  String? _error;

  Future<void> _submit() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final err = _isLogin
        ? await widget.api.login(_emailCtrl.text.trim(), _passCtrl.text)
        : await widget.api.register(_nameCtrl.text.trim(), _emailCtrl.text.trim(), _passCtrl.text);
    if (!mounted) return;
    setState(() => _loading = false);
    if (err == null) {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => HomeDashboardShell(api: widget.api)),
      );
    } else {
      setState(() => _error = err);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFF0B4F9C), Color(0xFFF4F7FB)],
            stops: [0.28, 0.28],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(20),
              child: Card(
                elevation: 4,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                child: Padding(
                  padding: const EdgeInsets.all(22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.account_balance, color: Color(0xFF0B4F9C), size: 32),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(AppLocalizations.t(widget.api.language, 'title'), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: Color(0xFF0B4F9C))),
                                Text(AppLocalizations.t(widget.api.language, 'platform_subtitle'), style: const TextStyle(fontSize: 12, color: Colors.black54)),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      SegmentedButton<bool>(
                        segments: [
                          ButtonSegment(value: true, label: Text(AppLocalizations.t(widget.api.language, 'login')), icon: const Icon(Icons.login)),
                          ButtonSegment(value: false, label: Text(AppLocalizations.t(widget.api.language, 'signup')), icon: const Icon(Icons.person_add)),
                        ],
                        selected: {_isLogin},
                        onSelectionChanged: (s) => setState(() {
                          _isLogin = s.first;
                          _error = null;
                        }),
                      ),
                      const SizedBox(height: 16),
                      if (_error != null)
                        Container(
                          margin: const EdgeInsets.only(bottom: 12),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(color: Colors.red.shade50, borderRadius: BorderRadius.circular(8)),
                          child: Text(_error!, style: TextStyle(color: Colors.red.shade800, fontSize: 13)),
                        ),
                      if (!_isLogin)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: TextField(
                            controller: _nameCtrl,
                            decoration: InputDecoration(
                              labelText: AppLocalizations.t(widget.api.language, 'full_name'),
                              prefixIcon: const Icon(Icons.person_outline),
                              border: const OutlineInputBorder(),
                            ),
                          ),
                        ),
                      TextField(
                        controller: _emailCtrl,
                        keyboardType: TextInputType.emailAddress,
                        decoration: InputDecoration(
                          labelText: AppLocalizations.t(widget.api.language, 'email'),
                          prefixIcon: const Icon(Icons.email_outlined),
                          border: const OutlineInputBorder(),
                        ),
                      ),
                      const SizedBox(height: 12),
                      TextField(
                        controller: _passCtrl,
                        obscureText: true,
                        decoration: InputDecoration(
                          labelText: AppLocalizations.t(widget.api.language, 'password'),
                          prefixIcon: const Icon(Icons.lock_outline),
                          border: const OutlineInputBorder(),
                        ),
                      ),
                      const SizedBox(height: 12),
                      DropdownButtonFormField<String>(
                        isExpanded: true,
                        decoration: InputDecoration(
                          labelText: AppLocalizations.t(widget.api.language, 'preferred_language'),
                          prefixIcon: const Icon(Icons.translate),
                          border: const OutlineInputBorder(),
                        ),
                        value: AppLocalizations.languageLabels.containsKey(widget.api.language) ? widget.api.language : 'en',
                        items: AppLocalizations.languageLabels.entries
                            .map((e) => DropdownMenuItem(value: e.key, child: Text(e.value, overflow: TextOverflow.ellipsis)))
                            .toList(),
                        onChanged: (v) async {
                          if (v != null) {
                            await widget.api.setLanguage(v);
                            setState(() {});
                          }
                        },
                      ),
                      const SizedBox(height: 18),
                      FilledButton(
                        style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 14)),
                        onPressed: _loading ? null : _submit,
                        child: Text(
                          _loading
                              ? 'Please wait...'
                              : (_isLogin
                                  ? AppLocalizations.t(widget.api.language, 'sign_in_btn')
                                  : AppLocalizations.t(widget.api.language, 'register_btn')),
                        ),
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Privacy Notice: Aadhaar numbers and bank credentials are never required during registration.',
                        style: TextStyle(fontSize: 11, color: Colors.black54),
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class ProfileSetupScreen extends StatefulWidget {
  final ApiSyncService api;
  const ProfileSetupScreen({super.key, required this.api});

  @override
  State<ProfileSetupScreen> createState() => _ProfileSetupScreenState();
}

class _ProfileSetupScreenState extends State<ProfileSetupScreen> {
  final _nameCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _ageCtrl = TextEditingController();
  final _incomeCtrl = TextEditingController();
  final _occCtrl = TextEditingController();
  final _eduCtrl = TextEditingController();
  final _familyCtrl = TextEditingController();
  String _residence = 'RURAL';
  String _gender = 'MALE';
  String _socialCategory = 'GENERAL';
  String? _selectedStateId;
  String? _selectedDistrict;
  bool _isFarmer = false;
  bool _isBpl = false;
  bool _isStudent = false;
  bool _isArtisan = false;
  bool _hasDisability = false;
  bool _ownsPucca = false;
  bool _isPregnant = false;
  bool _loaded = false;

  @override
  void initState() {
    super.initState();
    _loadExisting();
  }

  Future<void> _loadExisting() async {
    final p = await widget.api.fetchProfile();
    if (!mounted) return;
    setState(() {
      _nameCtrl.text = (widget.api.userName ?? '').toString();
      _selectedStateId = p['state_ut_id'] as String?;
      _selectedDistrict = p['district_id'] as String?;
      _cityCtrl.text = (p['city_village'] ?? '').toString();
      _residence = (p['residence_type'] ?? 'RURAL').toString();
      if (p['age'] != null) _ageCtrl.text = p['age'].toString();
      _gender = (p['gender'] ?? 'MALE').toString();
      if (p['annual_income'] != null) _incomeCtrl.text = p['annual_income'].toString();
      _occCtrl.text = (p['occupation'] ?? '').toString();
      _eduCtrl.text = (p['education_level'] ?? '').toString();
      if (p['family_size'] != null) _familyCtrl.text = p['family_size'].toString();
      _socialCategory = (p['social_category'] ?? 'GENERAL').toString();
      _isBpl = p['is_bpl'] == true;
      _isFarmer = p['is_farmer'] == true;
      _isStudent = p['is_student'] == true;
      _isArtisan = p['is_artisan'] == true;
      _hasDisability = p['has_disability'] == true;
      _ownsPucca = p['owns_pucca_house'] == true;
      _isPregnant = p['is_pregnant_or_lactating'] == true;
      _loaded = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    final lang = widget.api.language;
    final districts = _selectedStateId != null ? (VerifiedCatalog.sampleDistrictsByState[_selectedStateId!] ?? []) : <String>[];

    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.t(lang, 'edit_profile'))),
      body: !_loaded
          ? const Center(child: CircularProgressIndicator())
          : FutureBuilder<List<StateUTModel>>(
              future: widget.api.fetchStatesUTs(),
              builder: (context, snapshot) {
                final states = snapshot.data ?? VerifiedCatalog.all36StatesUTs;
                final displayName = _nameCtrl.text.trim().isNotEmpty
                    ? _nameCtrl.text.trim()
                    : (widget.api.userName ?? 'Citizen');
                final displayEmail = widget.api.userEmail ?? 'Not signed in';
                final stateName = states.where((s) => s.id == _selectedStateId).map((s) => s.name).firstOrNull;
                final detailsLine = [
                  if (stateName != null) stateName,
                  if (_selectedDistrict != null) _selectedDistrict!,
                  if (_cityCtrl.text.trim().isNotEmpty) _cityCtrl.text.trim(),
                  if (_ageCtrl.text.trim().isNotEmpty) '${AppLocalizations.t(lang, 'age')}: ${_ageCtrl.text.trim()}',
                  if (_incomeCtrl.text.trim().isNotEmpty) '${AppLocalizations.t(lang, 'annual_income')}: Rs. ${_incomeCtrl.text.trim()}',
                  _socialCategory,
                  if (_occCtrl.text.trim().isNotEmpty) _occCtrl.text.trim(),
                  if (_eduCtrl.text.trim().isNotEmpty) _eduCtrl.text.trim(),
                ].join(' · ');

                return ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      color: const Color(0xFF0B4F9C),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            CircleAvatar(
                              radius: 24,
                              backgroundColor: Colors.white,
                              child: Text(
                                displayName.isNotEmpty ? displayName[0].toUpperCase() : 'C',
                                style: const TextStyle(color: Color(0xFF0B4F9C), fontWeight: FontWeight.bold, fontSize: 20),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(displayName, style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.bold)),
                                  Text(displayEmail, style: const TextStyle(color: Colors.white70, fontSize: 12)),
                                  if (detailsLine.isNotEmpty) ...[
                                    const SizedBox(height: 6),
                                    Text(detailsLine, style: const TextStyle(color: Colors.white, fontSize: 12)),
                                  ],
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      color: Colors.blue.shade50,
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Text(
                          AppLocalizations.t(lang, 'profile_privacy'),
                          style: const TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _nameCtrl,
                      decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'full_name'), border: const OutlineInputBorder()),
                      onChanged: (_) => setState(() {}),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      isExpanded: true,
                      decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'state_ut'), border: const OutlineInputBorder()),
                      value: states.any((s) => s.id == _selectedStateId) ? _selectedStateId : null,
                      items: states.map((s) => DropdownMenuItem(value: s.id, child: Text('${s.name} (${s.jurisdictionType})', overflow: TextOverflow.ellipsis))).toList(),
                      onChanged: (v) => setState(() {
                        _selectedStateId = v;
                        _selectedDistrict = null;
                      }),
                    ),
                    const SizedBox(height: 12),
                    if (districts.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: DropdownButtonFormField<String>(
                          isExpanded: true,
                          decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'district'), border: const OutlineInputBorder()),
                          value: districts.contains(_selectedDistrict) ? _selectedDistrict : null,
                          items: districts.map((d) => DropdownMenuItem(value: d, child: Text(d, overflow: TextOverflow.ellipsis))).toList(),
                          onChanged: (v) => setState(() => _selectedDistrict = v),
                        ),
                      ),
                    TextField(
                      controller: _cityCtrl,
                      decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'city_village'), border: const OutlineInputBorder()),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      isExpanded: true,
                      decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'rural_urban'), border: const OutlineInputBorder()),
                      value: _residence,
                      items: [
                        DropdownMenuItem(value: 'RURAL', child: Text(AppLocalizations.t(lang, 'rural'), overflow: TextOverflow.ellipsis)),
                        DropdownMenuItem(value: 'URBAN', child: Text(AppLocalizations.t(lang, 'urban'), overflow: TextOverflow.ellipsis)),
                      ],
                      onChanged: (v) => setState(() => _residence = v!),
                    ),
                    const SizedBox(height: 12),
                    TextField(controller: _ageCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'age'), border: const OutlineInputBorder())),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      isExpanded: true,
                      decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'gender'), border: const OutlineInputBorder()),
                      value: _gender,
                      items: [
                        DropdownMenuItem(value: 'MALE', child: Text(AppLocalizations.t(lang, 'male'), overflow: TextOverflow.ellipsis)),
                        DropdownMenuItem(value: 'FEMALE', child: Text(AppLocalizations.t(lang, 'female'), overflow: TextOverflow.ellipsis)),
                        DropdownMenuItem(value: 'OTHER', child: Text(AppLocalizations.t(lang, 'other'), overflow: TextOverflow.ellipsis)),
                      ],
                      onChanged: (v) => setState(() => _gender = v!),
                    ),
                    const SizedBox(height: 12),
                    TextField(controller: _incomeCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'annual_income'), border: const OutlineInputBorder())),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      isExpanded: true,
                      decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'social_category'), border: const OutlineInputBorder()),
                      value: _socialCategory,
                      items: const ['GENERAL', 'OBC', 'SC', 'ST', 'EWS', 'MINORITY']
                          .map((c) => DropdownMenuItem(value: c, child: Text(c, overflow: TextOverflow.ellipsis)))
                          .toList(),
                      onChanged: (v) => setState(() => _socialCategory = v!),
                    ),
                    const SizedBox(height: 12),
                    TextField(controller: _occCtrl, decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'occupation'), border: const OutlineInputBorder())),
                    const SizedBox(height: 12),
                    TextField(controller: _eduCtrl, decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'education'), border: const OutlineInputBorder())),
                    const SizedBox(height: 12),
                    TextField(controller: _familyCtrl, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: AppLocalizations.t(lang, 'family_size'), border: const OutlineInputBorder())),
                    const SizedBox(height: 8),
                    SwitchListTile(title: Text(AppLocalizations.t(lang, 'chk_bpl')), value: _isBpl, onChanged: (v) => setState(() => _isBpl = v)),
                    SwitchListTile(title: Text(AppLocalizations.t(lang, 'chk_farmer')), value: _isFarmer, onChanged: (v) => setState(() => _isFarmer = v)),
                    SwitchListTile(title: Text(AppLocalizations.t(lang, 'chk_student')), value: _isStudent, onChanged: (v) => setState(() => _isStudent = v)),
                    SwitchListTile(title: Text(AppLocalizations.t(lang, 'chk_artisan')), value: _isArtisan, onChanged: (v) => setState(() => _isArtisan = v)),
                    SwitchListTile(title: Text(AppLocalizations.t(lang, 'chk_disability')), value: _hasDisability, onChanged: (v) => setState(() => _hasDisability = v)),
                    SwitchListTile(title: Text(AppLocalizations.t(lang, 'chk_pucca')), value: _ownsPucca, onChanged: (v) => setState(() => _ownsPucca = v)),
                    SwitchListTile(title: Text(AppLocalizations.t(lang, 'chk_pregnant')), value: _isPregnant, onChanged: (v) => setState(() => _isPregnant = v)),
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      icon: const Icon(Icons.check_circle_outline),
                      label: Text(AppLocalizations.t(lang, 'save_profile')),
                      onPressed: () async {
                        await widget.api.saveProfile({
                          'state_ut_id': _selectedStateId,
                          'district_id': _selectedDistrict,
                          'city_village': _cityCtrl.text.trim(),
                          'residence_type': _residence,
                          'age': int.tryParse(_ageCtrl.text),
                          'gender': _gender,
                          'annual_income': double.tryParse(_incomeCtrl.text),
                          'occupation': _occCtrl.text.trim(),
                          'education_level': _eduCtrl.text.trim(),
                          'family_size': int.tryParse(_familyCtrl.text),
                          'social_category': _socialCategory,
                          'is_bpl': _isBpl,
                          'is_farmer': _isFarmer,
                          'is_student': _isStudent,
                          'is_artisan': _isArtisan,
                          'has_disability': _hasDisability,
                          'owns_pucca_house': _ownsPucca,
                          'is_pregnant_or_lactating': _isPregnant,
                          'preferred_language': widget.api.language,
                        }, fullName: _nameCtrl.text.trim());
                        if (mounted) {
                          if (Navigator.of(context).canPop()) {
                            Navigator.of(context).pop(true);
                          } else {
                            Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => HomeDashboardShell(api: widget.api)));
                          }
                        }
                      },
                    ),
                  ],
                );
              },
            ),
    );
  }
}
