import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StartupSplash } from './startup-splash';

describe('startup splash', () => {
  it('renders an accessible startup status without inventing progress', () => {
    const html = renderToStaticMarkup(<StartupSplash powerSaver={false}/>);
    expect(html).toContain('role="status"');
    expect(html).toContain('IslamicLib is starting');
    expect(html).toContain('Preparing your listening room');
    expect(html).not.toContain('role="progressbar"');
  });
});
