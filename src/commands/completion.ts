import { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { API_COMMANDS } from "../generated/api-operations.js";
import { t } from "../core/i18n.js";

const ROOT = ["language", "id", "api", "doctor", "config", "status", "monitor", "mcraft", "host", "wiki", "forum", "integrations", "completion", "update", "self-update", "version"];
const VALUE_OPTIONS = ["--profile", "--group", "--filter", "--limit", "--q", "--software", "--cursor", "--category", "--prefix", "--tag", "--manager", "--output", "--param", "--format", "--year", "--service"];
const SUBCOMMANDS: Record<string, string[]> = {
  language: ["set"],
  version: [],
  id: ["login", "whoami", "logout", "status", "verify"],
  api: ["health", "status", "servicos", "services", "endpoints", "jornal", "mapa", "calendario", "sos"],
  config: ["path", "get", "list", "validate", "set"],
  monitor: ["status", "services", "incidents", "history", "verify"],
  "monitor history": ["--service"],
  mcraft: ["network", "maps", "mods", "signal", "p2p"],
  "mcraft network": ["status", "list", "search", "get", "verify"],
  "mcraft network status": [],
  "mcraft network list": ["--limit", "--q", "--software", "--available-only", "--cursor"],
  "mcraft network search": ["--limit", "--software", "--available-only", "--cursor"],
  "mcraft network get": [],
  "mcraft network verify": [],
  "mcraft maps": ["list", "search", "get", "verify"],
  "mcraft maps list": ["--limit", "--category", "--tag"],
  "mcraft maps search": ["--limit", "--category", "--tag"],
  "mcraft mods": ["list", "search", "get", "verify"],
  "mcraft mods list": ["--limit", "--category", "--tag"],
  "mcraft mods search": ["--limit", "--category", "--tag"],
  "mcraft signal": ["status", "verify"],
  "mcraft p2p": ["status", "verify"],
  host: ["status", "doctor", "api"],
  "host api": ["health"],
  wiki: ["status", "search", "page", "pages", "categories", "verify"],
  "wiki status": [],
  "wiki search": ["--limit"],
  "wiki page": [],
  "wiki pages": ["--prefix", "--limit", "--cursor"],
  "wiki categories": ["--limit", "--cursor"],
  "wiki verify": [],
  forum: ["status", "categories", "topics", "search", "topic", "verify"],
  "forum status": [],
  "forum categories": [],
  "forum topics": ["--category", "--limit"],
  "forum search": ["--limit"],
  "forum topic": [],
  "forum verify": [],
  completion: ["bash", "zsh", "fish", "powershell"],
  update: ["check", "install"],
  "update install": ["--manager"],
  "self-update": ["--manager"],
  doctor: ["--fix"],
  integrations: ["list", "--filter"],
  "integrations list": ["--filter"],
  "config list": ["--all-profiles"],

};

SUBCOMMANDS["api services"] = ["list", "search", "export"];
SUBCOMMANDS["api services list"] = ["--param", "--output"];
SUBCOMMANDS["api services search"] = ["--param", "--output"];
SUBCOMMANDS["api services export"] = ["--param", "--output"];

// Extend API completion from the same generated catalog used by Commander.
for (const operation of API_COMMANDS) {
  const segments = operation.command.split(" ");
  let parent = "api";
  for (const segment of segments) {
    const children = SUBCOMMANDS[parent] ?? (SUBCOMMANDS[parent] = []);
    if (!children.includes(segment)) children.push(segment);
    parent += ` ${segment}`;
  }
  if (!SUBCOMMANDS[parent]) SUBCOMMANDS[parent] = [];
}

export function getCompletionCandidates(previousWords: string[]): string[] {
  let path = "";
  let skipValue = false;
  for (const word of previousWords) {
    if (!word) continue;
    if (skipValue) { skipValue = false; continue; }
    const [flag, inlineValue] = word.split("=", 2);
    if (VALUE_OPTIONS.includes(flag!)) {
      if (inlineValue === undefined) skipValue = true;
      continue;
    }
    if (word.startsWith("-")) continue;
    if (!path) {
      if (ROOT.includes(word)) path = word;
      continue;
    }
    if ((SUBCOMMANDS[path] ?? []).includes(word)) path += " " + word;
  }
  return Object.hasOwn(SUBCOMMANDS, path) ? SUBCOMMANDS[path]! : ROOT;
}

function transitionCases(shell: "bash" | "zsh" | "powershell"): string {
  const rootCases = ROOT.map((value) => {
    if (shell === "powershell") return "    ':" + value + "' { $path = '" + value + "' }";
    return '    ":' + value + '") path="' + value + '" ;;';
  });
  return [...rootCases, ...Object.entries(SUBCOMMANDS).flatMap(([parent, values]) =>
    values.filter((value) => !value.startsWith("-")).map((value) => {
      const next = parent ? parent + " " + value : value;
      const key = (parent ? parent : "") + ":" + value;
      if (shell === "bash" || shell === "zsh") return '    "' + key + '") path="' + next + '" ;;';
      return "    '" + key + "' { $path = '" + next + "' }";
    }),
  )].join("\n");
}

function candidateCases(shell: "bash" | "zsh" | "powershell"): string {
  return Object.entries(SUBCOMMANDS).map(([path, values]) => {
    const joined = values.join(" ");
    if (shell === "bash") return '    "' + path + '") words="' + joined + '" ;;';
    if (shell === "zsh") return values.length ? '    "' + path + '") _values command ' + joined + " ;;" : '    "' + path + '") return 0 ;;';
    return "    '" + path + "' { @(" + values.map((value) => "'" + value + "'").join(", ") + ") }";
  }).join("\n");
}

function bash(): string {
  return [
    "_cm_complete() {",
    '  local cur="$' + '{COMP_WORDS[COMP_CWORD]}" path="" words="' + ROOT.join(" ") + '" i word skip=0',
    "  for ((i=1; i<COMP_CWORD; i++)); do",
    '    word="$' + '{COMP_WORDS[i]}"',
    '    if ((skip)); then skip=0; continue; fi',
    "    case \"$word\" in " + VALUE_OPTIONS.join("|") + ") skip=1; continue ;; esac",
    '    case "$path:$word" in',
    transitionCases("bash"),
    "    esac",
    "  done",
    '  case "$path" in',
    candidateCases("bash"),
    "    *) ;;",
    "  esac",
    '  COMPREPLY=( $(compgen -W "$words" -- "$cur") )',
    "}",
    "complete -F _cm_complete cm centralmacatuba",
    "",
  ].join("\n");
}

function zsh(): string {
  return [
    "#compdef cm centralmacatuba",
    "_cm() {",
    "  local path='' word skip=0 i",
    "  for ((i=2; i<CURRENT; i++)); do",
    "    word=$words[i]",
    "    if ((skip)); then skip=0; continue; fi",
    "    case $word in " + VALUE_OPTIONS.join("|") + ") skip=1; continue ;; esac",
    '    case "$path:$word" in',
    transitionCases("zsh"),
    "    esac",
    "  done",
    '  case "$path" in',
    candidateCases("zsh"),
    "    *) _values command " + ROOT.join(" ") + " ;;",
    "  esac",
    "}",
    "compdef _cm cm centralmacatuba",
    "",
  ].join("\n");
}

function fish(): string {
  const transitions = [
    ...ROOT.map((value) => "      case ':" + value + "'; set path '" + value + "'"),
    ...Object.entries(SUBCOMMANDS).flatMap(([parent, values]) =>
    values.filter((value) => !value.startsWith("-")).map((value) => {
      const key = (parent ? parent : "") + ":" + value;
      const next = parent ? parent + " " + value : value;
      return "      case '" + key + "'; set path '" + next + "'";
    }),
  ),
  ].join("\n");
  const entries = Object.entries(SUBCOMMANDS).map(([path, values]) =>
    "complete -c cm -c centralmacatuba -f -n 'test (__cm_cli_path) = \"" + path + "\"' -a '" + values.join(" ") + "'",
  );
  return [
    "function __cm_cli_path",
    "  set -l tokens (commandline -opc)",
    "  set -l path ''",
    "  set -l skip 0",
    "  for word in $tokens[2..-1]",
    "    if test $skip -eq 1; set skip 0; continue; end",
    "    switch $word",
    ...VALUE_OPTIONS.map((option) => "      case '" + option + "'; set skip 1; continue"),
    "    end",
    "    switch \"$path:$word\"",
    transitions,
    "    end",
    "  end",
    "  echo $path",
    "end",
    "complete -c cm -c centralmacatuba -f -n 'test -z (__cm_cli_path)' -a '" + ROOT.join(" ") + "'",
    ...entries,
    "",
  ].join("\n");
}

function powershell(): string {
  const root = ROOT.map((value) => "'" + value + "'").join(", ");
  return [
    "Register-ArgumentCompleter -CommandName cm,centralmacatuba -ScriptBlock {",
    "  param($commandName, $parameterName, $wordToComplete, $commandAst, $fakeBoundParameters)",
    "  $elements = @($commandAst.CommandElements | ForEach-Object { $_.ToString() })",
    "  $last = $elements.Count",
    "  if ($wordToComplete -ne '' -and $last -gt 1) { $last-- }",
    "  $path = ''",
    "  $skip = $false",
    "  for ($i = 1; $i -lt $last; $i++) {",
    "    $word = $elements[$i]",
    "    if ($skip) { $skip = $false; continue }",
    "    $flag = $word.Split('=')[0]",
    "    if (@(" + VALUE_OPTIONS.map((value) => "'" + value + "'").join(", ") + ") -contains $flag) { if (-not $word.Contains('=')) { $skip = $true }; continue }",
    '    switch ($path + ":" + $word) {',
    transitionCases("powershell"),
    "    }",
    "  }",
    "  $candidates = switch ($path) {",
    candidateCases("powershell"),
    "    default { @(" + root + ") }",
    "  }",
    '  $candidates | Where-Object { $_ -like "$wordToComplete*" } |',
    "    ForEach-Object { [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_) }",
    "}",
    "",
  ].join("\n");
}

export function generateCompletionScript(shell: string): string {
  const generators: Record<string, () => string> = { bash, zsh, fish, powershell };
  const generate = generators[shell.toLowerCase()];
  if (!generate) throw new Error("Invalid shell. Use bash, zsh, fish or powershell.");
  return generate();
}

export function registerCompletionCommands(program: Command): void {
  program.command("completion").description(t("completion.description"))
    .argument("<shell>", "bash, zsh, fish ou powershell")
    .action((shell: string) => {
      writeOutput(generateCompletionScript(shell), { json: false });
    });
}
