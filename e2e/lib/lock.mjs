// Locks between processes, as files: `<name>.pid` holds the id of the process that has <name>. A process that was
// killed leaves its file behind; the next one to want the name finds that process gone and takes it over.
//
// A process id alone can mislead: after a restart of the machine the ids start again, and a dead run's id can belong to
// some other process. So the file also says when its process started (`<id> <boot>:<start>`, from /proc), where the
// machine tells; a file with the id alone is judged by the id.
import { linkSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

// When the process started, as `<boot id>:<clock ticks since boot>`; '' for a process that has ended but that its parent
// has not collected yet, and null where the machine does not tell (no /proc, or no such process).
function startOf(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    // The second field, the program's name, is in brackets and may hold spaces; the state and the rest follow it.
    const rest = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    if (rest[0] === 'Z') return '';
    return `${readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim()}:${rest[19]}`;
  } catch {
    return null;
  }
}

const read = (file) => {
  try {
    return readFileSync(file, 'utf8').trim();
  } catch {
    return null;
  }
};

// The other process that the file `file` names, while it is going, or null.
function holder(file) {
  const m = /^(\d+)(?: (\S+))?$/.exec(read(file) ?? '');
  const pid = m ? Number(m[1]) : 0;
  if (!pid || pid === process.pid) return null;
  try {
    process.kill(pid, 0);
  } catch (e) {
    if (e.code !== 'EPERM') return null;
  }
  const start = startOf(pid);
  if (start === '' || (m[2] && start !== null && start !== m[2])) return null;
  return pid;
}

// The process that has `name`, or null.
export const heldBy = (name) => holder(`${name}.pid`);

// Removes `file`, which names a dead process; true when this call removed it. Between reading it and removing it,
// another process may have replaced it with its own, so only the one that makes `<file>.<dead id>.gone` first may remove
// that id's file, and it reads the file again before it does. `mine` is a file with this process's id to link that
// marker to, so the marker names the process that made it: one killed before it took its marker away leaves a marker
// that names a dead process, and that marker is removed in the same way, under a marker of its own.
function removeDead(file, mine, log) {
  const dead = read(file);
  if (dead === null) return false;
  const turn = `${file}.${Number.parseInt(dead, 10)}.gone`;
  try {
    linkSync(mine, turn);
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    if (holder(turn) === null && removeDead(turn, mine, log)) log(`removed ${turn} (left by a run that was stopped)`);
    return false;
  }
  try {
    if (read(file) !== dead || holder(file) !== null) return false;
    rmSync(file, { force: true });
    return true;
  } finally {
    rmSync(turn, { force: true });
  }
}

// Runs fn with a file that holds this process's id, made beside `name` and removed after.
function withMine(name, fn) {
  const mine = `${name}.${process.pid}.tmp`;
  const start = startOf(process.pid);
  writeFileSync(mine, `${process.pid}${start ? ` ${start}` : ''}\n`);
  try {
    return fn(mine);
  } finally {
    rmSync(mine, { force: true });
  }
}

// Writes `<name>.pid` with this process's id in one step, so two processes that start together cannot both take
// `name`, a dead one's file there or not. False when a process still going has it; a dead one's is replaced.
export function claim(name, { log = () => {} } = {}) {
  return withMine(name, (mine) => {
    for (let i = 0; i < 10; i += 1) {
      try {
        linkSync(mine, `${name}.pid`);
        return true;
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        if (heldBy(name) !== null) return false;
        removeDead(`${name}.pid`, mine, log);
      }
    }
    return false;
  });
}

export const release = (name) => rmSync(`${name}.pid`, { force: true });

// Removes `marker` (a `.gone` file) when the process that made it is gone; true when it did.
export const sweepMarker = (marker, log = () => {}) =>
  holder(marker) === null && withMine(marker, (mine) => removeDead(marker, mine, log));

// The locks of this process, one after another: a file tells processes apart, not two calls within one.
const queues = new Map();

// Runs fn while this process alone has `name`, waiting for whoever has it now (`waiting(pid)` once for each process it
// waits for). A process that is killed while it has the name is not waited for.
export function withLock(name, fn, { waiting = () => {}, log = () => {}, poll = 500 } = {}) {
  const turn = async () => {
    let told = null;
    while (!claim(name, { log })) {
      const pid = heldBy(name);
      if (pid !== null && pid !== told) {
        told = pid;
        waiting(pid);
      }
      await new Promise((r) => setTimeout(r, poll));
    }
    try {
      return await fn();
    } finally {
      release(name);
    }
  };
  const before = queues.get(name) ?? Promise.resolve();
  const mine = before.then(turn, turn);
  queues.set(name, mine);
  return mine;
}
