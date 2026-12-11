import { mkdtemp, readFile, rm, stat, mkdir, writeFile, utimes } from "node:fs/promises";
import { tmpdir, hostname } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { decryptTokens, deleteVault, encryptTokens, loadTokens, saveTokens, withVaultLock, readAuthGeneration, advanceAuthGeneration, type StoredTokens } from "../src/auth/vault.js";

const passphrase = "a-strong-test-passphrase";
const tokens: StoredTokens = {
  access_token: "access-token-value",
  token_type: "Bearer",
  expires_at: 1_900_000_000_000,
  id_token: "id-token-value",
  refresh_token: "refresh-token-value",
  scope: "openid profile email",
};
const directories: string[] = [];

afterEach(async () => {
  await Promise.all(directories.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

describe("encrypted CM ID vault", () => {
  it("uses an atomic generation counter to cancel in-flight device logins", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-generation-"));
    directories.push(directory);
    const generationPath = join(directory, "generation.json");
    expect(await readAuthGeneration(generationPath)).toBe(0);
    expect(await advanceAuthGeneration(generationPath)).toBe(1);
    expect(await advanceAuthGeneration(generationPath)).toBe(2);
    expect(await readAuthGeneration(generationPath)).toBe(2);
  });

  it("preserves a pending logout marker inside the encrypted vault", () => {
    const pending = { ...tokens, logout_pending: true };
    expect(decryptTokens(encryptTokens(pending, passphrase), passphrase)).toEqual(pending);
  });

  it("encrypts tokens without writing their plaintext into the envelope", () => {
    const envelope = encryptTokens(tokens, passphrase);
    const serialized = JSON.stringify(envelope);
    expect(serialized).not.toContain(tokens.access_token);
    expect(serialized).not.toContain(tokens.refresh_token);
    expect(decryptTokens(envelope, passphrase)).toEqual(tokens);
  });

  it("rejects an incorrect passphrase", () => {
    const envelope = encryptTokens(tokens, passphrase);
    expect(() => decryptTokens(envelope, "a-different-passphrase")).toThrow(/Unable to decrypt/);
  });

  it("persists the encrypted vault with restrictive file permissions", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-vault-"));
    directories.push(directory);
    const path = join(directory, "credentials", "id.vault.json");
    await saveTokens(tokens, passphrase, path);
    const serialized = await readFile(path, "utf8");
    expect(serialized).not.toContain(tokens.access_token);
    expect(await loadTokens(passphrase, path)).toEqual(tokens);
    if (process.platform !== "win32") {
      expect((await stat(path)).mode & 0o777).toBe(0o600);
    }
    await deleteVault(path);
    await expect(loadTokens(passphrase, path)).rejects.toThrow();
  });

  it("rejects truncated AES-GCM authentication tags", () => {
    const envelope = encryptTokens(tokens, passphrase);
    const truncated = { ...envelope, tag: Buffer.from(envelope.tag, "base64").subarray(0, 8).toString("base64") };
    expect(() => decryptTokens(truncated, passphrase)).toThrow(/Unable to decrypt/);
  });

  it("creates a fresh credentials directory before acquiring its lock", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-vault-lock-"));
    directories.push(directory);
    const path = join(directory, "new", "credentials", "id.vault.json");
    await expect(withVaultLock(async () => "locked", path)).resolves.toBe("locked");
  });

  it("recovers a vault lock left by a process that has exited", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-vault-stale-lock-"));
    directories.push(directory);
    const path = join(directory, "credentials", "id.vault.json");
    const lockPath = `${path}.lock`;
    await mkdir(lockPath, { recursive: true });
    await writeFile(join(lockPath, "owner.json"), JSON.stringify({
      pid: 99_999_999,
      host: hostname(),
      token: "stale-owner",
      createdAt: Date.now() - 60 * 60_000,
    }));
    const stale = new Date(Date.now() - 60 * 60_000);
    await utimes(lockPath, stale, stale);
    await expect(withVaultLock(async () => "recovered", path)).resolves.toBe("recovered");
  });

  it("recovers an abandoned recovery lock as well as the stale vault lock", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-vault-recovery-lock-"));
    directories.push(directory);
    const path = join(directory, "credentials", "id.vault.json");
    const lockPath = `${path}.lock`;
    const recoveryPath = `${lockPath}.recovery`;
    const stale = new Date(Date.now() - 60 * 60_000);
    await mkdir(lockPath, { recursive: true });
    await writeFile(join(lockPath, "owner.json"), JSON.stringify({
      pid: 99_999_999, host: hostname(), token: "dead-main-lock", createdAt: stale.getTime(),
    }));
    await utimes(lockPath, stale, stale);
    await mkdir(recoveryPath, { recursive: true });
    await writeFile(join(recoveryPath, "owner.json"), JSON.stringify({
      pid: 99_999_999, host: hostname(), token: "dead-recovery-lock", createdAt: stale.getTime(),
    }));
    await utimes(recoveryPath, stale, stale);
    await expect(withVaultLock(async () => "recovered", path)).resolves.toBe("recovered");
  });

  it("requires a sufficiently long passphrase", () => {
    expect(() => encryptTokens(tokens, "short")).toThrow(/at least 12 characters/);
  });
});
