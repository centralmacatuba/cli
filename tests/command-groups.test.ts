import { describe, expect, it } from "vitest";
import { Command } from "commander";
import { registerCompletionCommands } from "../src/commands/completion.js";
import { registerHostCommands } from "../src/commands/host.js";
import { registerMcraftCommands } from "../src/commands/mcraft.js";
import { registerMonitorCommands } from "../src/commands/monitor.js";
import { registerStatusCommands } from "../src/commands/status.js";
import { registerUpdateCommands } from "../src/commands/update.js";

describe("ecosystem command groups", () => {
  it("registers the global operational commands", () => {
    const program = new Command().option("--json");
    registerStatusCommands(program);
    registerMonitorCommands(program);
    registerCompletionCommands(program);
    registerUpdateCommands(program);
    expect(program.commands.map((command) => command.name())).toEqual(["status", "monitor", "completion", "update"]);
  });

  it("registers Mcraft network, maps, mods and P2P without exposing Voice Chat", () => {
    const program = new Command().option("--json");
    registerMcraftCommands(program);
    const mcraft = program.commands.find((command) => command.name() === "mcraft")!;
    expect(mcraft.commands.map((command) => command.name())).toEqual(["network", "maps", "mods", "signal", "p2p"]);
    expect(mcraft.commands.find((command) => command.name() === "network")?.commands.map((command) => command.name()))
      .toEqual(["status", "list", "get", "verify"]);
  });

  it("registers read-only HOST health and status commands", () => {
    const program = new Command().option("--json");
    registerHostCommands(program);
    const host = program.commands.find((command) => command.name() === "host")!;
    expect(host.commands.map((command) => command.name())).toEqual(["status", "doctor", "api"]);
    expect(host.commands.find((command) => command.name() === "api")?.commands.map((command) => command.name())).toEqual(["health"]);
  });
});
