// What the reader has finished: the propositions they stepped through to the conclusion. Kept on
// this device only; nothing leaves it.

const KEY = "geo.done";

function read(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

function write(ids: Set<string>) {
  try {
    if (ids.size) localStorage.setItem(KEY, JSON.stringify([...ids]));
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing: progress lasts as long as the page.
  }
}

let done = read();

/** The propositions finished so far ("I.1"). */
export const finished = (): ReadonlySet<string> => done;

/** The reader reached the conclusion of this proposition. */
export function markFinished(id: string) {
  if (done.has(id)) return;
  done = new Set(done).add(id);
  write(done);
}

/** Start again, e.g. on a shared device. */
export function clearProgress() {
  done = new Set();
  write(done);
}
