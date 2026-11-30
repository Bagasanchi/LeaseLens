"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";

const Language = createContext(false);

export function useText() {
  const english = useContext(Language);
  return (mn: string, en: string) => english ? en : mn;
}

export function Preferences({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [english, setEnglish] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setEnglish(localStorage.getItem("lease.language") === "en");
    setDark(localStorage.getItem("lease.theme") === "dark");
  }, []);

  useEffect(() => {
    document.documentElement.lang = english ? "en" : "mn";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [english, dark]);

  function toggleLanguage() {
    localStorage.setItem("lease.language", english ? "mn" : "en");
    setEnglish(!english);
  }

  function toggleTheme() {
    localStorage.setItem("lease.theme", dark ? "light" : "dark");
    setDark(!dark);
  }

  const themeLabel = english ? (dark ? "Light mode" : "Dark mode") : (dark ? "Гэрэлтэй горим" : "Харанхуй горим");
  return (
    <Language.Provider value={english}>
      <header className="masthead">
        <nav className="masthead-inner" aria-label={english ? "Main navigation" : "Үндсэн цэс"}>
          <Link className="wordmark" href="/"><span className="brand-mark" aria-hidden="true" /><span>Lease <i>Lens</i></span></Link>
          <div className="masthead-links">
            <Link aria-current={path?.startsWith("/check/") ? "page" : undefined} href="/check/new">{english ? "Check a contract" : "Гэрээ шалгах"}</Link>
            <Link aria-current={path === "/me" ? "page" : undefined} href="/me">{english ? "My library" : "Миний сан"}</Link>
          </div>
          <div className="masthead-tools">
            <button onClick={toggleLanguage} lang={english ? "mn" : "en"}>{english ? "Монгол" : "English"}</button>
            <button className="theme-switch" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
              <span aria-hidden="true" />
            </button>
          </div>
        </nav>
      </header>
      {path === "/me" ? <div className="library-shell"><h1 className="library-title">{english ? "My library" : "Миний сан"}</h1>{children}</div>
        : path === "/check/new" ? <div className="checker-shell">{children}</div> : children}
    </Language.Provider>
  );
}
