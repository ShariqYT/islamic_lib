"use client";
import { Toggle } from "@/app/ui/toggle";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { GoogleTranslationControl } from "./google-translation-control";
import { interfaceText, translationLanguage } from "@/lib/translation/shared";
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
  const { locale, t, previewLanguage, setInterfacePreview } = useI18n();
  if (variant === "inline") {
    return (
      <div className="language-inline-container"><div className="language-inline" role="group" aria-label={t.language.choose}>
        {locales.map((item) => (
          <Toggle key={item} type="button" lang={item} pressed={item === locale} onClick={() => { setInterfacePreview?.(null); if (item !== locale) setInterfaceLanguage(item); }}>
            {localeDetails[item].name}
          </Toggle>
        ))}
      </div>
      {!localeDetails[locale].reviewed && <p className="language-review-notice" lang="en">Machine-translated first pass · unreviewed pending review</p>}
      {previewLanguage && <p className="google-preview-notice" lang="en">Google translation preview · {translationLanguage(previewLanguage)?.name} · unreviewed</p>}
      <GoogleTranslationControl scope="interface" source={interfaceText} onResult={(lines, target) => setInterfacePreview?.(lines, target)} onReset={() => setInterfacePreview?.(null)} />
      </div>
    );
  }
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button className="language-toggle" type="button" aria-label={`${t.language.label}: ${previewLanguage ? translationLanguage(previewLanguage)?.name + " (Google translation preview, unreviewed)" : `${localeDetails[locale].name}${localeDetails[locale].reviewed ? "" : " (machine-translated draft, unreviewed pending review)"}`}`} title={t.language.choose}>
          <Languages size={17} aria-hidden="true" />
          {!previewLanguage && !localeDetails[locale].reviewed && <span className="language-draft-indicator" aria-hidden="true">MT</span>}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="ui-menu language-menu" align="end" sideOffset={10} collisionPadding={12}>
          <DropdownMenu.Label className="ui-menu-label">{t.language.choose}</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={locale} onValueChange={(value) => { setInterfacePreview?.(null); if (value !== locale) setInterfaceLanguage(value as Locale); }}>
            {locales.map((item) => (
              <DropdownMenu.RadioItem key={item} className="ui-menu-item" value={item} lang={item}>
                <span className="np-menu-check">{item === locale ? <Check size={14} aria-hidden="true" /> : null}</span>
                <span className="language-menu-copy">
                  <span className="language-menu-name">{localeDetails[item].name}</span>
                  {item !== "en" ? <small className="language-menu-english" lang="en">{localeDetails[item].english}</small> : null}
                  {!localeDetails[item].reviewed && <small className="language-menu-review" lang="en">Machine-translated · unreviewed</small>}
                </span>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="ui-menu-separator" />
          {previewLanguage && <p className="google-preview-notice" lang="en">Google translation preview · {translationLanguage(previewLanguage)?.name} · unreviewed</p>}
          <GoogleTranslationControl scope="interface" source={interfaceText} onResult={(lines, target) => setInterfacePreview?.(lines, target)} onReset={() => setInterfacePreview?.(null)} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
