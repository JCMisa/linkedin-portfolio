import { runPool, shouldTranslate, splitWhitespace } from "./text";
import type { TextTranslator } from "./support";

/**
 * Translates the page in place, in the browser, and keeps new content
 * (navigation, streamed sections, dialogs, new comments) translated until
 * `restore()`.
 *
 * Rules that keep React working:
 * - Only `nodeValue` of existing text nodes (and a few attributes) changes.
 *   Nodes are never wrapped, split or added: React keeps references to
 *   them, and changing the structure is what makes React crash under
 *   Google's translate widget.
 * - A node is translated only once React has hydrated it: text changed in
 *   a streamed section React hasn't hydrated yet would be a hydration
 *   mismatch. React marks the elements it owns with a `__reactFiber$…`
 *   property; content without one is translated after a short wait (it
 *   isn't React's, or it's static HTML inside a React element).
 * - When React rewrites a translated node, the new text becomes that
 *   node's original and is translated again.
 *
 * Loaded with a dynamic import on first use, so it costs nothing for
 * visitors who never translate.
 */

/** Never translated, nor anything inside them. */
const SKIP_SELECTOR = [
  "script",
  "style",
  "noscript",
  "template",
  "code",
  "pre",
  "kbd",
  "samp",
  "textarea",
  "select",
  "svg",
  "math",
  '[translate="no"]',
  '[contenteditable]:not([contenteditable="false"])',
].join(",");

/** Attributes people read (or hear) that are translated too. */
const ATTRIBUTES = ["aria-label", "title", "placeholder", "alt"];
const ATTRIBUTE_SELECTOR = ATTRIBUTES.map((a) => `[${a}]`).join(",");

/** Translator calls running at once. */
const CONCURRENCY = 4;
/** How often content waiting for React to hydrate is checked again. */
const RETRY_MS = 300;
/** After this long, content React hasn't claimed is translated anyway. */
const HYDRATION_WAIT_MS = 5000;
/** Content this close to the viewport is translated first. */
const VIEWPORT_MARGIN = 400;

export type PageTranslation = {
  /** Resolves once the content on the page at the start is translated. */
  ready: Promise<void>;
  /** Puts every original back and stops watching the page. */
  restore: () => void;
};

type Options = {
  translate: TextTranslator;
  /** The target language's code, set on `<html lang>` while translated. */
  lang: string;
  root?: HTMLElement;
  /** Pages left in English (default: the owner's `/admin`). */
  skip?: () => boolean;
  onError?: (error: unknown) => void;
};

type Job =
  | { kind: "text"; node: Text; source: string; at: Element }
  | { kind: "attr"; el: Element; name: string; source: string; at: Element };

const hydrated = new WeakSet<Element>();

function isHydrated(el: Element) {
  if (hydrated.has(el)) return true;
  const owned = Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
  if (owned) hydrated.add(el);
  return owned;
}

