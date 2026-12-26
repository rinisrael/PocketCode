import { loadPackAssetsFromIdb } from './runtimeManager';
import type {
  ExecutionResponse,
  LanguageId,
  SingleRunResult,
  TestCase,
  TestCaseResult,
} from '../shared/types';

function normalizeOutput(text: string): string {
  return text.replace(/\r\n/g, '\n').trimEnd();
}

const ISOLATED_WASM_WORKER_CODE = `
(function () {
  // Disable all external network APIs inside the isolated execution worker
  self.fetch = function () {
    return Promise.reject(new Error('External network access is disabled during offline code execution.'));
  };
  self.XMLHttpRequest = function () {
    throw new Error('External network access is disabled during offline code execution.');
  };
  self.WebSocket = function () {
    throw new Error('External network access is disabled during offline code execution.');
  };
  self.EventSource = function () {
    throw new Error('External network access is disabled during offline code execution.');
  };
  self.importScripts = function () {
    throw new Error('External script imports are disabled during offline code execution.');
  };

  var decoder = new TextDecoder('utf-8');
  function decodeFile(files, name) {
    var u8 = files[name];
    if (!u8) return null;
    return decoder.decode(u8);
  }

  function formatSqlTables(resultSets) {
    if (!resultSets || resultSets.length === 0) return '';
    var blocks = [];
    for (var r = 0; r < resultSets.length; r++) {
      var rs = resultSets[r];
      var cols = rs.columns || [];
      var rows = rs.values || [];
      var widths = cols.map(function (c) { return String(c).length; });
      for (var i = 0; i < rows.length; i++) {
        for (var j = 0; j < cols.length; j++) {
          var cell = rows[i][j] === null || rows[i][j] === undefined ? '' : String(rows[i][j]);
          if (cell.length > widths[j]) widths[j] = cell.length;
        }
      }
      var header = cols.map(function (c, idx) {
        return idx === cols.length - 1 ? String(c) : String(c).padEnd(widths[idx], ' ');
      }).join(' | ');
      var sep = widths.map(function (w, idx) {
        return '-'.repeat(idx === 0 ? w + 1 : idx === cols.length - 1 ? w + 1 : w + 2);
      }).join('+');
      var body = rows.map(function (row) {
        return cols.map(function (_c, idx) {
          var v = row[idx] === null || row[idx] === undefined ? '' : String(row[idx]);
          return idx === cols.length - 1 ? v : v.padEnd(widths[idx], ' ');
        }).join(' | ');
      });
      blocks.push([header, sep].concat(body).join('\\n'));
    }
    return blocks.join('\\n\\n') + '\\n';
  }

  async function runSql(code, files, emitOut) {
    var jsText = decodeFile(files, 'sql-wasm.js');
    var wasmBytes = files['sql-wasm.wasm'];
    if (!jsText || !wasmBytes) {
      throw new Error('SQLite 3 WASM pack assets are missing. Reinstall the SQLite pack in Runtimes Manager.');
    }
    var mod = { exports: {} };
    new Function('module', 'exports', jsText)(mod, mod.exports);
    var initSqlJs = mod.exports || self.initSqlJs;
    var wasmCopy = new Uint8Array(wasmBytes.byteLength);
    wasmCopy.set(wasmBytes);
    var SQL = await initSqlJs({ wasmBinary: wasmCopy.buffer });
    var db = new SQL.Database();
    try {
      var results = db.exec(code);
      var formatted = formatSqlTables(results);
      if (formatted) emitOut(formatted);
    } finally {
      db.close();
    }
  }

  function runLua(code, stdin, files, emitOut, emitErr) {
    var jsText = decodeFile(files, 'fengari.min.js');
    if (!jsText) {
      throw new Error('Lua pack assets are missing. Reinstall the Lua pack in Runtimes Manager.');
    }
    if (!self.Fengari) {
      new Function(jsText)();
    }
    var F = self.Fengari;
    var lua = F.lua;
    var lauxlib = F.lauxlib;
    var lualib = F.lualib;
    var to_luastring = F.to_luastring;
    var to_jsstring = F.to_jsstring;

    var L = lauxlib.luaL_newstate();
    lualib.luaL_openlibs(L);

    // Bridge Lua print() to worker stdout
    lua.lua_pushcfunction(L, function (state) {
      var n = lua.lua_gettop(state);
      var parts = [];
      for (var i = 1; i <= n; i++) {
        parts.push(to_jsstring(lauxlib.luaL_tolstring(state, i)));
        lua.lua_pop(state, 1);
      }
      emitOut(parts.join('\\t') + '\\n');
      return 0;
    });
    lua.lua_setglobal(L, to_luastring('print'));

    // Bridge io.read / io.write to worker stdin & stdout
    var rawStdin = String(stdin || '').replace(/\\r\\n/g, '\\n');
    var lines = rawStdin.length > 0 ? rawStdin.split('\\n') : [];
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    var lineIdx = 0;

    lua.lua_newtable(L);
    lua.lua_pushcfunction(L, function (state) {
      var mode = lua.lua_gettop(state) >= 1 ? to_jsstring(lauxlib.luaL_tolstring(state, 1)) : '*l';
      if (mode === '*a' || mode === 'a') {
        if (lineIdx >= lines.length) {
          lua.lua_pushstring(state, to_luastring(''));
        } else {
          lua.lua_pushstring(state, to_luastring(lines.slice(lineIdx).join('\\n')));
          lineIdx = lines.length;
        }
        return 1;
      }
      if (lineIdx >= lines.length) {
        lua.lua_pushnil(state);
        return 1;
      }
      var nextLine = lines[lineIdx++];
      if (mode === '*n' || mode === 'n') {
        var num = Number(nextLine);
        if (Number.isNaN(num)) lua.lua_pushnil(state);
        else lua.lua_pushnumber(state, num);
        return 1;
      }
      lua.lua_pushstring(state, to_luastring(nextLine));
      return 1;
    });
    lua.lua_setfield(L, -2, to_luastring('read'));

    lua.lua_pushcfunction(L, function (state) {
      var n = lua.lua_gettop(state);
      for (var i = 1; i <= n; i++) {
        emitOut(to_jsstring(lauxlib.luaL_tolstring(state, i)));
        lua.lua_pop(state, 1);
      }
      return 0;
    });
    lua.lua_setfield(L, -2, to_luastring('write'));
    lua.lua_setglobal(L, to_luastring('io'));

    var status = lauxlib.luaL_dostring(L, to_luastring(code));
    if (status !== 0) {
      var errMsg = to_jsstring(lua.lua_tostring(L, -1));
      emitErr(errMsg + '\\n');
      return 1;
    }
    return 0;
  }

  function runPython(code, stdin, files, emitOut, emitErr) {
    var jsText = decodeFile(files, 'pyodide_offline.js');
    if (!jsText) {
      throw new Error('Python pack assets are missing. Reinstall the Python pack in Runtimes Manager.');
    }
    if (!self.PocketPython) {
      new Function(jsText)();
    }
    self.PocketPython.run(code, stdin, emitOut, emitErr);
    return 0;
  }

  function runPerl(code, stdin, files, emitOut) {
    var jsText = decodeFile(files, 'perl_offline.js');
    if (!jsText) {
      throw new Error('Perl pack assets are missing. Reinstall the Perl pack in Runtimes Manager.');
    }
    if (!self.PocketPerl) {
      new Function(jsText)();
    }
    self.PocketPerl.run(code, stdin, emitOut);
    return 0;
  }

  function runAwk(code, stdin, files, emitOut) {
    var jsText = decodeFile(files, 'gawk_offline.js');
    if (!jsText) {
      throw new Error('GNU AWK pack assets are missing. Reinstall the AWK pack in Runtimes Manager.');
    }
    if (!self.PocketAwk) {
      new Function(jsText)();
    }
    self.PocketAwk.run(code, stdin, emitOut);
    return 0;
  }

  self.onmessage = async function (ev) {
    var msg = ev.data;
    if (!msg) return;
    var emitOut = function (chunk) { self.postMessage({ type: 'stdout', text: String(chunk) }); };
    var emitErr = function (chunk) { self.postMessage({ type: 'stderr', text: String(chunk) }); };

    try {
      var exitCode = 0;
      if (msg.language === 'sql') {
        await runSql(msg.code, msg.files, emitOut);
      } else if (msg.language === 'lua') {
        exitCode = runLua(msg.code, msg.stdin || '', msg.files, emitOut, emitErr);
      } else if (msg.language === 'python') {
        exitCode = runPython(msg.code, msg.stdin || '', msg.files, emitOut, emitErr);
      } else if (msg.language === 'perl') {
        exitCode = runPerl(msg.code, msg.stdin || '', msg.files, emitOut);
      } else if (msg.language === 'awk') {
        exitCode = runAwk(msg.code, msg.stdin || '', msg.files, emitOut);
      } else {
        throw new Error('Unsupported offline WASM runtime language: ' + msg.language);
      }
      self.postMessage({ type: 'done', exitCode: exitCode, errorLine: null });
    } catch (err) {
      var text = err && (err.message || err.stack) ? String(err.message || err.stack) : String(err);
      var lineMatch = text.match(/line\\s+(\\d+)/i) || text.match(/:(\\d+):/);
      var errLine = lineMatch ? Number(lineMatch[1]) : null;
      emitErr(text + '\\n');
      self.postMessage({ type: 'done', exitCode: 1, errorLine: errLine });
    }
  };
})();
`;

