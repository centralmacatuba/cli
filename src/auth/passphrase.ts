import { password } from "@inquirer/prompts";
import { CliError } from "../core/errors.js";

export async function resolveVaultPassphrase(confirmNew = false): Promise<string> {
  const fromEnvironment = process.env.CM_ID_PASSPHRASE;
  if (fromEnvironment) {
    if (fromEnvironment.length < 12) {
      throw new CliError("CM_ID_PASSPHRASE must contain at least 12 characters.", 2);
    }
    return fromEnvironment;
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new CliError(
      "A terminal passphrase prompt is required. Set CM_ID_PASSPHRASE for non-interactive use.",
      2,
    );
  }

  const first = await password({
    message: confirmNew ? "Create a passphrase for the encrypted CM ID vault (12+ characters)" : "CM ID vault passphrase",
    mask: "*",
  }, { output: process.stderr });
  if (first.length < 12) throw new CliError("The vault passphrase must contain at least 12 characters.", 2);

  if (confirmNew) {
    const confirmation = await password({ message: "Confirm the vault passphrase", mask: "*" }, { output: process.stderr });
    if (first !== confirmation) throw new CliError("Passphrases do not match.", 2);
  }
  return first;
}
