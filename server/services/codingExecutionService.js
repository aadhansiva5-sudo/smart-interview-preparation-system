const { execFile } = require('child_process');
const http = require('http');
const https = require('https');

const SUPPORTED_LANGUAGES = new Set(['python', 'java', 'cpp']);

// Standard Judge0 CE language IDs
const JUDGE0_LANG_IDS = {
  python: 71, // Python (3.8+)
  java: 62,   // Java (OpenJDK 13+)
  cpp: 54     // C++ (GCC 9+)
};

function normalizeLanguage(lang) {
  const l = String(lang || 'python').trim().toLowerCase();
  if (l === 'c++' || l === 'cpp') return 'cpp';
  if (l === 'java') return 'java';
  return 'python';
}

function toCamelCase(snakeName) {
  return String(snakeName || 'solve').replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

/**
 * Python stdin-driven multi-case JSON harness (runs inside Judge0 or isolated Docker).
 */
function buildPythonRunnerScript(code, functionName, testCases) {
  const harness = [
    'import json, time, sys',
    `__user_code = ${JSON.stringify(code)}`,
    `__fn_name = ${JSON.stringify(functionName || '')}`,
    `__cases = json.loads(${JSON.stringify(JSON.stringify(testCases || []))})`,
    'ns = {}',
    'try:',
    '    exec(compile(__user_code, "<submission>", "exec"), ns)',
    'except SyntaxError as e:',
    '    print(json.dumps({"status": "Syntax Error", "overallPassed": False, "log": f"SyntaxError: {e.msg} (line {e.lineno})", "compilerError": f"SyntaxError: {e.msg} at line {e.lineno}", "testResults": []}))',
    '    sys.exit(0)',
    'except Exception as e:',
    '    print(json.dumps({"status": "Runtime Error", "overallPassed": False, "log": f"{type(e).__name__}: {e}", "runtimeError": f"{type(e).__name__}: {e}", "testResults": []}))',
    '    sys.exit(0)',
    'target_fn = ns.get(__fn_name) if __fn_name else None',
    'if not callable(target_fn):',
    '    funcs = [v for k, v in ns.items() if callable(v) and not k.startswith("__")]',
    '    target_fn = funcs[0] if len(funcs) == 1 else None',
    'if not callable(target_fn):',
    '    msg = f"Expected function \\"{__fn_name}\\" to be defined." if __fn_name else "No callable solution function found."',
    '    print(json.dumps({"status": "Wrong Answer", "overallPassed": False, "log": msg, "testResults": [{"testCase": i+1, "isHidden": bool(c.get("isHidden")), "input": json.dumps(c.get("input")), "expectedOutput": json.dumps(c.get("expected_output")), "actualOutput": "None", "passed": False, "error": msg} for i, c in enumerate(__cases)]}))',
    '    sys.exit(0)',
    'results = []',
    'all_passed = True',
    'total_ms = 0.0',
    'for idx, tc in enumerate(__cases):',
    '    inp = tc.get("input")',
    '    exp = tc.get("expected_output")',
    '    t0 = time.perf_counter()',
    '    try:',
    '        arg = list(inp) if isinstance(inp, list) else inp',
    '        actual = target_fn(arg)',
    '        dt_ms = round((time.perf_counter() - t0) * 1000, 3)',
    '        total_ms += dt_ms',
    '        passed = (actual == exp) and (type(actual) is type(exp) or (isinstance(actual, (int, float)) and isinstance(exp, (int, float)) and not isinstance(actual, bool) and not isinstance(exp, bool)))',
    '        err = None',
    '    except Exception as e:',
    '        dt_ms = round((time.perf_counter() - t0) * 1000, 3)',
    '        total_ms += dt_ms',
    '        actual = None',
    '        passed = False',
    '        err = f"{type(e).__name__}: {e}"',
    '    if not passed:',
    '        all_passed = False',
    '    results.append({"testCase": idx + 1, "isHidden": bool(tc.get("isHidden")), "input": json.dumps(inp), "expectedOutput": json.dumps(exp), "actualOutput": json.dumps(actual) if err is None else "Execution Error", "passed": passed, "runtimeMs": dt_ms, "error": err})',
    'any_rt = any(r.get("error") for r in results)',
    'status = "Accepted" if all_passed else ("Runtime Error" if any_rt and not all_passed else "Wrong Answer")',
    'print(json.dumps({"status": status, "overallPassed": all_passed, "runtimeMs": round(total_ms, 2), "log": "All test cases passed!" if all_passed else "Some test cases failed.", "testResults": results}))'
  ].join('\n');
  return harness;
}

/**
 * Wraps Java Solution class with a multi-case Main harness supporting String, int, int[], List<String>, etc.
 */
function buildJavaHarnessCode(userCode, functionName, testCases) {
  const javaMethod = toCamelCase(functionName || 'solve');
  const cleanUser = String(userCode || '').replace(/public\s+class\s+Solution/g, 'class Solution');

  const escapeJavaStr = (s) => JSON.stringify(String(s ?? ''));
  const caseInvokeLines = (testCases || []).map((tc, idx) => {
    const inp = tc.input;
    const exp = tc.expected_output;
    let argDecl = '';
    let invokeArg = '';
    if (typeof inp === 'string') {
      argDecl = `String arg${idx} = ${escapeJavaStr(inp)};`;
      invokeArg = `arg${idx}`;
    } else if (typeof inp === 'number') {
      argDecl = `int arg${idx} = ${Math.trunc(inp)};`;
      invokeArg = `arg${idx}`;
    } else if (Array.isArray(inp)) {
      if (inp.every(x => typeof x === 'number')) {
        argDecl = `int[] arg${idx} = new int[]{${inp.map(n => Math.trunc(n)).join(',')}};`;
        invokeArg = `arg${idx}`;
      } else {
        const strItems = inp.map(x => escapeJavaStr(x)).join(',');
        argDecl = `java.util.List<String> arg${idx} = java.util.Arrays.asList(${strItems});`;
        invokeArg = `arg${idx}`;
      }
    } else {
      argDecl = `String arg${idx} = ${escapeJavaStr(JSON.stringify(inp))};`;
      invokeArg = `arg${idx}`;
    }

    return `
      try {
        ${argDecl}
        long t0 = System.nanoTime();
        Object res = Solution.${javaMethod}(${invokeArg});
        double ms = (System.nanoTime() - t0) / 1000000.0;
        String actJson = toJsonVal(res);
        String expJson = ${escapeJavaStr(JSON.stringify(exp))};
        boolean ok = normalizeJson(actJson).equals(normalizeJson(expJson));
        System.out.println("TC_JSON:" + ${idx + 1} + ":" + (ok ? "1" : "0") + ":" + String.format(java.util.Locale.US, "%.2f", ms) + ":" + actJson);
      } catch (Throwable ex) {
        System.out.println("TC_ERR:" + ${idx + 1} + ":" + ex.getClass().getSimpleName() + ": " + String.valueOf(ex.getMessage()).replace('\\n', ' '));
      }`;
  }).join('\n');

  return `import java.util.*;
${cleanUser}

public class Main {
  static String normalizeJson(String s) {
    return s == null ? "null" : s.replaceAll("\\\\s+", "");
  }
  static String toJsonVal(Object v) {
    if (v == null) return "null";
    if (v instanceof Boolean || v instanceof Number) return String.valueOf(v);
    if (v instanceof String) {
      String esc = ((String) v).replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"");
      return "\\"" + esc + "\\"";
    }
    if (v instanceof int[]) {
      int[] arr = (int[]) v;
      StringBuilder sb = new StringBuilder("[");
      for (int i = 0; i < arr.length; i++) { if (i > 0) sb.append(","); sb.append(arr[i]); }
      return sb.append("]").toString();
    }
    if (v instanceof Collection) {
      StringBuilder sb = new StringBuilder("[");
      int i = 0;
      for (Object item : (Collection<?>) v) { if (i++ > 0) sb.append(","); sb.append(toJsonVal(item)); }
      return sb.append("]").toString();
    }
    return "\\"" + String.valueOf(v) + "\\"";
  }
  public static void main(String[] args) {
${caseInvokeLines}
  }
}`;
}

/**
 * Wraps C++ function with a multi-case main() JSON output harness.
 */
function buildCppHarnessCode(userCode, functionName, testCases) {
  const cppFn = toCamelCase(functionName || 'solve');
  const cleanUser = String(userCode || '').replace(/\bint\s+main\s*\([^)]*\)\s*\{[\s\S]*$/m, '');

  const lines = (testCases || []).map((tc, idx) => {
    const inp = tc.input;
    let argStmt = '';
    if (typeof inp === 'string') {
      argStmt = `std::string arg${idx} = ${JSON.stringify(inp)};`;
    } else if (typeof inp === 'number') {
      argStmt = `int arg${idx} = ${Math.trunc(inp)};`;
    } else if (Array.isArray(inp)) {
      if (inp.every(x => typeof x === 'number')) {
        argStmt = `std::vector<int> arg${idx} = {${inp.map(n => Math.trunc(n)).join(',')}};`;
      } else {
        argStmt = `std::vector<std::string> arg${idx} = {${inp.map(x => JSON.stringify(String(x))).join(',')}};`;
      }
    } else {
      argStmt = `std::string arg${idx} = ${JSON.stringify(String(inp))};`;
    }
    return `  {
    ${argStmt}
    auto t0 = std::chrono::steady_clock::now();
    auto res = ${cppFn}(arg${idx});
    double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
    std::cout << "TC_JSON:${idx + 1}:0:" << std::fixed << std::setprecision(2) << ms << ":" << _toJson(res) << "\\n";
  }`;
  }).join('\n');

  return `#include <iostream>
#include <vector>
#include <string>
#include <sstream>
#include <chrono>
#include <iomanip>

${cleanUser}

inline std::string _toJson(const std::string& s) {
  std::string out = "\\"";
  for (char c : s) {
    if (c == '\\\\' || c == '\\"') out += '\\\\';
    out += c;
  }
  return out + "\\"";
}
inline std::string _toJson(bool b) { return b ? "true" : "false"; }
inline std::string _toJson(int v) { return std::to_string(v); }
inline std::string _toJson(long long v) { return std::to_string(v); }
inline std::string _toJson(double v) { std::ostringstream ss; ss << v; return ss.str(); }
template<typename T>
std::string _toJson(const std::vector<T>& vec) {
  std::string out = "[";
  for (size_t i = 0; i < vec.size(); ++i) {
    if (i > 0) out += ",";
    out += _toJson(vec[i]);
  }
  return out + "]";
}

int main() {
${lines}
  return 0;
}`;
}

function parseLineProtocolResults(stdoutText, testCases) {
  const lines = String(stdoutText || '').split(/\r?\n/).filter(Boolean);
  const byIdx = new Map();
  lines.forEach(line => {
    if (line.startsWith('TC_JSON:')) {
      const m = line.match(/^TC_JSON:(\d+):([01]):([\d.]+):(.*)$/);
      if (m) {
        const idx = parseInt(m[1], 10);
        byIdx.set(idx, {
          actualOutput: m[4].trim(),
          runtimeMs: parseFloat(m[3]) || 0
        });
      }
    } else if (line.startsWith('TC_ERR:')) {
      const m = line.match(/^TC_ERR:(\d+):(.*)$/);
      if (m) {
        const idx = parseInt(m[1], 10);
        byIdx.set(idx, {
          actualOutput: 'Execution Error',
          error: m[2].trim(),
          runtimeMs: 0
        });
      }
    }
  });

  const normalize = (s) => String(s || '').replace(/\s+/g, '');
  let allPassed = true;
  let totalMs = 0;
  let anyRuntimeErr = false;

  const testResults = (testCases || []).map((tc, i) => {
    const num = i + 1;
    const entry = byIdx.get(num);
    const expStr = JSON.stringify(tc.expected_output);
    const actStr = entry ? entry.actualOutput : 'No Output';
    const passed = !!entry && !entry.error && normalize(actStr) === normalize(expStr);
    if (!passed) allPassed = false;
    if (entry?.error) anyRuntimeErr = true;
    totalMs += entry?.runtimeMs || 0;

    return {
      testCase: num,
      isHidden: Boolean(tc.isHidden),
      input: JSON.stringify(tc.input),
      expectedOutput: expStr,
      actualOutput: actStr,
      passed,
      runtimeMs: entry?.runtimeMs || 0,
      error: entry?.error || null
    };
  });

  const status = allPassed ? 'Accepted' : (anyRuntimeErr ? 'Runtime Error' : 'Wrong Answer');
  return {
    status,
    overallPassed: allPassed,
    runtimeMs: Math.round(totalMs * 100) / 100,
    log: allPassed ? 'All test cases passed!' : 'Some test cases failed.',
    testResults
  };
}

function sanitizeHiddenFields(evaluation) {
  if (!evaluation || !Array.isArray(evaluation.testResults)) return evaluation;
  return {
    ...evaluation,
    testResults: evaluation.testResults.map(tc => {
      if (!tc.isHidden) return tc;
      return {
        ...tc,
        input: '[Hidden Test Input]',
        expectedOutput: tc.passed ? '[Hidden Expected]' : '[Hidden Expected]',
        actualOutput: tc.passed ? 'Matched' : (tc.error ? 'Execution Error' : 'Mismatch on hidden case')
      };
    })
  };
}

/**
 * Calls Judge0 API cleanly (base64_encoded=false or encoded cleanly) with resource caps.
 */
function executeViaJudge0(judge0BaseUrl, language, submittedCode, functionName, testCases) {
  return new Promise((resolve) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(judge0BaseUrl);
    } catch {
      return resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'Invalid JUDGE0_API_URL configured.', testResults: [] });
    }

    const langId = JUDGE0_LANG_IDS[language] || JUDGE0_LANG_IDS.python;
    let sourceCode = '';
    if (language === 'java') sourceCode = buildJavaHarnessCode(submittedCode, functionName, testCases);
    else if (language === 'cpp') sourceCode = buildCppHarnessCode(submittedCode, functionName, testCases);
    else sourceCode = buildPythonRunnerScript(submittedCode, functionName, testCases);

    const payload = JSON.stringify({
      language_id: langId,
      source_code: sourceCode,
      cpu_time_limit: 2.5,
      wall_time_limit: 5.0,
      memory_limit: 128000,
      enable_network: false
    });

    const basePath = parsedUrl.pathname.replace(/\/$/, '');
    const reqPath = `${basePath}/submissions?base64_encoded=false&wait=true`;
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    };
    const apiKey = (process.env.JUDGE0_API_KEY || '').trim();
    const apiHost = (process.env.JUDGE0_API_HOST || '').trim();
    if (apiKey) {
      if (apiHost) {
        headers['X-RapidAPI-Key'] = apiKey;
        headers['X-RapidAPI-Host'] = apiHost;
      } else {
        headers['X-Auth-Token'] = apiKey;
      }
    }

    const client = parsedUrl.protocol === 'https:' ? https : http;
    const req = client.request({
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
      path: reqPath,
      method: 'POST',
      headers,
      timeout: 12000
    }, (res) => {
      let body = '';
      res.on('data', c => { body += c; });
      res.on('end', () => {
        if (res.statusCode && res.statusCode >= 500) {
          return resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'Judge0 execution service error.', testResults: [] });
        }
        try {
          const j = JSON.parse(body);
          const statusId = j.status?.id;
          const statusDesc = j.status?.description || 'Executed';
          const runtimeMs = j.time ? Math.round(parseFloat(j.time) * 1000 * 10) / 10 : null;
          const memoryKb = j.memory ? parseInt(j.memory, 10) : null;

          // 6 = Compilation Error
          if (statusId === 6 || j.compile_output) {
            const compErr = String(j.compile_output || j.stderr || 'Compilation failed').trim();
            return resolve({
              status: 'Compilation Error',
              overallPassed: false,
              compilerError: compErr,
              runtimeMs,
              memoryKb,
              log: compErr,
              testResults: []
            });
          }

          // 5 = Time Limit Exceeded
          if (statusId === 5) {
            return resolve({
              status: 'Time Limit Exceeded',
              overallPassed: false,
              runtimeMs: runtimeMs || 2500,
              memoryKb,
              log: 'Execution exceeded Judge0 CPU/wall time limit.',
              testResults: (testCases || []).map((tc, i) => ({
                testCase: i + 1,
                isHidden: Boolean(tc.isHidden),
                input: JSON.stringify(tc.input),
                expectedOutput: JSON.stringify(tc.expected_output),
                actualOutput: 'Timeout',
                passed: false,
                error: 'Time Limit Exceeded'
              }))
            });
          }

          // 7-12 = Runtime Errors
          if (statusId >= 7) {
            const rtErr = String(j.stderr || statusDesc || 'Runtime Error').trim();
            return resolve({
              status: 'Runtime Error',
              overallPassed: false,
              runtimeError: rtErr,
              runtimeMs,
              memoryKb,
              log: rtErr,
              testResults: []
            });
          }

          if (language === 'python') {
            const parsed = JSON.parse(String(j.stdout || '').trim());
            return resolve({
              ...parsed,
              runtimeMs: runtimeMs ?? parsed.runtimeMs,
              memoryKb
            });
          }

          const lineRes = parseLineProtocolResults(j.stdout, testCases);
          return resolve({
            ...lineRes,
            runtimeMs: runtimeMs ?? lineRes.runtimeMs,
            memoryKb
          });
        } catch (err) {
          return resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'Invalid Judge0 response payload.', testResults: [] });
        }
      });
    });

    req.on('error', () => resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'Could not reach Judge0 execution service.', testResults: [] }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 'Time Limit Exceeded', overallPassed: false, log: 'Execution timed out waiting for Judge0 sandbox.', testResults: [] });
    });
    req.write(payload);
    req.end();
  });
}