function runSingleInIsolatedWorker(
  language: LanguageId,
  code: string,
  stdin: string,
  packFiles: Record<string, Uint8Array>,
  signal?: AbortSignal,
  timeoutMs = 6000,
): Promise<SingleRunResult> {
  return new Promise((resolve) => {
    const startTime = performance.now();
    const blob = new Blob([ISOLATED_WASM_WORKER_CODE], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);
    URL.revokeObjectURL(workerUrl);

    let stdout = '';
    let stderr = '';
    let settled = false;

    const cleanup = () => {
      window.clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', handleAbort);
      worker.terminate();
    };

    const finish = (opts: {
      exitCode: number | null;
      signalName?: string | null;
      timedOut?: boolean;
      errorLine?: number | null;
    }) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        stdout: stdout.replace(/\n$/, ''),
        stderr: stderr.replace(/\n$/, ''),
        exitCode: opts.exitCode,
        signal: opts.signalName ?? null,
        timedOut: Boolean(opts.timedOut),
        outputTruncated: false,
        durationMs: Math.max(1, Math.round(performance.now() - startTime)),
        errorLine: opts.errorLine ?? null,
      });
    };

    const handleAbort = () => {
      stderr += 'Execution stopped by user.\n';
      finish({ exitCode: null, signalName: 'ABORTED', timedOut: false });
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    const timer = window.setTimeout(() => {
      stderr += `Execution timed out after ${(timeoutMs / 1000).toFixed(1)} seconds.\n`;
      finish({ exitCode: null, signalName: 'TIMEOUT', timedOut: true });
    }, timeoutMs);

    worker.onmessage = (ev: MessageEvent<{ type: string; text?: string; exitCode?: number; errorLine?: number | null }>) => {
      const msg = ev.data;
      if (!msg) return;
      if (msg.type === 'stdout') {
        stdout += msg.text ?? '';
      } else if (msg.type === 'stderr') {
        stderr += msg.text ?? '';
      } else if (msg.type === 'done') {
        finish({
          exitCode: typeof msg.exitCode === 'number' ? msg.exitCode : 0,
          errorLine: typeof msg.errorLine === 'number' ? msg.errorLine : null,
        });
      }
    };

    worker.onerror = (ev) => {
      stderr += `${ev.message || 'Isolated worker crashed.'}\n`;
      finish({ exitCode: 1 });
    };

    worker.postMessage({ language, code, stdin, files: packFiles });
  });
}

