import { Command } from "commander";
import { writeOutput } from "../core/output.js";

const ROOT = ["language", "id", "api", "doctor", "config", "status", "monitor", "mcraft", "host", "wiki", "forum", "integrations", "completion", "update", "self-update", "version"];
const SUBCOMMANDS: Record<string, string[]> = {
  id: ["login", "whoami", "logout", "status", "verify"],
  api: ["health", "status", "servicos", "services", "endpoints", "jornal", "mapa", "calendario", "sos"],
  config: ["path", "get", "list", "validate", "set"],
  monitor: ["status", "services", "incidents", "history", "verify"],
  "monitor history": ["--service"],
  mcraft: ["network", "maps", "mods", "signal", "p2p"],
  "mcraft network": ["status", "list", "search", "get", "verify", "--limit", "--q", "--software", "--available-only", "--cursor"],\n  "mcraft network search": ["--limit", "--software", "--available-only", "--cursor"],
  "mcraft maps": ["list", "search", "get", "verify", "--limit", "--category", "--tag"],
  "mcraft mods": ["list", "search", "get", "verify", "--limit", "--category", "--tag"],
  "mcraft signal": ["status", "verify"],
  "mcraft p2p": ["status", "verify"],
  host: ["status", "doctor", "api"],
  "host api": ["health"],
  wiki: ["status", "search", "page", "pages", "categories", "verify"],
  forum: ["status", "categories", "topics", "search", "topic", "verify"],
  completion: ["bash", "zsh", "fish", "powershell"],
  update: ["check", "install"],
  "update install": ["--manager"],
  "self-update": ["--manager"],
  doctor: ["--fix"],
  integrations: ["list", "--filter"],\n  "integrations list": ["--filter"],
  "config list": ["--all-profiles"],
};

export function getCompletionCandidates(previousWords: string[]): string[] {
  const path = previousWords.filter((word) => word && !word.startsWith("-")).join(" ");
  return SUBCOMMANDS[path] ?? ROOT;
}

function bash(): string {
  const cases = Object.entries(SUBCOMMANDS).map(([path, values]) =>
    '    "' + path + '") words="' + values.join(" ") + '" ;;',
  ).join("\n");
  return [
    "_cm_complete() {",
    '  local cur="$' + '{COMP_WORDS[COMP_CWORD]}" path="" words="' + ROOT.join(" ") + '" i',
    "  for ((i=1; i<COMP_CWORD; i++)); do",
    '    [[ "$' + '{COMP_WORDS[i]}" == -* ]] || path="$' + '{path:+$path }$' + '{COMP_WORDS[i]}"',
    "  done",
    '  case "$path" in',
    cases,
    "    *) ;;",
    "  esac",
    '  COMPREPLY=( $(compgen -W "$words" -- "$cur") )',
    "}",
    "complete -F _cm_complete cm centralmacatuba",
    "",
  ].join("\n");
}

function zsh(): string {
  const cases = Object.entries(SUBCOMMANDS).map(([path, values]) =>
    '  "' + path + '") _values command ' + values.join(" ") + " ;;",
  ).join("\n");
  return "#compdef cm centralmacatuba\nlocal path\npath=\"$' + '{(j: :)words[2,CURRENT-1]}\"\ncase \"$path\" in\n" +
    cases + "\n  *) _values command " + ROOT.join(" ") + " ;;\nesac\n";
}

function fish(): string {
  const root = "complete -c cm -c centralmacatuba -f -n '__fish_use_subcommand' -a '" + ROOT.join(" ") + "'";
  const nested = Object.entries(SUBCOMMANDS).map(([path, values]) => {
    const conditions = path.split(" ").map((part) => "__fish_seen_subcommand_from " + part).join("; and ");
    return "complete -c cm -c centralmacatuba -f -n '" + conditions + "' -a '" + values.join(" ") + "'";
  });
  return [root, ...nested].join("\n") + "\n";
}

function powershell(): string {
  const root = ROOT.map((value) => "'" + value + "'").join(", ");
  const cases = Object.entries(SUBCOMMANDS).map(([path, values]) =>
    "    '" + path + "' { @(" + values.map((value) => "'" + value + "'").join(", ") + ") }",
  ).join("\n");
  return "Register-ArgumentCompleter -CommandName cm,centralmacatuba -ScriptBlock {\n" +
    "  param($commandName, $parameterName, $wordToComplete, $commandAst, $fakeBoundParameters)\n" +
    "  $elements = @($commandAst.CommandElements | ForEach-Object { $_.ToString() })\n" +
    "  $path = @($elements | Select-Object -Skip 1 | Select-Object -SkipLast 1) -join ' '\n" +
    "  $candidates = switch ($path) {\n" + cases + "\n    default { @(" + root + ") }\n  }\n" +
    '  $candidates | Where-Object { $_ -like "$wordToComplete*" } |\n' +
    "    ForEach-Object { [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_) }\n" +
    "}\n";
}

export function registerCompletionCommands(program: Command): void {
  program.command("completion").description("gerar autocompletar contextual para o shell")
    .argument("<shell>", "bash, zsh, fish ou powershell")
    .action((shell: string) => {
      const generators: Record<string, () => string> = { bash, zsh, fish, powershell };
      const generate = generators[shell.toLowerCase()];
      if (!generate) throw new Error("Shell inválido. Use bash, zsh, fish ou powershell.");
      writeOutput(generate(), { json: false });
    });
}
