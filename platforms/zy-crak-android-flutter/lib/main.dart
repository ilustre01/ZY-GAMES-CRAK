import 'package:flutter/material.dart';
import 'services/zy_crak_api.dart';

void main() {
  runApp(const ZyGamesCrakApp());
}

class ZyGamesCrakApp extends StatelessWidget {
  const ZyGamesCrakApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ZY GAMES CRAK',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF07090B),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF39FF14),
          surface: Color(0xFF101419),
        ),
      ),
      home: const ZyCrakHomeShell(),
    );
  }
}

class ZyCrakHomeShell extends StatefulWidget {
  const ZyCrakHomeShell({super.key});

  @override
  State<ZyCrakHomeShell> createState() => _ZyCrakHomeShellState();
}

class _ZyCrakHomeShellState extends State<ZyCrakHomeShell> {
  final TextEditingController _serverController = TextEditingController(text: 'http://192.168.1.10:3000');
  final TextEditingController _userController = TextEditingController();
  final TextEditingController _passController = TextEditingController();
  late ZyCrakApiClient _api;
  int _tabIndex = 0;
  List<dynamic> _games = [];
  List<dynamic> _rooms = [];
  List<dynamic> _ranks = [];
  String _status = 'Listo para conectar a ZY CRAK SERVER en red LAN.';

  @override
  void initState() {
    super.initState();
    _api = ZyCrakApiClient(serverBaseUrl: _serverController.text);
  }

  Future<void> _connectAndLoad() async {
    setState(() {
      _api = ZyCrakApiClient(serverBaseUrl: _serverController.text.trim());
      _status = 'Conectando a servidor LAN...';
    });
    try {
      await _api.login(_userController.text.trim(), _passController.text);
      final games = await _api.fetchStoreGames();
      final rooms = await _api.fetchMultiplayerRooms();
      final ranks = await _api.fetchRanks();
      setState(() {
        _games = games;
        _rooms = rooms;
        _ranks = ranks;
        _status = 'Conectado en red LAN sin Internet (${games.length} juegos).';
      });
    } catch (e) {
      setState(() {
        _status = 'Error: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: const Color(0xFF07090B),
        title: const Text('ZY GAMES CRAK — ANDROID', style: TextStyle(fontWeight: FontWeight.bold)),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            TextField(
              controller: _serverController,
              decoration: const InputDecoration(labelText: 'IP del Servidor LAN (ZY CRAK SERVER)'),
            ),
            Row(
              children: [
                Expanded(
                  child: TextField(controller: _userController, decoration: const InputDecoration(labelText: 'Usuario')),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextField(
                    controller: _passController,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Contraseña'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: _connectAndLoad,
              style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF39FF14), foregroundColor: Colors.black),
              child: const Text('Conectar al Servidor Local'),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Text(_status, style: const TextStyle(fontSize: 12, color: Color(0xFF39FF14))),
            ),
            Expanded(
              child: _tabIndex == 0
                  ? ListView.builder(
                      itemCount: _games.length,
                      itemBuilder: (_, i) => ListTile(
                        title: Text(_games[i]['title'] ?? ''),
                        subtitle: Text('${_games[i]['categoryLabel']} · ${_games[i]['sizeLabel']}'),
                      ),
                    )
                  : _tabIndex == 1
                      ? ListView.builder(
                          itemCount: _rooms.length,
                          itemBuilder: (_, i) => ListTile(
                            title: Text(_rooms[i]['name'] ?? ''),
                            subtitle: Text('${_rooms[i]['gameTitle']} · ${_rooms[i]['serverAddress']}'),
                          ),
                        )
                      : ListView.builder(
                          itemCount: _ranks.length,
                          itemBuilder: (_, i) => ListTile(
                            title: Text(_ranks[i]['displayName'] ?? ''),
                            trailing: Text('ELO ${_ranks[i]['eloRating']}'),
                          ),
                        ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _tabIndex,
        selectedItemColor: const Color(0xFF39FF14),
        onTap: (idx) => setState(() => _tabIndex = idx),
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.store), label: 'Tienda'),
          BottomNavigationBarItem(icon: Icon(Icons.lan), label: 'Salas LAN'),
          BottomNavigationBarItem(icon: Icon(Icons.leaderboard), label: 'Rankings'),
        ],
      ),
    );
  }
}