export async function runWasmPackInWorker(
  language: LanguageId,
  code: string,
  stdin = '',
  signal?: AbortSignal,
): Promise<ExecutionResponse> {
  const packFiles = await loadPackAssetsFromIdb(language);
  if (!packFiles) {
    return {
      language,
      compileError: `Offline runtime pack for ${language} is not installed in IndexedDB yet. Download it from the Runtimes Manager first.`,
      compileErrorLine: null,
      compileDurationMs: 0,
    };
  }

  const run = await runSingleInIsolatedWorker(language, code, stdin, packFiles, signal);
  return {
    language,
    compileError: null,
    compileErrorLine: null,
    compileDurationMs: 0,
    run,
  };
}

export async function runWasmPackTestsInWorker(
  language: LanguageId,
  code: string,
  testCases: TestCase[],
  signal?: AbortSignal,
): Promise<ExecutionResponse> {
  const packFiles = await loadPackAssetsFromIdb(language);
  if (!packFiles) {
    return {
      language,
      compileError: `Offline runtime pack for ${language} is not installed in IndexedDB yet. Download it from the Runtimes Manager first.`,
      compileErrorLine: null,
      compileDurationMs: 0,
    };
  }

  const testResults: TestCaseResult[] = [];
  for (const tc of testCases) {
    if (signal?.aborted) break;
    const single = await runSingleInIsolatedWorker(language, code, tc.stdin, packFiles, signal);
    const passed =
      single.exitCode === 0 &&
      !single.timedOut &&
      normalizeOutput(single.stdout) === normalizeOutput(tc.expectedOutput);
    testResults.push({
      ...single,
      id: tc.id,
      name: tc.name,
      stdin: tc.stdin,
      expectedOutput: tc.expectedOutput,
      passed,
    });
  }

  return {
    language,
    compileError: null,
    compileErrorLine: null,
    compileDurationMs: 0,
    testResults,
  };
}
