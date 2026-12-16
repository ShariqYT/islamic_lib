/** Present available text without implying that an absent translation exists. */
export function RecitationText({ arabic, urdu, roman, english }: { arabic?: string; urdu?: string; roman?: string; english?: string }) {
  return <div className="recitation-text">
    <div className="recitation-left" dir="ltr">{roman && <div><span className="recitation-label">Roman</span><p>{roman}</p></div>}{english && <div><span className="recitation-label">English</span><p>{english}</p></div>}</div>
    <div className="recitation-right" dir="rtl">{arabic && <div><span className="recitation-label" lang="en" dir="ltr">Arabic</span><p className="arabic" lang="ar" dir="rtl">{arabic}</p></div>}{urdu && <div><span className="recitation-label" lang="en" dir="ltr">Urdu</span><p className="recitation-urdu" lang="ur" dir="rtl">{urdu}</p></div>}</div>
  </div>;
}
