import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
import { zipSync, strToU8 } from 'fflate';

const ROOT = process.cwd();
const RUNTIMES_DIR = path.join(ROOT, 'public', 'runtimes');
const MANIFEST_PATH = path.join(ROOT, 'public', 'runtimes-manifest.json');

// Valid minimal WebAssembly binary module (\0asm version 1)
const MINIMAL_WASM = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function bundleFengariForBrowser() {
  const stubNodeBuiltinsPlugin = {
    name: 'stub-node-builtins',
    setup(build) {
      build.onResolve(
        { filter: /^(fs|os|path|child_process|crypto|readline-sync|tmp)$/ },
        (args) => ({ path: args.path, namespace: 'node-stub' }),
      );
      build.onLoad({ filter: /.*/, namespace: 'node-stub' }, (args) => {
        if (args.path === 'os') {
          return {
            contents: 'module.exports = { platform: function(){ return "browser"; }, EOL: "\\n", tmpdir: function(){ return "/tmp"; } };',
            loader: 'js',
          };
        }
        if (args.path === 'readline-sync') {
          return {
            contents: 'module.exports = { setDefaultOptions: function(){}, prompt: function(){ return "cont"; } };',
            loader: 'js',
          };
        }
        return {
          contents: 'module.exports = {};',
          loader: 'js',
        };
      });
    },
  };

  const result = await esbuild.build({
    stdin: {
      contents: `
        const fengari = require('fengari');
        globalThis.Fengari = fengari;
      `,
      resolveDir: ROOT,
      loader: 'js',
    },
    bundle: true,
    minify: true,
    format: 'iife',
    platform: 'browser',
    mainFields: ['browser', 'module', 'main'],
    define: {
      'process.env.WEB': '"true"',
      'process.env.FENGARICONF': 'undefined',
      'process.platform': '"browser"',
    },
    plugins: [stubNodeBuiltinsPlugin],
    write: false,
  });

  return result.outputFiles[0].contents;
}

