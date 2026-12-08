import 'dart:convert';
import 'package:http/http.dart' as http;

class ZyCrakApiClient {
  final String serverBaseUrl;
  String? jwtToken;

  ZyCrakApiClient({required this.serverBaseUrl});

  Map<String, String> _headers() {
    final map = <String, String>{'Content-Type': 'application/json'};
    if (jwtToken != null && jwtToken!.isNotEmpty) {
      map['Authorization'] = 'Bearer $jwtToken';
    }
    return map;
  }

  Future<Map<String, dynamic>> login(String username, String password) async {
    final res = await http.post(
      Uri.parse('$serverBaseUrl/api/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'username': username, 'password': password}),
    );
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(data['error'] ?? 'Error de inicio de sesión');
    }
    jwtToken = data['token'] as String?;
    return data;
  }

  Future<List<dynamic>> fetchStoreGames() async {
    final res = await http.get(Uri.parse('$serverBaseUrl/api/store/games'), headers: _headers());
    if (res.statusCode >= 400) throw Exception('Error al consultar ZY CRAK STORE');
    return jsonDecode(res.body) as List<dynamic>;
  }

  Future<List<dynamic>> fetchMultiplayerRooms() async {
    final res = await http.get(Uri.parse('$serverBaseUrl/api/multiplayer/rooms'), headers: _headers());
    if (res.statusCode >= 400) throw Exception('Error al consultar salas LAN');
    return jsonDecode(res.body) as List<dynamic>;
  }

  Future<List<dynamic>> fetchRanks() async {
    final res = await http.get(Uri.parse('$serverBaseUrl/api/ranks'), headers: _headers());
    if (res.statusCode >= 400) throw Exception('Error al consultar ZY CRAK RANK');
    return jsonDecode(res.body) as List<dynamic>;
  }

  Future<void> sendChatMessage(String content) async {
    final res = await http.post(
      Uri.parse('$serverBaseUrl/api/chat/messages'),
      headers: _headers(),
      body: jsonEncode({'channelType': 'global', 'channelId': 'lan-general', 'content': content}),
    );
    if (res.statusCode >= 400) throw Exception('Error al enviar mensaje');
  }
}