function callExternalSandbox(sandboxUrl, language, submittedCode, functionName, testCases) {
  return new Promise((resolve) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(sandboxUrl);
    } catch {
      return resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'Invalid CODING_SANDBOX_URL configured.', testResults: [] });
    }

    const postData = JSON.stringify({ language, code: submittedCode, functionName, testCases });
    const client = parsedUrl.protocol === 'https:' ? https : http;
    const req = client.request({
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
      path: `${parsedUrl.pathname}${parsedUrl.search}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData) },
      timeout: 7000
    }, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode && res.statusCode >= 500) {
          return resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'External code execution sandbox returned a server error.', testResults: [] });
        }
        try {
          const data = JSON.parse(body);
          if (data && Array.isArray(data.testResults) && data.status) {
            return resolve(data);
          }
        } catch {}
        return resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'External code execution sandbox returned an invalid response.', testResults: [] });
      });
    });

    req.on('error', () => resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'Could not reach external code execution sandbox service.', testResults: [] }));
    req.on('timeout', () => {
      req.destroy();
      resolve({
        status: 'Time Limit Exceeded',
        overallPassed: false,
        log: 'Code execution timed out in external sandbox.',
        testResults: (testCases || []).map((tc, i) => ({
          testCase: i + 1,
          isHidden: Boolean(tc.isHidden),
          input: JSON.stringify(tc.input),
          expectedOutput: JSON.stringify(tc.expected_output),
          actualOutput: 'Timeout',
          passed: false,
          error: 'Time Limit Exceeded'
        }))
      });
    });
    req.write(postData);
    req.end();
  });
}

function checkDockerAvailable() {
  return new Promise((resolve) => {
    execFile('docker', ['info', '--format', '{{.ServerVersion}}'], { timeout: 2000 }, (err, stdout) => {
      resolve(!err && !!String(stdout || '').trim());
    });
  });
}

function runInDockerPythonContainer(submittedCode, functionName, testCases) {
  return new Promise((resolve) => {
    const dockerImage = process.env.CODING_DOCKER_IMAGE || 'python:3.11-alpine';
    const script = buildPythonRunnerScript(submittedCode, functionName, testCases);
    const args = [
      'run', '--rm', '--network=none', '--read-only',
      '--memory=64m', '--memory-swap=64m', '--cpus=0.5', '--pids-limit=32',
      '--cap-drop=ALL', '--security-opt=no-new-privileges', '-u', '65534:65534',
      dockerImage, 'python', '-I', '-c', script
    ];

    execFile('docker', args, { timeout: 6000, maxBuffer: 512 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        if (err.killed || err.signal === 'SIGTERM') {
          return resolve({
            status: 'Time Limit Exceeded',
            overallPassed: false,
            log: 'Execution exceeded the 6-second isolated container timeout.',
            testResults: (testCases || []).map((tc, i) => ({
              testCase: i + 1,
              isHidden: Boolean(tc.isHidden),
              input: JSON.stringify(tc.input),
              expectedOutput: JSON.stringify(tc.expected_output),
              actualOutput: 'Timeout',
              passed: false,
              error: 'Time Limit Exceeded'
            }))
          });
        }
        return resolve({
          sandboxUnavailable: true,
          status: 'Sandbox Unavailable',
          overallPassed: false,
          log: `Isolated Python container execution failed: ${stderr ? stderr.trim() : err.message}`,
          testResults: []
        });
      }

      try {
        return resolve(JSON.parse(String(stdout || '').trim()));
      } catch {
        return resolve({ sandboxUnavailable: true, status: 'Sandbox Unavailable', overallPassed: false, log: 'Isolated sandbox returned invalid JSON.', testResults: [] });
      }
    });
  });
}

/**
 * Primary isolated execution entrypoint. Never executes student code inside Express host.
 */
async function executeCodeIsolated({ language = 'python', submittedCode, functionName, testCases, hideHiddenInputs = true }) {
  const normLang = normalizeLanguage(language);
  const judge0Url = (process.env.JUDGE0_API_URL || '').trim();
  const sandboxUrl = (process.env.CODING_SANDBOX_URL || '').trim();

  let rawEval = null;
  if (judge0Url) {
    rawEval = await executeViaJudge0(judge0Url, normLang, submittedCode, functionName, testCases);
  } else if (sandboxUrl) {
    rawEval = await callExternalSandbox(sandboxUrl, normLang, submittedCode, functionName, testCases);
  } else if (process.env.CODING_DOCKER_ENABLED !== 'false' && normLang === 'python') {
    const dockerOk = await checkDockerAvailable();
    if (dockerOk) {
      rawEval = await runInDockerPythonContainer(submittedCode, functionName, testCases);
    }
  }

  if (!rawEval) {
    return {
      sandboxUnavailable: true,
      status: 'Sandbox Unavailable',
      overallPassed: false,
      log: 'Secure isolated code execution service is unavailable on this server (configure JUDGE0_API_URL, CODING_SANDBOX_URL, or Docker). Direct host execution is disabled for security.',
      testResults: []
    };
  }

  return hideHiddenInputs ? sanitizeHiddenFields(rawEval) : rawEval;
}

function getSandboxCapabilities() {
  const judge0Configured = Boolean((process.env.JUDGE0_API_URL || '').trim());
  const externalConfigured = Boolean((process.env.CODING_SANDBOX_URL || '').trim());
  return {
    judge0Configured,
    externalConfigured,
    supportedLanguages: ['python', 'java', 'cpp'],
    provider: judge0Configured ? 'Judge0 Isolated API' : (externalConfigured ? 'External Sandbox Runner' : 'Isolated Docker / Configure Judge0')
  };
}

module.exports = {
  SUPPORTED_LANGUAGES,
  normalizeLanguage,
  executeCodeIsolated,
  getSandboxCapabilities
};