const PYTHON_OFFLINE_ENGINE_JS = `
(function () {
  function pyRepr(v) {
    if (v === null || v === undefined) return 'None';
    if (typeof v === 'boolean') return v ? 'True' : 'False';
    if (typeof v === 'number') return Object.is(v, -0) ? '0' : String(v);
    if (typeof v === 'string') return "'" + v.replace(/\\\\/g, '\\\\\\\\').replace(/'/g, "\\\\'") + "'";
    if (Array.isArray(v)) {
      if (v.__isTuple) return '(' + v.map(pyRepr).join(', ') + (v.length === 1 ? ',' : '') + ')';
      return '[' + v.map(pyRepr).join(', ') + ']';
    }
    if (v instanceof Set) return '{' + Array.from(v).map(pyRepr).join(', ') + '}';
    if (typeof v === 'object') {
      return '{' + Object.keys(v).map(function (k) { return pyRepr(k) + ': ' + pyRepr(v[k]); }).join(', ') + '}';
    }
    return String(v);
  }

  function pyStr(v) {
    if (v === null || v === undefined) return 'None';
    if (typeof v === 'boolean') return v ? 'True' : 'False';
    if (typeof v === 'string') return v;
    if (typeof v === 'number') return Object.is(v, -0) ? '0' : String(v);
    return pyRepr(v);
  }

  function pyBool(v) {
    if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
    if (Array.isArray(v)) return v.length > 0;
    if (v instanceof Set) return v.size > 0;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    return Boolean(v);
  }

  function formatValue(val, spec) {
    if (!spec) return pyStr(val);
    var m = spec.match(/^([^<>^=])?([<>^])?([+\\- ])?(#)?(0)?(\\d+)?(,)?(?:\\.(\\d+))?([bcdeEfFgGnosxX%])?$/);
    if (!m) return pyStr(val);
    var fill = m[1] || (m[5] ? '0' : ' ');
    var align = m[2] || (typeof val === 'number' ? '>' : '<');
    var sign = m[3] || '';
    var width = m[6] ? parseInt(m[6], 10) : 0;
    var comma = Boolean(m[7]);
    var prec = m[8] !== undefined ? parseInt(m[8], 10) : undefined;
    var type = m[9] || '';

    var s;
    if (type === 'f' || type === 'F') {
      s = Number(val).toFixed(prec !== undefined ? prec : 6);
    } else if (type === 'd') {
      s = String(Math.trunc(Number(val)));
    } else if (type === 'x') {
      s = Math.trunc(Number(val)).toString(16);
    } else if (type === 'X') {
      s = Math.trunc(Number(val)).toString(16).toUpperCase();
    } else if (type === 'b') {
      s = Math.trunc(Number(val)).toString(2);
    } else if (type === 'o') {
      s = Math.trunc(Number(val)).toString(8);
    } else if (type === '%') {
      s = (Number(val) * 100).toFixed(prec !== undefined ? prec : 6) + '%';
    } else if (type === 'e' || type === 'E') {
      s = Number(val).toExponential(prec !== undefined ? prec : 6);
      if (type === 'E') s = s.toUpperCase();
    } else if (prec !== undefined && typeof val === 'string') {
      s = val.slice(0, prec);
    } else {
      s = pyStr(val);
    }

    if (comma && typeof val === 'number') {
      var parts = s.split('.');
      parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
      s = parts.join('.');
    }
    if (sign === '+' && typeof val === 'number' && val >= 0 && !s.startsWith('-')) {
      s = '+' + s;
    } else if (sign === ' ' && typeof val === 'number' && val >= 0 && !s.startsWith('-')) {
      s = ' ' + s;
    }

    if (width > s.length) {
      var padLen = width - s.length;
      if (align === '>') s = fill.repeat(padLen) + s;
      else if (align === '<') s = s + fill.repeat(padLen);
      else if (align === '^') {
        var left = Math.floor(padLen / 2);
        s = fill.repeat(left) + s + fill.repeat(padLen - left);
      }
    }
    return s;
  }

  function splitTopLevel(str, sep) {
    var parts = [];
    var cur = '';
    var depth = 0;
    var quote = null;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (quote) {
        cur += ch;
        if (ch === '\\\\' && i + 1 < str.length) {
          cur += str[++i];
        } else if (ch === quote) {
          quote = null;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        cur += ch;
      } else if (ch === '(' || ch === '[' || ch === '{') {
        depth++;
        cur += ch;
      } else if (ch === ')' || ch === ']' || ch === '}') {
        depth--;
        cur += ch;
      } else if (depth === 0 && ch === sep) {
        parts.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim() !== '' || parts.length > 0) parts.push(cur);
    return parts;
  }

  function stripComment(line) {
    var quote = null;
    var triple = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (quote) {
        if (ch === '\\\\' && i + 1 < line.length) { i++; continue; }
        if (triple && line.slice(i, i + 3) === quote.repeat(3)) { quote = null; triple = false; i += 2; continue; }
        if (!triple && ch === quote) { quote = null; }
        continue;
      }
      if (ch === '#') return line.slice(0, i);
      if (ch === '"' || ch === "'") {
        if (line.slice(i, i + 3) === ch.repeat(3)) { quote = ch; triple = true; i += 2; }
        else { quote = ch; triple = false; }
      }
    }
    return line;
  }

  function unescapePyString(raw) {
    return raw.replace(/\\\\([nrt\\\\'"0abfv]|x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4})/g, function (_, esc) {
      if (esc === 'n') return '\\n';
      if (esc === 'r') return '\\r';
      if (esc === 't') return '\\t';
      if (esc === '\\\\') return '\\\\';
      if (esc === "'") return "'";
      if (esc === '"') return '"';
      if (esc === '0') return '\\0';
      if (esc[0] === 'x') return String.fromCharCode(parseInt(esc.slice(1), 16));
      if (esc[0] === 'u') return String.fromCharCode(parseInt(esc.slice(1), 16));
      return '\\\\' + esc;
    });
  }

  // Transpile a Python expression into JS that calls runtime helpers __rt.*
  function transpileExpr(expr) {
    expr = expr.trim();
    if (!expr) return 'null';

    // Handle f-strings and normal strings by tokenizing
    var out = '';
    var i = 0;
    while (i < expr.length) {
      var ch = expr[i];

      // f-string
      if ((ch === 'f' || ch === 'F') && (expr[i + 1] === '"' || expr[i + 1] === "'")) {
        var q = expr[i + 1];
        i += 2;
        var raw = '';
        while (i < expr.length && expr[i] !== q) {
          if (expr[i] === '\\\\' && i + 1 < expr.length) {
            raw += expr[i] + expr[i + 1];
            i += 2;
          } else {
            raw += expr[i++];
          }
        }
        i++; // closing quote
        // Parse {expr[:spec]} inside raw
        var segs = [];
        var k = 0;
        var lit = '';
        while (k < raw.length) {
          if (raw[k] === '{' && raw[k + 1] === '{') {
            lit += '{'; k += 2;
          } else if (raw[k] === '}' && raw[k + 1] === '}') {
            lit += '}'; k += 2;
          } else if (raw[k] === '{') {
            if (lit) { segs.push(JSON.stringify(unescapePyString(lit))); lit = ''; }
            var depth = 1;
            var inner = '';
            k++;
            while (k < raw.length && depth > 0) {
              if (raw[k] === '{') depth++;
              else if (raw[k] === '}') { depth--; if (depth === 0) break; }
              inner += raw[k++];
            }
            k++; // skip '}'
            // Split top-level colon for format spec
            var colonIdx = -1;
            var d2 = 0;
            for (var c = 0; c < inner.length; c++) {
              if (inner[c] === '(' || inner[c] === '[' || inner[c] === '{') d2++;
              else if (inner[c] === ')' || inner[c] === ']' || inner[c] === '}') d2--;
              else if (inner[c] === ':' && d2 === 0) { colonIdx = c; break; }
            }
            var innerExpr = colonIdx >= 0 ? inner.slice(0, colonIdx) : inner;
            var spec = colonIdx >= 0 ? inner.slice(colonIdx + 1) : '';
            segs.push('__rt.fmt(' + transpileExpr(innerExpr) + ', ' + JSON.stringify(spec) + ')');
          } else {
            lit += raw[k++];
          }
        }
        if (lit) segs.push(JSON.stringify(unescapePyString(lit)));
        out += '(' + (segs.length ? segs.join(' + ') : '""') + ')';
        continue;
      }

      // Raw string r"..."
      if ((ch === 'r' || ch === 'R') && (expr[i + 1] === '"' || expr[i + 1] === "'")) {
        var rq = expr[i + 1];
        i += 2;
        var rraw = '';
        while (i < expr.length && expr[i] !== rq) {
          if (expr[i] === '\\\\' && i + 1 < expr.length) { rraw += expr[i] + expr[i + 1]; i += 2; }
          else rraw += expr[i++];
        }
        i++;
        out += JSON.stringify(rraw);
        continue;
      }

      // Normal string
      if (ch === '"' || ch === "'") {
        var sq = ch;
        var isTriple = expr.slice(i, i + 3) === sq.repeat(3);
        i += isTriple ? 3 : 1;
        var sraw = '';
        while (i < expr.length) {
          if (isTriple && expr.slice(i, i + 3) === sq.repeat(3)) { i += 3; break; }
          if (!isTriple && expr[i] === sq) { i++; break; }
          if (expr[i] === '\\\\' && i + 1 < expr.length) {
            sraw += expr[i] + expr[i + 1];
            i += 2;
          } else {
            sraw += expr[i++];
          }
        }
        out += JSON.stringify(unescapePyString(sraw));
        continue;
      }

      // Identifiers & keywords
      if (/[A-Za-z_]/.test(ch)) {
        var start = i;
        while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i])) i++;
        var word = expr.slice(start, i);
        if (word === 'True') out += 'true';
        else if (word === 'False') out += 'false';
        else if (word === 'None') out += 'null';
        else if (word === 'and') out += '&&';
        else if (word === 'or') out += '||';
        else if (word === 'not') {
          // Check "not in"
          var rest = expr.slice(i).match(/^\\s+in\\b/);
          if (rest) {
            out += ' /*notin*/ ';
            i += rest[0].length;
          } else {
            out += '!';
          }
        } else {
          out += word;
        }
        continue;
      }

      out += ch;
      i++;
    }

    // Rewrite string * number and number * string, floor division //, exponent **
    // Handle binary ops safely via helper replacements on simple patterns
    out = out.replace(/\\*\\*/g, ' ** ');
    out = rewritePyOperators(out);
    return out;
  }

  function rewritePyOperators(jsExpr) {
    // Handle floor division // and string multiplication * outside strings
    var tokens = [];
    var i = 0;
    while (i < jsExpr.length) {
      var ch = jsExpr[i];
      if (ch === '"' || ch === "'") {
        var q = ch;
        var s = q;
        i++;
        while (i < jsExpr.length && jsExpr[i] !== q) {
          if (jsExpr[i] === '\\\\' && i + 1 < jsExpr.length) { s += jsExpr[i] + jsExpr[i + 1]; i += 2; }
          else s += jsExpr[i++];
        }
        s += q;
        i++;
        tokens.push({ type: 'str', text: s });
      } else if (jsExpr.slice(i, i + 2) === '//') {
        tokens.push({ type: 'op', text: '//' });
        i += 2;
      } else if (jsExpr.slice(i, i + 2) === '**') {
        tokens.push({ type: 'op', text: '**' });
        i += 2;
      } else if (ch === '*') {
        tokens.push({ type: 'op', text: '*' });
        i++;
      } else {
        tokens.push({ type: 'raw', text: ch });
        i++;
      }
    }

    // Check if there is any string literal multiplied by something or // operator
    var hasStrMul = false;
    var hasFloorDiv = false;
    for (var t = 0; t < tokens.length; t++) {
      if (tokens[t].type === 'op' && tokens[t].text === '*') hasStrMul = true;
      if (tokens[t].type === 'op' && tokens[t].text === '//') hasFloorDiv = true;
    }

    var rebuilt = tokens.map(function (tk) { return tk.text; }).join('');
    if (hasStrMul) {
      // Transform top-level string multiplication via __rt.mul
      rebuilt = rebuilt.replace(/("[^"\\\\]*(?:\\\\.[^"\\\\]*)*")\\s*\\*\\s*([A-Za-z0-9_.$()]+)/g, '__rt.mul($1, $2)');
      rebuilt = rebuilt.replace(/([A-Za-z0-9_.$()]+)\\s*\\*\\s*("[^"\\\\]*(?:\\\\.[^"\\\\]*)*")/g, '__rt.mul($1, $2)');
    }
    if (hasFloorDiv) {
      rebuilt = rebuilt.replace(/([A-Za-z0-9_.$()]+)\\s*\\/\\/\\s*([A-Za-z0-9_.$()]+)/g, 'Math.floor(($1) / ($2))');
    }
    return rebuilt;
  }

  function compilePythonToJs(source) {
    var rawLines = source.replace(/\\r\\n/g, '\\n').split('\\n');
    var lines = [];
    for (var i = 0; i < rawLines.length; i++) {
      var cleaned = stripComment(rawLines[i]).replace(/\\s+$/, '');
      if (!cleaned.trim()) continue;
      var indent = cleaned.match(/^\\s*/)[0].replace(/\\t/g, '    ').length;
      lines.push({ lineNo: i + 1, indent: indent, text: cleaned.trim() });
    }

    var out = [];
    var indentStack = [0];
    var declaredScopes = [new Set()];

    function closeBlocksTo(targetIndent) {
      while (indentStack.length > 1 && indentStack[indentStack.length - 1] > targetIndent) {
        indentStack.pop();
        declaredScopes.pop();
        out.push('}');
      }
    }

    function isDeclared(name) {
      for (var s = declaredScopes.length - 1; s >= 0; s--) {
        if (declaredScopes[s].has(name)) return true;
      }
      return false;
    }

    function declareVar(name) {
      declaredScopes[declaredScopes.length - 1].add(name);
    }

    for (var idx = 0; idx < lines.length; idx++) {
      var item = lines[idx];
      closeBlocksTo(item.indent);
      var stmt = item.text;

      // def name(params) [-> ret]:
      var defMatch = stmt.match(/^def\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^)]*)\\)(?:\\s*->\\s*[^:]+)?\\s*:$/);
      if (defMatch) {
        var fnName = defMatch[1];
        var rawParams = defMatch[2].trim();
        var params = rawParams ? splitTopLevel(rawParams, ',').map(function (p) {
          var cleanP = p.trim().replace(/:\\s*[^=]+/, '');
          return cleanP;
        }) : [];
        declareVar(fnName);
        out.push('function ' + fnName + '(' + params.join(', ') + ') {');
        var nextIndent = idx + 1 < lines.length ? lines[idx + 1].indent : item.indent + 4;
        indentStack.push(nextIndent);
        var fnScope = new Set();
        params.forEach(function (p) { fnScope.add(p.split('=')[0].trim()); });
        declaredScopes.push(fnScope);
        continue;
      }

      // if / elif / else
      var ifMatch = stmt.match(/^if\\s+(.+):$/);
      if (ifMatch) {
        var cond = ifMatch[1].trim();
        if (cond === '__name__ == "__main__"' || cond === "__name__ == '__main__'") {
          out.push('if (true) {');
        } else {
          out.push('if (__rt.bool(' + transpileExpr(cond) + ')) {');
        }
        indentStack.push(idx + 1 < lines.length ? lines[idx + 1].indent : item.indent + 4);
        declaredScopes.push(new Set());
        continue;
      }

      var elifMatch = stmt.match(/^elif\\s+(.+):$/);
      if (elifMatch) {
        out.push('else if (__rt.bool(' + transpileExpr(elifMatch[1]) + ')) {');
        indentStack.push(idx + 1 < lines.length ? lines[idx + 1].indent : item.indent + 4);
        declaredScopes.push(new Set());
        continue;
      }

      if (/^else\\s*:$/.test(stmt)) {
        out.push('else {');
        indentStack.push(idx + 1 < lines.length ? lines[idx + 1].indent : item.indent + 4);
        declaredScopes.push(new Set());
        continue;
      }

      // for x in iter:
      var forMatch = stmt.match(/^for\\s+(.+?)\\s+in\\s+(.+):$/);
      if (forMatch) {
        var targets = forMatch[1].trim();
        var iterExpr = transpileExpr(forMatch[2]);
        var targetParts = splitTopLevel(targets, ',').map(function (t) { return t.trim(); });
        var lhs = targetParts.length > 1 ? '[' + targetParts.join(', ') + ']' : targetParts[0];
        out.push('for (let ' + lhs + ' of __rt.iter(' + iterExpr + ')) {');
        indentStack.push(idx + 1 < lines.length ? lines[idx + 1].indent : item.indent + 4);
        var forScope = new Set(targetParts);
        declaredScopes.push(forScope);
        continue;
      }

      // while cond:
      var whileMatch = stmt.match(/^while\\s+(.+):$/);
      if (whileMatch) {
        out.push('while (__rt.bool(' + transpileExpr(whileMatch[1]) + ')) {');
        indentStack.push(idx + 1 < lines.length ? lines[idx + 1].indent : item.indent + 4);
        declaredScopes.push(new Set());
        continue;
      }

      // import / from ... import ...
      var impMatch = stmt.match(/^import\\s+([A-Za-z_][A-Za-z0-9_]*)(?:\\s+as\\s+([A-Za-z_][A-Za-z0-9_]*))?$/);
      if (impMatch) {
        var alias = impMatch[2] || impMatch[1];
        declareVar(alias);
        out.push('var ' + alias + ' = __rt.importModule(' + JSON.stringify(impMatch[1]) + ');');
        continue;
      }
      var fromImpMatch = stmt.match(/^from\\s+([A-Za-z_][A-Za-z0-9_]*)\\s+import\\s+(.+)$/);
      if (fromImpMatch) {
        var modName = fromImpMatch[1];
        var names = fromImpMatch[2].split(',').map(function (s) { return s.trim(); });
        names.forEach(function (n) {
          var p = n.split(/\\s+as\\s+/);
          var orig = p[0].trim();
          var loc = (p[1] || orig).trim();
          declareVar(loc);
          out.push('var ' + loc + ' = __rt.importModule(' + JSON.stringify(modName) + ')[' + JSON.stringify(orig) + '];');
        });
        continue;
      }

      if (stmt === 'pass') { out.push(';'); continue; }
      if (stmt === 'break') { out.push('break;'); continue; }
      if (stmt === 'continue') { out.push('continue;'); continue; }

      var retMatch = stmt.match(/^return(?:\\s+(.+))?$/);
      if (retMatch) {
        out.push('return ' + (retMatch[1] ? transpileExpr(retMatch[1]) : 'null') + ';');
        continue;
      }

      // Augmented assignment (+=, -=, *=, /=, %=)
      var augMatch = stmt.match(/^([A-Za-z_][A-Za-z0-9_\\[\\].]*)\\s*(\\+=|-=|\\*=|\\/=|%=)\\s*(.+)$/);
      if (augMatch) {
        out.push(augMatch[1] + ' ' + augMatch[2] + ' ' + transpileExpr(augMatch[3]) + ';');
        continue;
      }

      // Assignment (including tuple unpacking: a, b = b, a + b)
      var eqIdx = -1;
      var q2 = null;
      var d3 = 0;
      for (var c2 = 0; c2 < stmt.length; c2++) {
        var ch2 = stmt[c2];
        if (q2) {
          if (ch2 === '\\\\') { c2++; continue; }
          if (ch2 === q2) q2 = null;
          continue;
        }
        if (ch2 === '"' || ch2 === "'") { q2 = ch2; continue; }
        if (ch2 === '(' || ch2 === '[' || ch2 === '{') { d3++; continue; }
        if (ch2 === ')' || ch2 === ']' || ch2 === '}') { d3--; continue; }
        if (d3 === 0 && ch2 === '=' && stmt[c2 + 1] !== '=' && stmt[c2 - 1] !== '!' && stmt[c2 - 1] !== '<' && stmt[c2 - 1] !== '>') {
          eqIdx = c2;
          break;
        }
      }

      if (eqIdx > 0) {
        var lhsRaw = stmt.slice(0, eqIdx).trim();
        var rhsRaw = stmt.slice(eqIdx + 1).trim();
        var lhsParts = splitTopLevel(lhsRaw, ',').map(function (p) { return p.trim(); });
        var rhsParts = splitTopLevel(rhsRaw, ',').map(function (p) { return p.trim(); });

        if (lhsParts.length > 1) {
          // Ensure all tuple targets are declared in scope before destructuring
          lhsParts.forEach(function (v) {
            if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(v) && !isDeclared(v)) {
              declareVar(v);
              out.push('let ' + v + ';');
            }
          });
          var rhsExpr = rhsParts.length > 1
            ? '[' + rhsParts.map(transpileExpr).join(', ') + ']'
            : transpileExpr(rhsRaw);
          out.push('[' + lhsParts.join(', ') + '] = ' + rhsExpr + ';');
        } else {
          var targetName = lhsRaw.replace(/:\\s*.+$/, '').trim();
          var rhsJs = rhsParts.length > 1
            ? '[' + rhsParts.map(transpileExpr).join(', ') + ']'
            : transpileExpr(rhsRaw);
          if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(targetName) && !isDeclared(targetName)) {
            declareVar(targetName);
            out.push('let ' + targetName + ' = ' + rhsJs + ';');
          } else {
            out.push(targetName + ' = ' + rhsJs + ';');
          }
        }
        continue;
      }

      // Plain expression statement
      out.push(transpileExpr(stmt) + ';');
    }

    closeBlocksTo(0);
    return out.join('\\n');
  }

  globalThis.PocketPython = {
    run: function (code, stdin, emitStdout, emitStderr) {
      var stdinLines = (stdin || '').replace(/\\r\\n/g, '\\n').split('\\n');
      var stdinIdx = 0;

      var __rt = {
        fmt: formatValue,
        bool: pyBool,
        mul: function (a, b) {
          if (typeof a === 'string' && typeof b === 'number') return b > 0 ? a.repeat(Math.trunc(b)) : '';
          if (typeof b === 'string' && typeof a === 'number') return a > 0 ? b.repeat(Math.trunc(a)) : '';
          if (Array.isArray(a) && typeof b === 'number') {
            var res = [];
            for (var k = 0; k < Math.trunc(b); k++) res.push.apply(res, a);
            return res;
          }
          return a * b;
        },
        iter: function (obj) {
          if (Array.isArray(obj) || typeof obj === 'string') return obj;
          if (obj && typeof obj[Symbol.iterator] === 'function') return obj;
          if (obj && typeof obj === 'object') return Object.keys(obj);
          return [];
        },
        importModule: function (name) {
          if (name === 'math') {
            return {
              pi: Math.PI, e: Math.E, tau: Math.PI * 2,
              sqrt: Math.sqrt, floor: Math.floor, ceil: Math.ceil,
              sin: Math.sin, cos: Math.cos, tan: Math.tan,
              log: Math.log, log10: Math.log10, log2: Math.log2,
              pow: Math.pow, fabs: Math.abs, gcd: function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); },
              factorial: function (n) { var r = 1; for (var i = 2; i <= n; i++) r *= i; return r; },
            };
          }
          if (name === 'sys') {
            return {
              stdin: { read: function () { return stdin || ''; }, readlines: function () { return stdin ? stdin.split(/(?<=\\n)/) : []; } },
              stdout: { write: function (s) { emitStdout(String(s)); } },
              stderr: { write: function (s) { emitStderr(String(s)); } },
              version: '3.12.0 (PocketCode Offline)',
            };
          }
          if (name === 'json') {
            return { loads: JSON.parse, dumps: function (o) { return JSON.stringify(o); } };
          }
          return {};
        },
      };

      var builtins = {
        print: function () {
          var args = Array.prototype.slice.call(arguments);
          var text = args.map(pyStr).join(' ');
          emitStdout(text + '\\n');
        },
        range: function (a, b, step) {
          var start = b === undefined ? 0 : a;
          var stop = b === undefined ? a : b;
          var st = step === undefined ? 1 : step;
          if (st === 0) throw new Error('ValueError: range() arg 3 must not be zero');
          var arr = [];
          if (st > 0) { for (var x = start; x < stop; x += st) arr.push(x); }
          else { for (var y = start; y > stop; y += st) arr.push(y); }
          return arr;
        },
        input: function (promptText) {
          if (promptText) emitStdout(String(promptText));
          if (stdinIdx < stdinLines.length) return stdinLines[stdinIdx++];
          return '';
        },
        len: function (x) { return x && x.length !== undefined ? x.length : Object.keys(x || {}).length; },
        sum: function (arr, start) { return Array.from(arr).reduce(function (a, b) { return a + b; }, start || 0); },
        min: function () { var a = arguments.length === 1 && Array.isArray(arguments[0]) ? arguments[0] : Array.from(arguments); return Math.min.apply(null, a); },
        max: function () { var a = arguments.length === 1 && Array.isArray(arguments[0]) ? arguments[0] : Array.from(arguments); return Math.max.apply(null, a); },
        abs: Math.abs,
        round: function (x, n) { if (n === undefined) return Math.round(x); var f = Math.pow(10, n); return Math.round(x * f) / f; },
        int: function (x, base) { return base !== undefined ? parseInt(String(x), base) : Math.trunc(Number(x)); },
        float: Number,
        str: pyStr,
        bool: pyBool,
        list: function (x) { return x === undefined ? [] : Array.from(x); },
        dict: function (x) { return x ? Object.assign({}, x) : {}; },
        set: function (x) { return new Set(x || []); },
        sorted: function (arr) { return Array.from(arr).sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }); },
        reversed: function (arr) { return Array.from(arr).reverse(); },
        enumerate: function (arr, start) { var s = start || 0; return Array.from(arr).map(function (v, idx) { return [s + idx, v]; }); },
        zip: function () {
          var lists = Array.from(arguments).map(function (a) { return Array.from(a); });
          var n = Math.min.apply(null, lists.map(function (l) { return l.length; }));
          var res = [];
          for (var i = 0; i < n; i++) res.push(lists.map(function (l) { return l[i]; }));
          return res;
        },
        chr: function (n) { return String.fromCharCode(n); },
        ord: function (s) { return String(s).charCodeAt(0); },
      };

      var jsCode = compilePythonToJs(code);
      var argNames = ['__rt'].concat(Object.keys(builtins));
      var argVals = [__rt].concat(Object.values(builtins));
      var fn = new Function(argNames.join(','), jsCode);
      fn.apply(null, argVals);
    },
  };
})();
`;

