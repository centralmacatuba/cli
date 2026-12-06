import { Command } from "commander";
import { writeOutput } from "../core/output.js";

const COMMANDS = ["language", "id", "api", "doctor", "config", "status", "monitor", "mcraft", "host", "completion", "update"];

function bash(): string {
  const words = COMMANDS.join(" ");
  return "_cm_complete() {\n" +
    '  local cur="$' + "{COMP_WORDS[COMP_CWORD]}" + '"\n' +
    '  COMPREPLY=( $(compgen -W "' + words + '" -- "$cur") )\n' +
    "}\ncomplete -F _cm_complete cm centralmacatuba\n";
}

function zsh(): string {
  return "#compdef cm centralmacatuba\n_arguments '1:command:(" + COMMANDS.join(" ") + ")'\n";
}

function fish(): string {
  return COMMANDS.map((command) =>
    "complete -c cm -f -a " + command + "\ncomplete -c centralmacatuba -f -a " + command,
  ).join("\n") + "\n";
}

function powershell(): string {
  const words = COMMANDS.map((command) => "'" + command + "'").join(", ");
  return "Register-ArgumentCompleter -CommandName cm,centralmacatuba -ScriptBlock {\n" +
    "  param($commandName, $parameterName, $wordToComplete, $commandAst, $fakeBoundParameters)\n" +
    "  @(" + words + ") | Where-Object { $_ -like \"$wordToComplete*\" } |\n" +
    "    ForEach-Object { [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_) }\n" +
    "}\n";
}

export function registerCompletionCommands(program: Command): void {
  program.command("completion").description("gerar autocompletar para o shell")
    .argument("<shell>", "bash, zsh, fish ou powershell")
    .action((shell: string) => {
      const generators: Record<string, () => string> = { bash, zsh, fish, powershell };
      const generate = generators[shell.toLowerCase()];
      if (!generate) throw new Error("Shell inválido. Use bash, zsh, fish ou powershell.");
      writeOutput(generate(), { json: false });
    });
}