const idle = (fn: () => void): (() => void) => {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(fn, { timeout: 200 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 16);
  return () => clearTimeout(id);
};

export function translatePage({
  translate,
  lang,
  root = document.body,
  skip = () => location.pathname.startsWith("/admin"),
  onError,
}: Options): PageTranslation {
  const html = document.documentElement;
  const previousLang = html.lang;

  // What each node said before, and what this module wrote into it
  const textOriginal = new WeakMap<Text, string>();
  const textApplied = new WeakMap<Text, string>();
  const attrOriginal = new WeakMap<Element, Map<string, string>>();
  const attrApplied = new WeakMap<Element, Map<string, string>>();
  const touchedText = new Set<Text>();
  const touchedAttrs = new Set<Element>();

  // Subtrees to scan, elements whose own attributes changed, and content
  // waiting for React to hydrate (with when it was first seen)
  let pending = new Set<Node>([root]);
  let pendingAttrs = new Set<Element>();
  let waiting = new Set<Node>();
  const firstSeen = new WeakMap<Element, number>();

  let active = true;
  let cancelIdle: (() => void) | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  /** Whether `at`'s content can change now; if not, park `node`. */
  const ready = (at: Element, node: Node) => {
    if (isHydrated(at)) return true;
    const now = performance.now();
    const seen = firstSeen.get(at);
    if (seen === undefined) firstSeen.set(at, now);
    else if (now - seen > HYDRATION_WAIT_MS) return true;
    waiting.add(node);
    return false;
  };

  const textJob = (node: Text, jobs: Job[]) => {
    const at = node.parentElement;
    const source = node.nodeValue ?? "";
    if (!at || source === textApplied.get(node)) return;
    if (!shouldTranslate(splitWhitespace(source).core)) return;
    if (ready(at, node)) jobs.push({ kind: "text", node, source, at });
  };

  const attrJobs = (el: Element, jobs: Job[]) => {
    for (const name of ATTRIBUTES) {
      const source = el.getAttribute(name);
      if (source === null || source === attrApplied.get(el)?.get(name)) {
        continue;
      }
      if (!shouldTranslate(source.trim())) continue;
      if (ready(el, el)) jobs.push({ kind: "attr", el, name, source, at: el });
    }
  };

  const collect = (start: Node, jobs: Job[]) => {
    if (!start.isConnected || !root.contains(start)) return;
    const parent = start instanceof Element ? start : start.parentElement;
    if (!parent || parent.closest(SKIP_SELECTOR)) return;

    if (start instanceof Text) return textJob(start, jobs);
    if (!(start instanceof Element)) return;

    const walker = document.createTreeWalker(
      start,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) =>
          node instanceof Element
            ? node.matches(SKIP_SELECTOR)
              ? NodeFilter.FILTER_REJECT // skips the whole subtree
              : NodeFilter.FILTER_SKIP
            : NodeFilter.FILTER_ACCEPT,
      },
    );
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      textJob(n as Text, jobs);
    }

    const withAttrs = [
      ...(start.matches(ATTRIBUTE_SELECTOR) ? [start] : []),
      ...start.querySelectorAll(ATTRIBUTE_SELECTOR),
    ];
    for (const el of withAttrs) {
      if (!el.closest(SKIP_SELECTOR)) attrJobs(el, jobs);
    }
  };

  /** Visible content first, so the first screen changes quickly. */
  const byVisibility = (jobs: Job[]) => {
    const near = new Map<Element, boolean>();
    const isNear = (el: Element) => {
      let value = near.get(el);
      if (value === undefined) {
        const r = el.getBoundingClientRect();
        value =
          r.bottom >= -VIEWPORT_MARGIN &&
          r.top <= innerHeight + VIEWPORT_MARGIN;
        near.set(el, value);
      }
      return value;
    };
    return jobs
      .map((job) => ({ job, near: isNear(job.at) }))
      .sort((a, b) => Number(b.near) - Number(a.near))
      .map(({ job }) => job);
  };

  const apply = async (job: Job) => {
    if (job.kind === "text") {
      const { lead, core, trail } = splitWhitespace(job.source);
      const translated = await translate(core);
      // Stopped, or React changed the text meanwhile (it's queued again)
      if (!active || job.node.nodeValue !== job.source) return;
      const next = lead + translated + trail;
      textOriginal.set(job.node, job.source);
      textApplied.set(job.node, next);
      touchedText.add(job.node);
      job.node.nodeValue = next;
      return;
    }

    const translated = await translate(job.source.trim());
    if (!active || job.el.getAttribute(job.name) !== job.source) return;
    const originals = attrOriginal.get(job.el) ?? new Map<string, string>();
    const applied = attrApplied.get(job.el) ?? new Map<string, string>();
    originals.set(job.name, job.source);
    applied.set(job.name, translated);
    attrOriginal.set(job.el, originals);
    attrApplied.set(job.el, applied);
    touchedAttrs.add(job.el);
    job.el.setAttribute(job.name, translated);
  };

  const flush = async () => {
    cancelIdle = undefined;
    if (!active) return;
    const roots = pending;
    const attrs = pendingAttrs;
    pending = new Set();
    pendingAttrs = new Set();
    if (skip()) return;

    const jobs: Job[] = [];
    for (const node of roots) collect(node, jobs);
    for (const el of attrs) {
      if (el.isConnected && !el.closest(SKIP_SELECTOR)) attrJobs(el, jobs);
    }

    if (waiting.size && !retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        for (const node of waiting) pending.add(node);
        waiting = new Set();
        schedule();
      }, RETRY_MS);
    }

    await runPool(byVisibility(jobs), CONCURRENCY, apply, onError);
  };

  function schedule() {
    if (active && !cancelIdle) cancelIdle = idle(() => void flush());
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "childList") {
        for (const node of record.addedNodes) {
          if (node instanceof Element || node instanceof Text) {
            pending.add(node);
          }
        }
      } else if (record.type === "characterData") {
        pending.add(record.target);
      } else if (record.target instanceof Element) {
        pendingAttrs.add(record.target);
      }
    }
    schedule();
  });

  html.lang = lang;
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTES,
  });

  // The first pass runs when the browser is idle, after hydration work
  const readyPromise = new Promise<void>((resolve) => {
    cancelIdle = idle(() => void flush().then(resolve, resolve));
  });

  return {
    ready: readyPromise,
    restore() {
      if (!active) return;
      active = false;
      observer.disconnect();
      cancelIdle?.();
      clearTimeout(retryTimer);

      for (const node of touchedText) {
        const original = textOriginal.get(node);
        // Only undo our own text: React may have written newer text since
        if (original !== undefined && node.nodeValue === textApplied.get(node))
          node.nodeValue = original;
      }
      for (const el of touchedAttrs) {
        const originals = attrOriginal.get(el);
        const applied = attrApplied.get(el);
        for (const [name, original] of originals ?? []) {
          if (el.getAttribute(name) === applied?.get(name)) {
            el.setAttribute(name, original);
          }
        }
      }
      touchedText.clear();
      touchedAttrs.clear();
      html.lang = previousLang;
    },
  };
}
