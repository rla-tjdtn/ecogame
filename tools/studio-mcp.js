// Roblox Studio MCP(stdio) 호출 클라이언트 (공포 술래잡기 tools/mcp.js 에서 가져옴)
// 사용: node tools/mcp.js schema <tool...> | node tools/mcp.js call <tool> '<json>' | node tools/mcp.js callfile <tool> <jsonfile>
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
// Studio 가 업데이트되면 버전 폴더가 바뀜 → 가장 최근 StudioMCP.exe 를 찾아 씀 (옛 프록시는 일부 도구가 "out of date" 로 거절됨)
const vdir = path.join(process.env.LOCALAPPDATA, 'Roblox', 'Versions');
const exe = fs.readdirSync(vdir).map(d => path.join(vdir, d, 'StudioMCP.exe')).filter(f => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
const [mode, tool, argStr] = process.argv.slice(2);
const p = spawn(exe, ['--stdio'], { stdio: ['pipe', 'pipe', 'pipe'] });
let buf = '';
const send = o => p.stdin.write(JSON.stringify(o) + '\n');
p.stderr.on('data', () => {});
p.stdout.on('data', d => {
  buf += d; let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    let m; try { m = JSON.parse(line); } catch { continue; }
    if (m.id === 1) {
      send({ jsonrpc: '2.0', method: 'notifications/initialized' });
      if (mode === 'schema') send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
      else poll();
    } else if (m.id >= 100) {
      // studio 연결 대기 (프록시 기동 직후에는 Studio 가 아직 붙지 않았을 수 있음)
      const txt = (m.result && m.result.content || []).map(c => c.text || '').join('');
      if (txt.includes('"id"') || tool === 'list_roblox_studios') {
        const args = mode === 'callfile' ? JSON.parse(fs.readFileSync(argStr, 'utf8')) : JSON.parse(argStr || '{}');
        if (tool === 'list_roblox_studios') { console.log(txt); p.kill(); process.exit(0); }
        send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: tool, arguments: args } });
      } else setTimeout(poll, 2000);
    } else if (m.id === 2) {
      const want = process.argv.slice(3);
      for (const t of m.result.tools) if (!want.length || want.includes(t.name)) console.log(JSON.stringify({ name: t.name, description: t.description, input: t.inputSchema }, null, 1));
      p.kill(); process.exit(0);
    } else if (m.id === 3) {
      if (m.error) { console.log('ERROR', JSON.stringify(m.error)); p.kill(); process.exit(2); }
      for (const c of (m.result.content || [])) {
        if (c.type === 'text') console.log(c.text);
        else if (c.type === 'image') { const f = process.env.MCP_IMG || 'mcp_capture.png'; fs.writeFileSync(f, Buffer.from(c.data, 'base64')); console.log('[image saved] ' + f); }
        else console.log(JSON.stringify(c).slice(0, 500));
      }
      p.kill(); process.exit(m.result.isError ? 3 : 0);
    }
  }
});
let pollN = 100;
function poll() { if (pollN > 160) { console.log('NO STUDIO'); p.kill(); process.exit(4); } send({ jsonrpc: '2.0', id: pollN++, method: 'tools/call', params: { name: 'list_roblox_studios', arguments: {} } }); }
send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'school-builder', version: '1' } } });
setTimeout(() => { console.log('TIMEOUT'); p.kill(); process.exit(1); }, Number(process.env.MCP_TIMEOUT || 120000));