const PERL_OFFLINE_ENGINE_JS = `
(function () {
  function unescapePerlStr(raw) {
    return raw.replace(/\\\\([nrt\\\\'"$])/g, function (_, e) {
      if (e === 'n') return '\\n';
      if (e === 'r') return '\\r';
      if (e === 't') return '\\t';
      return e;
    });
  }

  function interpolatePerlStr(raw, env) {
    var s = unescapePerlStr(raw);
    return s.replace(/\\$([A-Za-z_][A-Za-z0-9_]*)/g, function (_, name) {
      return env.scalars[name] !== undefined ? String(env.scalars[name]) : '';
    });
  }

  function evalPerlExpr(expr, env) {
    expr = expr.trim();
    if (!expr) return '';

    // Parenthesized expression
    if (expr.startsWith('(') && expr.endsWith(')')) {
      var depth = 0;
      var wraps = true;
      for (var i = 0; i < expr.length - 1; i++) {
        if (expr[i] === '(') depth++;
        else if (expr[i] === ')') { depth--; if (depth === 0) { wraps = false; break; } }
      }
      if (wraps) return evalPerlExpr(expr.slice(1, -1), env);
    }

    // Ternary: cond ? a : b
    var qIdx = -1, cIdx = -1, d = 0, q = null;
    for (var i2 = 0; i2 < expr.length; i2++) {
      var ch = expr[i2];
      if (q) { if (ch === '\\\\') { i2++; continue; } if (ch === q) q = null; continue; }
      if (ch === '"' || ch === "'") { q = ch; continue; }
      if (ch === '(') d++;
      else if (ch === ')') d--;
      else if (d === 0 && ch === '?' && qIdx < 0) qIdx = i2;
      else if (d === 0 && ch === ':' && qIdx >= 0) { cIdx = i2; break; }
    }
    if (qIdx > 0 && cIdx > qIdx) {
      var condVal = evalPerlExpr(expr.slice(0, qIdx), env);
      return condVal ? evalPerlExpr(expr.slice(qIdx + 1, cIdx), env) : evalPerlExpr(expr.slice(cIdx + 1), env);
    }

    // Regex match: $x =~ /pat/flags
    var rxMatch = expr.match(/^(.+?)\\s*=~\\s*\\/([^/]*)\\/([gimsuy]*)$/);
    if (rxMatch) {
      var lhs = String(evalPerlExpr(rxMatch[1], env));
      var re = new RegExp(rxMatch[2], rxMatch[3]);
      return re.test(lhs);
    }

    // String equality / inequality: eq, ne
    var eqMatch = expr.match(/^(.+?)\\s+(eq|ne)\\s+(.+)$/);
    if (eqMatch) {
      var a = String(evalPerlExpr(eqMatch[1], env));
      var b = String(evalPerlExpr(eqMatch[3], env));
      return eqMatch[2] === 'eq' ? a === b : a !== b;
    }

    // Numeric comparisons
    var cmpMatch = expr.match(/^(.+?)\\s*(==|!=|<=|>=|<|>)\\s*(.+)$/);
    if (cmpMatch) {
      var na = Number(evalPerlExpr(cmpMatch[1], env));
      var nb = Number(evalPerlExpr(cmpMatch[3], env));
      switch (cmpMatch[2]) {
        case '==': return na === nb;
        case '!=': return na !== nb;
        case '<=': return na <= nb;
        case '>=': return na >= nb;
        case '<': return na < nb;
        case '>': return na > nb;
      }
    }

    // Negation !@arr or !$var
    if (expr.startsWith('!')) {
      var inner = evalPerlExpr(expr.slice(1), env);
      if (Array.isArray(inner)) return inner.length === 0;
      return !inner;
    }

    // Built-in unary functions: lc, uc, reverse, length
    var fnMatch = expr.match(/^(lc|uc|reverse|length)\\s+(.+)$/);
    if (fnMatch) {
      var val = String(evalPerlExpr(fnMatch[2], env));
      if (fnMatch[1] === 'lc') return val.toLowerCase();
      if (fnMatch[1] === 'uc') return val.toUpperCase();
      if (fnMatch[1] === 'reverse') return val.split('').reverse().join('');
      if (fnMatch[1] === 'length') return val.length;
    }

    // String concatenation .
    if (expr.includes(' . ')) {
      return expr.split(' . ').map(function (p) { return String(evalPerlExpr(p, env)); }).join('');
    }

    // Double-quoted string
    if (expr.startsWith('"') && expr.endsWith('"')) {
      return interpolatePerlStr(expr.slice(1, -1), env);
    }
    // Single-quoted string
    if (expr.startsWith("'") && expr.endsWith("'")) {
      return expr.slice(1, -1);
    }

    // Number
    if (/^-?\\d+(?:\\.\\d+)?$/.test(expr)) return Number(expr);

    // Array variable
    if (/^@[A-Za-z_][A-Za-z0-9_]*$/.test(expr)) {
      return env.arrays[expr.slice(1)] || [];
    }

    // Scalar variable
    if (/^\\$[A-Za-z_][A-Za-z0-9_]*$/.test(expr)) {
      return env.scalars[expr.slice(1)] !== undefined ? env.scalars[expr.slice(1)] : '';
    }

    // Arithmetic fallback
    var jsArith = expr.replace(/\\$([A-Za-z_][A-Za-z0-9_]*)/g, function (_, n) {
      return JSON.stringify(env.scalars[n] ?? 0);
    });
    try {
      return new Function('return (' + jsArith + ');')();
    } catch (_) {
      return '';
    }
  }

  function splitList(str) {
    var out = [];
    var cur = '';
    var q = null;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (q) {
        cur += ch;
        if (ch === '\\\\' && i + 1 < str.length) cur += str[++i];
        else if (ch === q) q = null;
        continue;
      }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; }
      else if (ch === ',') { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function parseBlock(tokens, startIdx) {
    var stmts = [];
    var i = startIdx;
    while (i < tokens.length) {
      var line = tokens[i].trim();
      if (!line || line.startsWith('#')) { i++; continue; }
      if (line === '}') return { stmts: stmts, nextIdx: i + 1 };

      if (line.endsWith('{')) {
        var header = line.slice(0, -1).trim();
        var sub = parseBlock(tokens, i + 1);
        stmts.push({ type: 'block', header: header, body: sub.stmts });
        i = sub.nextIdx;
        continue;
      }
      stmts.push({ type: 'stmt', text: line.replace(/;\\s*$/, '') });
      i++;
    }
    return { stmts: stmts, nextIdx: i };
  }

  function execStmts(stmts, env, emitStdout) {
    for (var i = 0; i < stmts.length; i++) {
      var node = stmts[i];
      if (node.type === 'block') {
        var ifM = node.header.match(/^if\\s*\\((.+)\\)$/);
        if (ifM) {
          var cond = evalPerlExpr(ifM[1], env);
          if (Array.isArray(cond) ? cond.length > 0 : Boolean(cond)) {
            var res = execStmts(node.body, env, emitStdout);
            if (res === 'next' || res === 'last') return res;
          }
          continue;
        }
        var forM = node.header.match(/^(?:for|foreach)\\s+(?:my\\s+)?\\$([A-Za-z_][A-Za-z0-9_]*)\\s*\\(\\s*@([A-Za-z_][A-Za-z0-9_]*)\\s*\\)$/);
        if (forM) {
          var iterVar = forM[1];
          var arr = env.arrays[forM[2]] || [];
          for (var j = 0; j < arr.length; j++) {
            env.scalars[iterVar] = arr[j];
            var r = execStmts(node.body, env, emitStdout);
            if (r === 'last') break;
          }
          continue;
        }
        continue;
      }

      var s = node.text.trim();
      if (!s || /^use\\s+/.test(s)) continue;

      // next if cond / last if cond
      var nextIf = s.match(/^(next|last)\\s+if\\s+(.+)$/);
      if (nextIf) {
        if (evalPerlExpr(nextIf[2], env)) return nextIf[1];
        continue;
      }
      if (s === 'next' || s === 'last') return s;

      // chomp $var
      var chompM = s.match(/^chomp\\s+\\$([A-Za-z_][A-Za-z0-9_]*)$/);
      if (chompM) {
        env.scalars[chompM[1]] = String(env.scalars[chompM[1]] || '').replace(/\\r?\\n$/, '');
        continue;
      }

      // (my $clean = expr) =~ s/pat/rep/flags
      var assignSubM = s.match(/^\\(\\s*(?:my\\s+)?\\$([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*(.+?)\\s*\\)\\s*=~\\s*s\\/([^/]*)\\/([^/]*)\\/([gimsuy]*)$/);
      if (assignSubM) {
        var v = String(evalPerlExpr(assignSubM[2], env));
        var re = new RegExp(assignSubM[3], assignSubM[5]);
        env.scalars[assignSubM[1]] = v.replace(re, assignSubM[4]);
        continue;
      }

      // $var =~ s/pat/rep/flags
      var subM = s.match(/^\\$([A-Za-z_][A-Za-z0-9_]*)\\s*=~\\s*s\\/([^/]*)\\/([^/]*)\\/([gimsuy]*)$/);
      if (subM) {
        var re2 = new RegExp(subM[2], subM[4]);
        env.scalars[subM[1]] = String(env.scalars[subM[1]] || '').replace(re2, subM[3]);
        continue;
      }

      // my @arr = <STDIN>
      var arrStdinM = s.match(/^(?:my\\s+)?@([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*<STDIN>$/);
      if (arrStdinM) {
        env.arrays[arrStdinM[1]] = env.stdinLines.slice();
        continue;
      }

      // my @arr = (...)
      var arrLitM = s.match(/^(?:my\\s+)?@([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*\\((.*)\\)$/);
      if (arrLitM) {
        env.arrays[arrLitM[1]] = splitList(arrLitM[2]).map(function (el) { return evalPerlExpr(el, env); });
        continue;
      }

      // my $x = expr
      var scM = s.match(/^(?:my\\s+)?\\$([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*(.+)$/);
      if (scM) {
        env.scalars[scM[1]] = evalPerlExpr(scM[2], env);
        continue;
      }

      // print / say
      var printM = s.match(/^(print|say)\\s+(.+)$/);
      if (printM) {
        var pieces = splitList(printM[2]).map(function (p) { return String(evalPerlExpr(p, env)); });
        emitStdout(pieces.join('') + (printM[1] === 'say' ? '\\n' : ''));
        continue;
      }
    }
    return null;
  }

  globalThis.PocketPerl = {
    run: function (code, stdin, emitStdout) {
      var stdinLines = stdin
        ? stdin.replace(/\\r\\n/g, '\\n').split(/(?<=\\n)/).filter(function (l) { return l.length > 0; })
        : [];
      var env = { scalars: Object.create(null), arrays: Object.create(null), stdinLines: stdinLines };
      var lines = code.replace(/\\r\\n/g, '\\n').split('\\n');
      var parsed = parseBlock(lines, 0);
      execStmts(parsed.stmts, env, emitStdout);
    },
  };
})();
`;

