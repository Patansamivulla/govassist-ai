import 'dart:convert';
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:url_launcher/url_launcher.dart';
import '../data/verified_catalog.dart';
import '../l10n/app_localizations.dart';
import '../models/models.dart';

class _NearbyMatch {
  final String name;
  final String address;
  final String officeType;
  final double lat;
  final double lng;
  final double distanceKm;

  _NearbyMatch({
    required this.name,
    required this.address,
    required this.officeType,
    required this.lat,
    required this.lng,
    required this.distanceKm,
  });
}

class OfficeMapScreen extends StatefulWidget {
  final List<OfficeModel> offices;
  final String language;
  const OfficeMapScreen({super.key, required this.offices, this.language = 'en'});

  @override
  State<OfficeMapScreen> createState() => _OfficeMapScreenState();
}

class _OfficeMapScreenState extends State<OfficeMapScreen> {
  Position? _position;
  final _manualCtrl = TextEditingController();
  String _statusText = '';
  bool _searching = false;
  List<_NearbyMatch> _nearby = [];

  double _haversineKm(double lat1, double lon1, double lat2, double lon2) {
    const r = 6371.0;
    double toRad(double d) => d * pi / 180.0;
    final dLat = toRad(lat2 - lat1);
    final dLon = toRad(lon2 - lon1);
    final a = pow(sin(dLat / 2), 2) + cos(toRad(lat1)) * cos(toRad(lat2)) * pow(sin(dLon / 2), 2);
    return double.parse((2 * r * atan2(sqrt(a), sqrt(1 - a))).toStringAsFixed(2));
  }

  String? _inferStateIdFromText(String text) {
    final norm = text.trim().toLowerCase();
    if (norm.isEmpty) return null;
    for (final st in VerifiedCatalog.all36StatesUTs) {
      if (norm.contains(st.name.toLowerCase())) return st.id;
    }
    for (final entry in VerifiedCatalog.sampleDistrictsByState.entries) {
      for (final d in entry.value) {
        if (norm.contains(d.toLowerCase())) return entry.key;
      }
    }
    return null;
  }

  List<OfficeModel> get _filteredOffices {
    final detectedState = _inferStateIdFromText(_manualCtrl.text);
    final isStateOnly = widget.offices.isNotEmpty && widget.offices.every((o) => o.jurisdictionLevel != 'CENTRAL');
    return widget.offices.where((o) {
      if (o.jurisdictionLevel == 'CENTRAL') return true;
      if (detectedState != null) return o.stateUtId == detectedState;
      return isStateOnly;
    }).toList();
  }

