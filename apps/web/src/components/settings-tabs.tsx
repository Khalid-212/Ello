"use client";

import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type SettingsTab = {
  id: string;
  label: string;
  hashes: string[];
  content: ReactNode;
};

const hashListeners = new Set<() => void>();

function emitHash() {
  for (const listener of hashListeners) listener();
}

function subscribeHash(onStoreChange: () => void) {
  hashListeners.add(onStoreChange);
  const notify = () => {
    queueMicrotask(onStoreChange);
  };
  const navigation = (
    window as Window & { navigation?: EventTarget }
  ).navigation;
  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest("a[href]")) return;
    const start = window.location.href;
    let tries = 0;
    const tick = () => {
      notify();
      if (window.location.href !== start || tries++ >= 12) return;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  window.addEventListener("hashchange", notify);
  window.addEventListener("popstate", notify);
  navigation?.addEventListener("currententrychange", notify);
  document.addEventListener("click", onClick, true);
  return () => {
    hashListeners.delete(onStoreChange);
    window.removeEventListener("hashchange", notify);
    window.removeEventListener("popstate", notify);
    navigation?.removeEventListener("currententrychange", notify);
    document.removeEventListener("click", onClick, true);
  };
}

function currentHash() {
  return window.location.hash;
}

function serverHash() {
  return "";
}

function tabFromHash(tabs: SettingsTab[], hash: string) {
  const key = hash.replace(/^#/, "");
  if (!key) return tabs[0]?.id ?? "";
  return (
    tabs.find((tab) => tab.id === key || tab.hashes.includes(key))?.id ??
    tabs[0]?.id ??
    ""
  );
}

function hashForTab(tab: SettingsTab) {
  return tab.hashes[0] ?? tab.id;
}

export function SettingsTabs({ tabs }: { tabs: SettingsTab[] }) {
  const hash = useSyncExternalStore(subscribeHash, currentHash, serverHash);
  const active = tabFromHash(tabs, hash);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useLayoutEffect(() => {
    const targetId = hash.replace(/^#/, "");
    if (!targetId) return;
    document.getElementById(targetId)?.scrollIntoView({ block: "start" });
  }, [hash]);

  function select(tab: SettingsTab) {
    const nextHash = `#${hashForTab(tab)}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
    emitHash();
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    let nextIndex = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = index === last ? 0 : index + 1;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = index === 0 ? last : index - 1;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = last;
    } else {
      return;
    }
    event.preventDefault();
    const next = tabs[nextIndex];
    if (!next) return;
    select(next);
    tabRefs.current[next.id]?.focus();
  }

  return (
    <>
      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        {tabs.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[tab.id] = node;
              }}
              type="button"
              role="tab"
              id={`settings-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`settings-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={selected ? "settings-tab is-active" : "settings-tab"}
              onClick={() => select(tab)}
              onKeyDown={(event) => onTabKey(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="sheet settings-sheet">
        {tabs.map((tab) => (
          <section
            key={tab.id}
            className="sheet-section"
            id={`settings-panel-${tab.id}`}
            role="tabpanel"
            aria-labelledby={`settings-tab-${tab.id}`}
            hidden={tab.id !== active}
          >
            {tab.content}
          </section>
        ))}
      </div>
    </>
  );
}
