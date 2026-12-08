import { randomUUID } from "node:crypto";
import { hostname } from "node:os";
import { chmod, mkdir, readFile, rename, rmdir, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { CliError } from "./errors.js";

interface LockOwner {
  pid: number;
  host: string;
  token: string;
  createdAt: number;
}

const STALE_LOCK_MS = 60_000;
const LOCK_WAIT_MS = 10_000;

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function processIsAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return isNodeError(error) && error.code === "EPERM";
  }
}

async function readLockOwner(path: string): Promise<LockOwner | undefined> {
  try {
    const parsed: unknown = JSON.parse(await readFile(path, "utf8"));
    if (!parsed || typeof parsed !== "object") return undefined;
    const owner = parsed as Partial<LockOwner>;
    if (!Number.isSafeInteger(owner.pid) || !owner.host || !owner.token ||
        typeof owner.createdAt !== "number" || !Number.isFinite(owner.createdAt)) return undefined;
    return owner as LockOwner;
  } catch {
    return undefined;
  }
}

function ownerIsDead(owner: LockOwner | undefined): boolean {
  return Boolean(owner && owner.host === hostname() && !processIsAlive(owner.pid));
}

async function removeLockDirectory(path: string): Promise<void> {
  await unlink(join(path, "owner.json")).catch(() => undefined);
  await rmdir(path).catch(() => undefined);
}

async function acquireRecoveryLock(path: string, owner: LockOwner): Promise<boolean> {
  const ownerPath = join(path, "owner.json");
  try {
    await mkdir(path, { mode: 0o700 });
    await writeFile(ownerPath, JSON.stringify(owner), { encoding: "utf8", mode: 0o600, flag: "wx" });
    return true;
  } catch (error) {
    if (!isNodeError(error) || error.code !== "EEXIST") throw error;
  }

  const currentOwner = await readLockOwner(ownerPath);
  const currentStat = await stat(path).catch(() => undefined);
  if (!currentStat) return false;
  const currentStale = ownerIsDead(currentOwner) ||
    (!currentOwner && Date.now() - currentStat.mtimeMs > STALE_LOCK_MS);
  if (!currentStale) return false;

  const latestOwner = await readLockOwner(ownerPath);
  const latestStat = await stat(path).catch(() => undefined);
  if (!latestStat) return false;
  const sameOwner = currentOwner?.token
    ? latestOwner?.token === currentOwner.token
    : !latestOwner;
  const latestStale = ownerIsDead(latestOwner) ||
    (!latestOwner && Date.now() - latestStat.mtimeMs > STALE_LOCK_MS);
  if (!sameOwner || !latestStale) return false;

  const stalePath = `${path}.stale.${randomUUID()}`;
  try {
    await rename(path, stalePath);
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") return false;
    throw error;
  }
  await removeLockDirectory(stalePath);
  try {
    await mkdir(path, { mode: 0o700 });
    await writeFile(ownerPath, JSON.stringify(owner), { encoding: "utf8", mode: 0o600, flag: "wx" });
    return true;
  } catch (error) {
    if (isNodeError(error) && error.code === "EEXIST") return false;
    throw error;
  }
}

export async function withFileLock<T>(
  operation: () => Promise<T>,
  path: string,
  label = "file",
): Promise<T> {
  const lockPath = `${path}.lock`;
  const ownerPath = join(lockPath, "owner.json");
  const recoveryPath = `${lockPath}.recovery`;
  const owner: LockOwner = {
    pid: process.pid,
    host: hostname(),
    token: randomUUID(),
    createdAt: Date.now(),
  };
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  let acquired = false;
  const deadline = Date.now() + LOCK_WAIT_MS;

  while (!acquired && Date.now() < deadline) {
    try {
      await mkdir(lockPath, { mode: 0o700 });
      await chmod(lockPath, 0o700);
      await writeFile(ownerPath, JSON.stringify(owner), { encoding: "utf8", mode: 0o600, flag: "wx" });
      acquired = true;
      break;
    } catch (error) {
      if (!isNodeError(error) || error.code !== "EEXIST") {
        await removeLockDirectory(lockPath);
        throw error;
      }
    }

    const existingOwner = await readLockOwner(ownerPath);
    const lockStat = await stat(lockPath).catch(() => undefined);
    const ownerDead = ownerIsDead(existingOwner);
    const ownerUnknownAndOld = !existingOwner && lockStat !== undefined &&
      Date.now() - lockStat.mtimeMs > STALE_LOCK_MS;
    if (ownerDead || ownerUnknownAndOld) {
      const recoveryOwner = { ...owner, token: randomUUID() };
      let recoveryAcquired = false;
      try {
        recoveryAcquired = await acquireRecoveryLock(recoveryPath, recoveryOwner);
        if (recoveryAcquired) {
          const latestOwner = await readLockOwner(ownerPath);
          const latestStat = await stat(lockPath).catch(() => undefined);
          const sameOwner = existingOwner?.token
            ? latestOwner?.token === existingOwner.token
            : !latestOwner;
          const latestDead = ownerIsDead(latestOwner);
          const latestUnknownAndOld = !latestOwner && latestStat !== undefined &&
            Date.now() - latestStat.mtimeMs > STALE_LOCK_MS;
          if (latestStat && sameOwner && (latestDead || latestUnknownAndOld)) {
            const stalePath = `${lockPath}.stale.${randomUUID()}`;
            try {
              await rename(lockPath, stalePath);
              await removeLockDirectory(stalePath);
            } catch (error) {
              if (!isNodeError(error) || error.code !== "ENOENT") throw error;
            }
          }
        }
      } finally {
        if (recoveryAcquired) {
          const latestRecoveryOwner = await readLockOwner(join(recoveryPath, "owner.json"));
          if (latestRecoveryOwner?.token === recoveryOwner.token) {
            await removeLockDirectory(recoveryPath);
          }
        }
      }
    }
    if (!acquired) await new Promise((resolve) => setTimeout(resolve, 100));
  }

  if (!acquired) throw new CliError(`Timed out waiting for the ${label} lock.`, 2);
  try {
    return await operation();
  } finally {
    const latestOwner = await readLockOwner(ownerPath);
    if (latestOwner?.token === owner.token) await removeLockDirectory(lockPath);
  }
}
