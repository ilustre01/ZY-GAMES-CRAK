import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSha256,
  verifyFileIntegrity,
  computeDifferentialDelta,
  sortDownloadQueue,
  calculateChunkDelayMs,
  calculateEloUpdate,
  generateEliminationBracket,
  sanitizeLaunchConfiguration,
  isPrivateLanAddress,
} from './platformLogic';

test('SHA-256 integrity verification succeeds on matching buffer and rejects tampering', () => {
  const payload = Buffer.from('ZY-GAMES-CRAK-BINARY-CHUNK-001');
  const expected = computeSha256(payload);

  const ok = verifyFileIntegrity(payload, expected);
  assert.equal(ok.valid, true);
  assert.equal(ok.actualSha256, expected);

  const tampered = verifyFileIntegrity(Buffer.from('ZY-GAMES-CRAK-TAMPERED'), expected);
  assert.equal(tampered.valid, false);
});

test('differential delta updater skips unchanged files and totals remaining bytes', () => {
  const remoteFiles = [
    { relativePath: 'bin/client.exe', sizeBytes: 1024, sha256: 'aaa111', chunks: 1 },
    { relativePath: 'assets/pak01.pak', sizeBytes: 4096, sha256: 'bbb222', chunks: 2 },
    { relativePath: 'config/lan.json', sizeBytes: 512, sha256: 'ccc333', chunks: 1 },
  ];
  const localHashes = {
    'bin/client.exe': 'aaa111',
    'assets/pak01.pak': 'old_hash',
  };

  const delta = computeDifferentialDelta(remoteFiles, localHashes);
  assert.equal(delta.unchangedFiles.length, 1);
  assert.equal(delta.filesToDownload.length, 2);
  assert.equal(delta.bytesToTransfer, 4608);
});

test('download priority queue puts active downloading and higher priority first', () => {
  const sorted = sortDownloadQueue([
    { id: 'd1', priority: 3, status: 'queued', bytesDownloaded: 100 },
    { id: 'd2', priority: 9, status: 'queued', bytesDownloaded: 0 },
    { id: 'd3', priority: 5, status: 'downloading', bytesDownloaded: 500 },
  ]);
  assert.deepEqual(
    sorted.map((item) => item.id),
    ['d3', 'd2', 'd1']
  );
});

test('chunk bandwidth throttle calculates accurate ms delay', () => {
  assert.equal(calculateChunkDelayMs(65536, 0), 0);
  assert.equal(calculateChunkDelayMs(1024 * 1024, 1024), 1000);
});

test('ELO rank calculation updates ratings and rejects invalid self-matches', () => {
  const res = calculateEloUpdate({
    winnerElo: 1200,
    loserElo: 1400,
    winnerScore: 16,
    loserScore: 12,
    winnerId: 'user-1',
    loserId: 'user-2',
  });
  assert.ok(res.deltaWinner > 16);
  assert.equal(res.newWinnerElo, 1200 + res.deltaWinner);
  assert.equal(res.newLoserElo, 1400 + res.deltaLoser);

  assert.throws(() =>
    calculateEloUpdate({
      winnerElo: 1200,
      loserElo: 1200,
      winnerScore: 10,
      loserScore: 5,
      winnerId: 'same-user',
      loserId: 'same-user',
    })
  );
});

test('elimination bracket pairs participants and assigns bye automatically on odd counts', () => {
  const bracket = generateEliminationBracket(['CrakOne', 'VortexLAN', 'PixelZero']);
  assert.equal(bracket.length, 2);
  assert.equal(bracket[0].playerA, 'CrakOne');
  assert.equal(bracket[0].playerB, 'VortexLAN');
  assert.equal(bracket[0].winner, null);
  assert.equal(bracket[1].playerA, 'PixelZero');
  assert.equal(bracket[1].playerB, null);
  assert.equal(bracket[1].winner, 'PixelZero');
});

test('launch adapter sanitizer rejects path traversal and shell metacharacters', () => {
  const valid = sanitizeLaunchConfiguration('C:\\ZyCrakGames\\VoxelRealms', '-lan -port=25565 --fullscreen');
  assert.deepEqual(valid.safeArgs, ['-lan', '-port=25565', '--fullscreen']);

  assert.throws(() => sanitizeLaunchConfiguration('C:\\ZyCrakGames\\..\\Windows', '-lan'));
  assert.throws(() => sanitizeLaunchConfiguration('C:\\ZyCrakGames\\Test', '-lan; calc.exe'));
});

test('private LAN address validator allows RFC1918 and blocks public WAN IPs', () => {
  assert.equal(isPrivateLanAddress('192.168.1.50'), true);
  assert.equal(isPrivateLanAddress('10.0.0.15'), true);
  assert.equal(isPrivateLanAddress('172.16.4.2'), true);
  assert.equal(isPrivateLanAddress('8.8.8.8'), false);
});
