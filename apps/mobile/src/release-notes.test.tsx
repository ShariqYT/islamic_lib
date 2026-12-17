import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ReleaseNotes, normalizeReleaseNotes } from './release-notes';

describe('release notes', () => {
  it('renders GitHub markdown and escaped release line breaks safely', () => {
    const html = renderToStaticMarkup(<ReleaseNotes notes={'## Changes\\r\\n\\r\\n- **Fixed** playback\\r\\n\\r\\n| Device | App |\\r\\n| --- | --- |\\r\\n| Android | APK |\\r\\n\\r\\n<script>alert(1)</script>'}/>);
    expect(html).toContain('<h2>Changes</h2>');
    expect(html).toContain('<strong>Fixed</strong>');
    expect(html).toContain('<table>');
    expect(html).not.toContain('<script>');
  });
  it('preserves normal newlines', () => expect(normalizeReleaseNotes('one\ntwo')).toBe('one\ntwo'));
});