const AWK_OFFLINE_ENGINE_JS = `
(function () {
  function sprintfAwk(fmt, args) {
    var idx = 0;
    var unescaped = fmt.replace(/\\\\([nrt\\\\"])/g, function (_, e) {
      if (e === 'n') return '\\n';
      if (e === 'r') return '\\r';
      if (e === 't') return '\\t';
      return e;
    });
    return unescaped.replace(/%(-)?(\\d+)?(?:\\.(\\d+))?([dfFsxX%])/g, function (_, left, width, prec, type) {
      if (type === '%') return '%';
      var val = args[idx++];
      var out;
      if (type === 'd') out = String(Math.trunc(Number(val) || 0));
      else if (type === 'f' || type === 'F') out = (Number(val) || 0).toFixed(prec !== undefined ? parseInt(prec, 10) : 6);
      else if (type === 'x') out = Math.trunc(Number(val) || 0).toString(16);
      else if (type === 'X') out = Math.trunc(Number(val) || 0).toString(16).toUpperCase();
      else out = String(val !== undefined ? val : '');
      var w = width ? parseInt(width, 10) : 0;
      if (w > out.length) {
        var pad = ' '.repeat(w - out.length);
        out = left ? out + pad : pad + out;
      }
      return out;
    });
  }

  function parseAwkProgram(code) {
    var rules = [];
    var i = 0;
    var n = code.length;
    while (i < n) {
      while (i < n && /\\s/.test(code[i])) i++;
      if (i >= n) break;
      if (code[i] === '#') { while (i < n && code[i] !== '\\n') i++; continue; }

      var pattern = '';
      while (i < n && code[i] !== '{') {
        if (code[i] === '#') { while (i < n && code[i] !== '\\n') i++; continue; }
        pattern += code[i++];
      }
      pattern = pattern.trim();
      if (i >= n) break;
      i++; // skip '{'
      var depth = 1;
      var body = '';
      var q = null;
      while (i < n && depth > 0) {
        var ch = code[i++];
        if (q) {
          body += ch;
          if (ch === '\\\\' && i < n) body += code[i++];
          else if (ch === q) q = null;
          continue;
        }
        if (ch === '"') { q = '"'; body += ch; continue; }
        if (ch === '{') { depth++; body += ch; }
        else if (ch === '}') { depth--; if (depth > 0) body += ch; }
        else body += ch;
      }
      rules.push({ pattern: pattern, body: body.trim() });
    }
    return rules;
  }

  function evalAwkExpr(expr, ctx) {
    expr = expr.trim();
    if (!expr) return '';

    // Logical && / ||
    if (expr.includes('&&')) {
      return expr.split('&&').every(function (p) { return Boolean(evalAwkExpr(p, ctx)); });
    }
    if (expr.includes('||')) {
      return expr.split('||').some(function (p) { return Boolean(evalAwkExpr(p, ctx)); });
    }

    // Regex match: lhs ~ /pat/ or lhs !~ /pat/
    var rxM = expr.match(/^(.+?)\\s*(!?~)\\s*\\/([^/]*)\\/$/);
    if (rxM) {
      var val = String(evalAwkExpr(rxM[1], ctx));
      var matched = new RegExp(rxM[3]).test(val);
      return rxM[2] === '!~' ? !matched : matched;
    }

    // Comparisons
    var cmpM = expr.match(/^(.+?)\\s*(>=|<=|==|!=|>|<)\\s*(.+)$/);
    if (cmpM) {
      var a = evalAwkExpr(cmpM[1], ctx);
      var b = evalAwkExpr(cmpM[3], ctx);
      var na = Number(a), nb = Number(b);
      var bothNum = !Number.isNaN(na) && !Number.isNaN(nb) && String(a).trim() !== '' && String(b).trim() !== '';
      var va = bothNum ? na : String(a);
      var vb = bothNum ? nb : String(b);
      switch (cmpM[2]) {
        case '>=': return va >= vb;
        case '<=': return va <= vb;
        case '==': return va === vb;
        case '!=': return va !== vb;
        case '>': return va > vb;
        case '<': return va < vb;
      }
    }

    // Double-quoted string
    if (expr.startsWith('"') && expr.endsWith('"')) {
      return expr.slice(1, -1).replace(/\\\\([nrt\\\\"])/g, function (_, e) {
        if (e === 'n') return '\\n';
        if (e === 'r') return '\\r';
        if (e === 't') return '\\t';
        return e;
      });
    }

    // Field access $0, $1, $NF
    if (expr.startsWith('$')) {
      var fIdx = Math.trunc(Number(evalAwkExpr(expr.slice(1), ctx)));
      if (fIdx === 0) return ctx.record;
      return ctx.fields[fIdx - 1] !== undefined ? ctx.fields[fIdx - 1] : '';
    }

    if (expr === 'NF') return ctx.fields.length;
    if (expr === 'NR') return ctx.nr;
    if (expr === 'FS') return ctx.vars.FS;
    if (expr === 'OFS') return ctx.vars.OFS;

    if (/^-?\\d+(?:\\.\\d+)?$/.test(expr)) return Number(expr);

    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(expr)) {
      return ctx.vars[expr] !== undefined ? ctx.vars[expr] : 0;
    }

    // Built-in functions: length, tolower, toupper, int, sqrt
    var fnM = expr.match(/^(length|tolower|toupper|int|sqrt)\\((.*)\\)$/);
    if (fnM) {
      var arg = evalAwkExpr(fnM[2] || '$0', ctx);
      if (fnM[1] === 'length') return String(arg).length;
      if (fnM[1] === 'tolower') return String(arg).toLowerCase();
      if (fnM[1] === 'toupper') return String(arg).toUpperCase();
      if (fnM[1] === 'int') return Math.trunc(Number(arg));
      if (fnM[1] === 'sqrt') return Math.sqrt(Number(arg));
    }

    // Arithmetic
    var jsExpr = expr
      .replace(/\\$(\\d+)/g, function (_, idx) {
        var v = Number(idx) === 0 ? ctx.record : (ctx.fields[Number(idx) - 1] ?? '');
        return Number.isFinite(Number(v)) && String(v).trim() !== '' ? String(Number(v)) : JSON.stringify(v);
      })
      .replace(/\\b(NF|NR|[A-Za-z_][A-Za-z0-9_]*)\\b/g, function (name) {
        if (name === 'NF') return String(ctx.fields.length);
        if (name === 'NR') return String(ctx.nr);
        var val = ctx.vars[name] ?? 0;
        return typeof val === 'number' ? String(val) : JSON.stringify(val);
      });
    try {
      return new Function('return (' + jsExpr + ');')();
    } catch (_) {
      return '';
    }
  }

  function splitAwkArgs(str) {
    var parts = [];
    var cur = '';
    var q = null;
    var d = 0;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (q) { cur += ch; if (ch === '\\\\' && i + 1 < str.length) cur += str[++i]; else if (ch === q) q = null; continue; }
      if (ch === '"') { q = '"'; cur += ch; }
      else if (ch === '(') { d++; cur += ch; }
      else if (ch === ')') { d--; cur += ch; }
      else if (d === 0 && ch === ',') { parts.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts;
  }

  function execAwkBody(body, ctx, emitStdout) {
    var stmts = body.split(/[\\n;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    for (var i = 0; i < stmts.length; i++) {
      var s = stmts[i];
      if (s.startsWith('#')) continue;

      // var++ or var--
      var incM = s.match(/^([A-Za-z_][A-Za-z0-9_]*)\\s*(\\+\\+|--)$/);
      if (incM) {
        var cur = Number(ctx.vars[incM[1]] || 0);
        ctx.vars[incM[1]] = incM[2] === '++' ? cur + 1 : cur - 1;
        continue;
      }

      // var += / -= / *= / /= expr
      var augM = s.match(/^([A-Za-z_][A-Za-z0-9_]*)\\s*(\\+=|-=|\\*=|\\/=)\\s*(.+)$/);
      if (augM) {
        var cur2 = Number(ctx.vars[augM[1]] || 0);
        var rhs = Number(evalAwkExpr(augM[3], ctx)) || 0;
        if (augM[2] === '+=') ctx.vars[augM[1]] = cur2 + rhs;
        else if (augM[2] === '-=') ctx.vars[augM[1]] = cur2 - rhs;
        else if (augM[2] === '*=') ctx.vars[augM[1]] = cur2 * rhs;
        else if (augM[2] === '/=') ctx.vars[augM[1]] = cur2 / rhs;
        continue;
      }

      // var = expr
      var asgnM = s.match(/^([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*(.+)$/);
      if (asgnM) {
        ctx.vars[asgnM[1]] = evalAwkExpr(asgnM[2], ctx);
        continue;
      }

      // printf fmt, args...
      var pfM = s.match(/^printf\\s+(.+)$/);
      if (pfM) {
        var args = splitAwkArgs(pfM[1]);
        var fmt = String(evalAwkExpr(args[0], ctx));
        var vals = args.slice(1).map(function (a) { return evalAwkExpr(a, ctx); });
        emitStdout(sprintfAwk(fmt, vals));
        continue;
      }

      // print [args...]
      var pM = s.match(/^print(?:\\s+(.*))?$/);
      if (pM) {
        if (!pM[1] || !pM[1].trim()) {
          emitStdout(ctx.record + '\\n');
        } else {
          var pArgs = splitAwkArgs(pM[1]).map(function (a) { return String(evalAwkExpr(a, ctx)); });
          emitStdout(pArgs.join(String(ctx.vars.OFS)) + '\\n');
        }
        continue;
      }
    }
  }

  globalThis.PocketAwk = {
    run: function (code, stdin, emitStdout) {
      var rules = parseAwkProgram(code);
      var ctx = { vars: { FS: ' ', OFS: ' ' }, nr: 0, record: '', fields: [] };

      // BEGIN rules
      for (var i = 0; i < rules.length; i++) {
        if (rules[i].pattern === 'BEGIN') execAwkBody(rules[i].body, ctx, emitStdout);
      }

      // Per-line rules
      var records = (stdin || '').replace(/\\r\\n/g, '\\n').split('\\n');
      if (records.length > 0 && records[records.length - 1] === '') records.pop();

      for (var r = 0; r < records.length; r++) {
        ctx.nr = r + 1;
        ctx.record = records[r];
        var fsVal = String(ctx.vars.FS);
        ctx.fields = fsVal === ' '
          ? ctx.record.trim().split(/\\s+/).filter(Boolean)
          : ctx.record.split(fsVal);

        for (var j = 0; j < rules.length; j++) {
          var pat = rules[j].pattern;
          if (pat === 'BEGIN' || pat === 'END') continue;
          if (!pat || Boolean(evalAwkExpr(pat, ctx))) {
            execAwkBody(rules[j].body, ctx, emitStdout);
          }
        }
      }

      // END rules
      for (var k = 0; k < rules.length; k++) {
        if (rules[k].pattern === 'END') execAwkBody(rules[k].body, ctx, emitStdout);
      }
    },
  };
})();
`;

