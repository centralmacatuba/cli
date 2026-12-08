import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { chmod, mkdir, readFile, rename, writeFile, rmdir, stat, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { homedir, hostname } from "node:os";
import { randomUUID } from "node:crypto";

export interface StoredTokens {
  access_token: string;
  token_type: string;
  expires_at: number;
  id_token: string;
  refresh_token?: string;
  scope?: string;
  issuer?: string;
  client_id?: string;
  identity?: { sub: string; name?: string; preferred_username?: string; email?: string; email_verified?: boolean; locale?: string };
  logout_pending?: boolean;
}

interface EncryptedVault {
  version: 1;
  kdf: "scrypt";
  cipher: "aes-256-gcm";
  salt: string;
  iv: string;
  tag: string;
  ciphertext: string;
}

export function getVaultPath(): string {
  const configRoot = process.env.XDG_CONFIG_HOME?.trim() || join(homedir(), ".config");
  return join(configRoot, "centralmacatuba", "credentials", "id.vault.json");
}
export async function readAuthGeneration(path = `${getVaultPath()}.generation.json`): Promise<number> {
  try {
    const parsed: unknown = JSON.parse(await readFile(path, "utf8"));
    if (!parsed || typeof parsed !== "object" || !("generation" in parsed) ||
        !Number.isSafeInteger((parsed as { generation?: unknown }).generation) ||
        (parsed as { generation: number }).generation < 0) {
      throw new CliError("The CM ID login generation file is invalid.", 2);
    }
    return (parsed as { generation: number }).generation;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return 0;
    throw error;
  }
}

export async function advanceAuthGeneration(path = `${getVaultPath()}.generation.json`): Promise<number> {
  const current = await readAuthGeneration(path);
  if (current >= Number.MAX_SAFE_INTEGER) throw new CliError("The CM ID login generation counter is exhausted.", 2);
  const next = current + 1;
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const temporaryPath = `${path}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath, `${JSON.stringify({ generation: next })}\\n`, {
      encoding: "utf8", mode: 0o600, flag: "wx",
    });
    await rename(temporaryPath, path);
  } finally {
    await unlink(temporaryPath).catch(() => undefined);
  }
  return next;
}


export function encryptTokens(tokens: StoredTokens, passphrase: string): EncryptedVault {
  validatePassphrase(passphrase);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = scryptSync(passphrase, salt, 32);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  let ciphertext: Buffer;
  let tag: Buffer;
  try {
    ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(tokens), "utf8"),
      cipher.final(),
    ]);
    tag = cipher.getAuthTag();
  } finally {
    key.fill(0);
  }
  return {
    version: 1,
    kdf: "scrypt",
    cipher: "aes-256-gcm",
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

export function decryptTokens(envelope: EncryptedVault, passphrase: string): StoredTokens {
  validatePassphrase(passphrase);
  if (envelope.version !== 1 || envelope.kdf !== "scrypt" || envelope.cipher !== "aes-256-gcm") {
    throw new Error("Unsupported credential vault format.");
  }
  try {
    const tag = Buffer.from(envelope.tag, "base64");
    if (tag.length !== 16) throw new Error("Invalid AES-GCM authentication tag length.");
    const key = scryptSync(passphrase, Buffer.from(envelope.salt, "base64"), 32);
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(envelope.iv, "base64"), { authTagLength: 16 });
    decipher.setAuthTag(tag);
    let plaintext: string;
    try {
      plaintext = Buffer.concat([
        decipher.update(Buffer.from(envelope.ciphertext, "base64")),
        decipher.final(),
      ]).toString("utf8");
    } finally {
      key.fill(0);
    }
    const tokens: unknown = JSON.parse(plaintext);
    if (!tokens || typeof tokens !== "object" ||
        typeof (tokens as StoredTokens).access_token !== "string" ||
        typeof (tokens as StoredTokens).id_token !== "string" ||
        typeof (tokens as StoredTokens).expires_at !== "number" ||
        ((tokens as StoredTokens).logout_pending !== undefined && typeof (tokens as StoredTokens).logout_pending !== "boolean") ||
        !Number.isFinite((tokens as StoredTokens).expires_at) ||
        !Number.isFinite(new Date((tokens as StoredTokens).expires_at).getTime())) {
      throw new Error("Invalid token payload.");
    }
    return tokens as StoredTokens;
  } catch {
    throw new Error("Unable to decrypt the CM ID credential vault. Check your passphrase.");
  }
}

export async function saveTokens(tokens: StoredTokens, passphrase: string, path = getVaultPath()): Promise<void> {
  const directory = dirname(path);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") await chmod(directory, 0o700);
  const temporary = `${path}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`;
  const data = `${JSON.stringify(encryptTokens(tokens, passphrase), null, 2)}\n`;
  await writeFile(temporary, data, { encoding: "utf8", mode: 0o600 });
  await chmod(temporary, 0o600);
  await rename(temporary, path);
}

export async function loadTokens(passphrase: string, path = getVaultPath()): Promise<StoredTokens> {
  const raw = await readFile(path, "utf8");
  const envelope: unknown = JSON.parse(raw);
  if (!envelope || typeof envelope !== "object") throw new Error("Invalid credential vault.");
  return decryptTokens(envelope as EncryptedVault, passphrase);
}

export async function deleteVault(path = getVaultPath()): Promise<void> {
  const { unlink } = await import("node:fs/promises");
  try {
    await unlink(path);
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
  }
}

function validatePassphrase(passphrase: string): void {
  if (typeof passphrase !== "string" || passphrase.length < 12) {
    throw new Error("The vault passphrase must contain at least 12 characters.");
  }
}

export async function withVaultLock<T>(operation: () => Promise<T>, path = getVaultPath()): Promise<T> {
  const directory = dirname(path);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") await chmod(directory, 0o700);

  const lockPath = `${path}.lock`;
  const ownerPath = join(lockPath, "owner.json");
  const recoveryPath = `${lockPath}.recovery`;
  const owner = { pid: process.pid, host: hostname(), token: randomUUID(), createdAt: Date.now() };
  const deadline = Date.now() + 15 * 60_000;
  let acquired = false;

  const processIsAlive = (pid: number): boolean => {
    try { process.kill(pid, 0); return true; }
    catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ESRCH") return false;
      return true; // EPERM still means the process exists.
    }
  };

  while (!acquired) {
    try {
      await mkdir(lockPath, { mode: 0o700 });
      await writeFile(ownerPath, JSON.stringify(owner), { encoding: "utf8", flag: "wx", mode: 0o600 });
      acquired = true;
      break;
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) {
        // If we created the directory but failed to write its owner record, leave
        // it for the normal stale-lock recovery path rather than deleting blindly.
        throw error;
      }
    }

    if (Date.now() >= deadline) throw new Error("Timed out waiting for the CM ID vault lock.");

    let existing: { pid?: number; host?: string; token?: string; createdAt?: number } | undefined;
    let lockAge = 0;
    try {
      const [raw, lockStat] = await Promise.all([readFile(ownerPath, "utf8"), stat(lockPath)]);
      existing = JSON.parse(raw) as typeof existing;
      lockAge = Date.now() - lockStat.mtimeMs;
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") {
        try { lockAge = Date.now() - (await stat(lockPath)).mtimeMs; }
        catch (statError) {
          if (statError instanceof Error && "code" in statError && statError.code === "ENOENT") continue;
          throw statError;
        }
      } else if (error instanceof SyntaxError) {
        lockAge = Date.now() - (await stat(lockPath)).mtimeMs;
      } else {
        throw error;
      }
    }

    const ownerDead = existing?.host === hostname() &&
      Number.isSafeInteger(existing.pid) && !processIsAlive(existing.pid!);
    const ownerUnknownAndOld = (!existing || !Number.isSafeInteger(existing.pid) || typeof existing.host !== "string" || typeof existing.token !== "string") && lockAge > 60_000;
    if (ownerDead || ownerUnknownAndOld) {
      let recoveryAcquired = false;
      try {
        await mkdir(recoveryPath, { mode: 0o700 });
        recoveryAcquired = true;
      } catch (error) {
        if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
      }
      if (recoveryAcquired) {
        try {
          let stillStale = ownerUnknownAndOld;
          try {
            const latest = JSON.parse(await readFile(ownerPath, "utf8")) as typeof existing;
            const latestStat = await stat(lockPath);
            const latestValid = Boolean(latest && Number.isSafeInteger(latest.pid) &&
              typeof latest.host === "string" && typeof latest.token === "string");
            const sameOwner = existing?.token
              ? latest?.token === existing.token
              : !latestValid;
            const dead = latestValid && latest?.host === hostname() &&
              Number.isSafeInteger(latest?.pid) && !processIsAlive(latest!.pid!);
            stillStale = sameOwner && (dead || (!latestValid && Date.now() - latestStat.mtimeMs > 60_000));
          } catch (readError) {
            if (readError instanceof SyntaxError) {
              stillStale = Date.now() - (await stat(lockPath)).mtimeMs > 60_000;
            } else if (readError instanceof Error && "code" in readError && readError.code === "ENOENT") {
              stillStale = Date.now() - (await stat(lockPath)).mtimeMs > 60_000;
            } else {
              stillStale = false;
            }
          }
          if (stillStale) {
            const stalePath = `${lockPath}.stale.${randomUUID()}`;
            await rename(lockPath, stalePath).catch(() => undefined);
            await unlink(join(stalePath, "owner.json")).catch(() => undefined);
            await rmdir(stalePath).catch(() => undefined);
          }
        } finally {
          await rmdir(recoveryPath).catch(() => undefined);
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  try {
    return await operation();
  } finally {
    try {
      const current = JSON.parse(await readFile(ownerPath, "utf8")) as { token?: string };
      if (current.token === owner.token) {
        await unlink(ownerPath).catch(() => undefined);
        await rmdir(lockPath).catch(() => undefined);
      }
    } catch {
      // Never remove a lock that may belong to a replacement process.
    }
  }
}
