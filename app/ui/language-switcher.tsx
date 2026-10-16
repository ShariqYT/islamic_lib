"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, Languages } from "lucide-react";
import { useI18n } from "@/app/ui/i18n";
import { localeCookie, localeDetails, locales, type Locale } from "@/lib/i18n/locales";

/** Remembers the interface language and reloads, so every page (and the router cache) switches together. */
export function setInterfaceLanguage(locale: Locale) {
  document.cookie = `${localeCookie}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  try { window.localStorage.setItem(localeCookie, locale); } catch { /* storage is optional */ }
  window.location.reload();
}

export function LanguageSwitcher({ variant = "icon" }: { variant?: "icon" | "inline" }) {
  const { locale, t } = useI18n();
  if (variant === "inline") {
    return (
      <div className="language-inline" role="group" aria-label={t.language.choose}>
        {locales.map((item) => (
          <button key={item} type="button" lang={item} aria-pressed={item === locale} onClick={() => { if (item !== locale) setInterfaceLanguage(item); }}>
            {localeDetails[item].name}
          </button>
        ))}
      </div>
    );
  }
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button className="theme-toggle language-toggle" type="button" aria-label={`${t.language.label}: ${localeDetails[locale].name}`} title={t.language.choose}>
          <Languages size={17} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="ui-menu language-menu" align="end" sideOffset={10} collisionPadding={12}>
          <DropdownMenu.Label className="ui-menu-label">{t.language.choose}</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={locale} onValueChange={(value) => { if (value !== locale) setInterfaceLanguage(value as Locale); }}>
            {locales.map((item) => (
              <DropdownMenu.RadioItem key={item} className="ui-menu-item" value={item} lang={item}>
                <span className="np-menu-check">{item === locale ? <Check size={14} aria-hidden="true" /> : null}</span>
                <span className="language-menu-name">{localeDetails[item].name}</span>
                {item !== "en" ? <small className="language-menu-english" lang="en">{localeDetails[item].english}</small> : null}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