  Future<void> _requestLocation() async {
    setState(() => _statusText = 'Detecting your current location...');
    LocationPermission perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) {
      perm = await Geolocator.requestPermission();
    }
    if (perm == LocationPermission.whileInUse || perm == LocationPermission.always) {
      final pos = await Geolocator.getCurrentPosition();
      if (!mounted) return;
      setState(() => _position = pos);
      await _reverseGeocodeAndFindNearby(pos.latitude, pos.longitude);
    } else {
      if (mounted) setState(() => _statusText = 'Location permission denied. Enter your city, district, or state manually.');
    }
  }

  Future<void> _reverseGeocodeAndFindNearby(double lat, double lng) async {
    setState(() => _searching = true);
    try {
      final revResp = await http
          .get(Uri.parse('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=$lat&lon=$lng&zoom=14&accept-language=en'))
          .timeout(const Duration(seconds: 5));
      if (revResp.statusCode == 200) {
        final data = jsonDecode(revResp.body);
        final addr = (data['address'] as Map?) ?? {};
        final parts = [
          addr['city'] ?? addr['town'] ?? addr['village'] ?? addr['suburb'],
          addr['state_district'] ?? addr['county'],
          addr['state'],
        ].where((e) => e != null && e.toString().isNotEmpty).map((e) => e.toString()).toSet().toList();
        if (parts.isNotEmpty && mounted) {
          _manualCtrl.text = parts.join(', ');
          _statusText = 'Detected Location: ${_manualCtrl.text}';
        }
      }

      final dLat = 0.16;
      final dLon = 0.18;
      final viewbox = '${(lng - dLon).toStringAsFixed(4)},${(lat + dLat).toStringAsFixed(4)},${(lng + dLon).toStringAsFixed(4)},${(lat - dLat).toStringAsFixed(4)}';
      final matches = <_NearbyMatch>[];
      for (final spec in [('[townhall]', 'Municipal / Taluk Office'), ('[post_office]', 'India Post / Citizen Centre')]) {
        final uri = Uri.parse(
          'https://nominatim.openstreetmap.org/search?format=jsonv2&bounded=1&limit=3&viewbox=${Uri.encodeComponent(viewbox)}&q=${Uri.encodeComponent(spec.$1)}',
        );
        final res = await http.get(uri).timeout(const Duration(seconds: 5));
        if (res.statusCode == 200) {
          final items = jsonDecode(res.body) as List;
          for (final item in items) {
            final pLat = double.tryParse(item['lat']?.toString() ?? '');
            final pLng = double.tryParse(item['lon']?.toString() ?? '');
            final name = (item['name'] ?? item['display_name']?.toString().split(',').first ?? '').toString();
            if (pLat == null || pLng == null || name.isEmpty) continue;
            matches.add(_NearbyMatch(
              name: name,
              address: (item['display_name'] ?? 'OpenStreetMap directory').toString(),
              officeType: spec.$2,
              lat: pLat,
              lng: pLng,
              distanceKm: _haversineKm(lat, lng, pLat, pLng),
            ));
          }
        }
      }
      matches.sort((a, b) => a.distanceKm.compareTo(b.distanceKm));
      if (mounted) setState(() => _nearby = matches.take(5).toList());
    } catch (_) {
      if (mounted && _statusText.isEmpty) {
        _statusText = 'GPS (${lat.toStringAsFixed(4)}, ${lng.toStringAsFixed(4)}) ready for Google Maps search.';
      }
    } finally {
      if (mounted) setState(() => _searching = false);
    }
  }

  Future<void> _searchManualText() async {
    final q = _manualCtrl.text.trim();
    if (q.isEmpty) return;
    setState(() {
      _searching = true;
      _statusText = 'Searching nearest offices around "$q"...';
    });
    try {
      final resp = await http
          .get(Uri.parse('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=1&q=${Uri.encodeComponent(q)}'))
          .timeout(const Duration(seconds: 5));
      if (resp.statusCode == 200) {
        final items = jsonDecode(resp.body) as List;
        if (items.isNotEmpty) {
          final lat = double.parse(items[0]['lat'].toString());
          final lng = double.parse(items[0]['lon'].toString());
          await _reverseGeocodeAndFindNearby(lat, lng);
          return;
        }
      }
    } catch (_) {}
    if (mounted) setState(() => _searching = false);
  }

  Future<void> _openGoogleMapsDirections(OfficeModel office) async {
    final anchor = _manualCtrl.text.trim().isNotEmpty
        ? _manualCtrl.text.trim()
        : (_position != null ? '${_position!.latitude},${_position!.longitude}' : 'India');
    final dest = (office.latitude != null && office.longitude != null)
        ? '${office.latitude},${office.longitude}'
        : Uri.encodeComponent('${office.officeType} near $anchor');
    final origin = _position != null
        ? '&origin=${_position!.latitude},${_position!.longitude}'
        : (_manualCtrl.text.trim().isNotEmpty ? '&origin=${Uri.encodeComponent(_manualCtrl.text.trim())}' : '');
    final uri = Uri.parse('https://www.google.com/maps/dir/?api=1&destination=$dest$origin');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> _openGoogleMapsNearbySearch(OfficeModel office) async {
    final anchor = _manualCtrl.text.trim().isNotEmpty
        ? _manualCtrl.text.trim()
        : (_position != null ? '${_position!.latitude},${_position!.longitude}' : 'India');
    final query = Uri.encodeComponent('${office.officeType} near $anchor');
    final uri = Uri.parse('https://www.google.com/maps/search/?api=1&query=$query');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final offices = _filteredOffices;

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        TextField(
          controller: _manualCtrl,
          decoration: InputDecoration(
            labelText: AppLocalizations.t(widget.language, 'your_location'),
            border: const OutlineInputBorder(),
          ),
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                icon: const Icon(Icons.search),
                label: Text(AppLocalizations.t(widget.language, 'find_nearest'), overflow: TextOverflow.ellipsis),
                onPressed: _searching ? null : _searchManualText,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: FilledButton.icon(
                icon: const Icon(Icons.my_location),
                label: Text(AppLocalizations.t(widget.language, 'use_my_location'), overflow: TextOverflow.ellipsis),
                onPressed: _searching ? null : _requestLocation,
              ),
            ),
          ],
        ),
        if (_statusText.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Card(
              color: Colors.blue.shade50,
              child: Padding(padding: const EdgeInsets.all(10), child: Text(_statusText, style: const TextStyle(fontSize: 12))),
            ),
          ),
        if (_searching) const Padding(padding: EdgeInsets.all(12), child: LinearProgressIndicator()),
        if (_nearby.isNotEmpty) ...[
          const SizedBox(height: 10),
          Text(AppLocalizations.t(widget.language, 'nearest_found'), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
          const SizedBox(height: 6),
          ..._nearby.asMap().entries.map((e) {
            final idx = e.key;
            final m = e.value;
            return Card(
              color: idx == 0 ? Colors.blue.shade50 : null,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        if (idx == 0)
                          const Padding(
                            padding: EdgeInsets.only(right: 6),
                            child: Chip(label: Text('CLOSEST TO YOU', style: TextStyle(fontSize: 11))),
                          ),
                        Chip(label: Text('${m.distanceKm} km away', style: const TextStyle(fontSize: 11))),
                      ],
                    ),
                    Text(m.name, style: const TextStyle(fontWeight: FontWeight.bold)),
                    Text(m.address, style: const TextStyle(fontSize: 12, color: Colors.black54)),
                    const SizedBox(height: 8),
                    FilledButton.icon(
                      icon: const Icon(Icons.directions),
                      label: Text(AppLocalizations.t(widget.language, 'get_directions')),
                      onPressed: () => launchUrl(
                        Uri.parse('https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}'),
                        mode: LaunchMode.externalApplication,
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),
        ],
        const SizedBox(height: 12),
        Text(AppLocalizations.t(widget.language, 'authorized_desks'), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
        ...offices.map((o) => Card(
              margin: const EdgeInsets.only(top: 10),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(o.name, style: const TextStyle(fontWeight: FontWeight.bold)),
                    Text(o.addressLine),
                    Text('Contact: ${o.officialContact}', style: const TextStyle(fontSize: 12, color: Colors.black54)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        FilledButton.icon(
                          icon: const Icon(Icons.location_searching),
                          label: Text(AppLocalizations.t(widget.language, 'show_all_nearby')),
                          onPressed: () => _openGoogleMapsNearbySearch(o),
                        ),
                        OutlinedButton.icon(
                          icon: const Icon(Icons.directions),
                          label: Text(AppLocalizations.t(widget.language, 'get_directions')),
                          onPressed: () => _openGoogleMapsDirections(o),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            )),
      ],
    );
  }
}