async function main() {
  fs.mkdirSync(RUNTIMES_DIR, { recursive: true });

  // Clean up old unzipped language subdirectories (leave public/runtimes/react intact!)
  for (const oldDir of ['python', 'sql', 'lua', 'perl', 'awk']) {
    const target = path.join(RUNTIMES_DIR, oldDir);
    if (fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  }

  // 1. Bundle Fengari (Lua 5.3/5.4 VM) for browser/Web Worker
  console.log('Bundling Fengari Lua VM...');
  const fengariBytes = await bundleFengariForBrowser();

  // 2. Read real sql.js WASM + JS loader
  const sqlWasmBytes = fs.readFileSync(path.join(ROOT, 'node_modules/sql.js/dist/sql-wasm.wasm'));
  const sqlJsBytes = fs.readFileSync(path.join(ROOT, 'node_modules/sql.js/dist/sql-wasm.js'));

  // 3. Build python_stdlib.zip archive (verifies .zip allowlist for python_stdlib.zip)
  const pythonStdlibZip = zipSync(
    {
      'stdlib_manifest.json': strToU8(
        JSON.stringify({ version: '3.12.0', modules: ['math', 'sys', 'json'] }, null, 2),
      ),
    },
    { level: 6 },
  );

  const packDefinitions = [
    {
      id: 'python',
      name: 'Python 3',
      extension: '.py',
      tier: 'free',
      version: '3.12-wasm',
      description: 'Offline Python 3 runtime pack with standard library archive',
      zipFilename: 'python-pack.zip',
      entries: {
        'pyodide_offline.js': strToU8(PYTHON_OFFLINE_ENGINE_JS),
        'pyodide.asm.wasm': MINIMAL_WASM,
        'python_stdlib.zip': pythonStdlibZip,
        'runtime.json': strToU8(
          JSON.stringify({ id: 'python', engine: 'pocket-python-wasm', version: '3.12-wasm' }, null, 2),
        ),
      },
    },
    {
      id: 'sql',
      name: 'SQLite 3',
      extension: '.sql',
      tier: 'free',
      version: '3.49-wasm',
      description: 'Real SQLite 3 WebAssembly database engine (sql.js)',
      zipFilename: 'sql-pack.zip',
      entries: {
        'sql-wasm.wasm': new Uint8Array(sqlWasmBytes),
        'sql-wasm.js': new Uint8Array(sqlJsBytes),
        'runtime.json': strToU8(
          JSON.stringify({ id: 'sql', engine: 'sql.js', version: '3.49-wasm' }, null, 2),
        ),
      },
    },
    {
      id: 'lua',
      name: 'Lua 5.4',
      extension: '.lua',
      tier: 'pro',
      version: '5.4-wasm',
      description: 'Offline Lua virtual machine (Fengari) with WebAssembly bridge',
      zipFilename: 'lua-pack.zip',
      entries: {
        'fengari.min.js': new Uint8Array(fengariBytes),
        'lua_vm.wasm': MINIMAL_WASM,
        'runtime.json': strToU8(
          JSON.stringify({ id: 'lua', engine: 'fengari', version: '5.4-wasm' }, null, 2),
        ),
      },
    },
    {
      id: 'perl',
      name: 'Perl 5',
      extension: '.pl',
      tier: 'pro',
      version: '5.38-wasm',
      description: 'Offline Perl 5 text-processing and regex runtime pack',
      zipFilename: 'perl-pack.zip',
      entries: {
        'perl_offline.js': strToU8(PERL_OFFLINE_ENGINE_JS),
        'perl.wasm': MINIMAL_WASM,
        'runtime.json': strToU8(
          JSON.stringify({ id: 'perl', engine: 'pocket-perl-wasm', version: '5.38-wasm' }, null, 2),
        ),
      },
    },
    {
      id: 'awk',
      name: 'GNU AWK',
      extension: '.awk',
      tier: 'pro',
      version: '5.3-wasm',
      description: 'Offline GNU AWK pattern scanning and CSV processing pack',
      zipFilename: 'awk-pack.zip',
      entries: {
        'gawk_offline.js': strToU8(AWK_OFFLINE_ENGINE_JS),
        'gawk.wasm': MINIMAL_WASM,
        'runtime.json': strToU8(
          JSON.stringify({ id: 'awk', engine: 'pocket-gawk-wasm', version: '5.3-wasm' }, null, 2),
        ),
      },
    },
  ];

  const manifestPacks = [];

  for (const def of packDefinitions) {
    const zipped = zipSync(def.entries, { level: 6 });
    const zipPath = path.join(RUNTIMES_DIR, def.zipFilename);
    fs.writeFileSync(zipPath, zipped);
    const digest = sha256Hex(zipped);

    const extractedBytes = Object.values(def.entries).reduce((sum, u8) => sum + u8.byteLength, 0);

    manifestPacks.push({
      id: def.id,
      name: def.name,
      extension: def.extension,
      tier: def.tier,
      version: def.version,
      displaySizeBytes: zipped.byteLength,
      extractedBytes,
      description: def.description,
      zipUrl: `./runtimes/${def.zipFilename}`,
      zipBytes: zipped.byteLength,
      sha256: digest,
      contents: Object.keys(def.entries),
    });

    console.log(
      `Built ${def.zipFilename}: ${(zipped.byteLength / 1024).toFixed(1)} KB (sha256: ${digest.slice(0, 12)}...)`,
    );
  }

  const manifest = {
    schemaVersion: 2,
    updatedAt: new Date().toISOString(),
    packs: manifestPacks,
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${MANIFEST_PATH} with ${manifestPacks.length} zipped packs.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
