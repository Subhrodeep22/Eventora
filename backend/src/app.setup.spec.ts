import { resolveCorsOrigins } from './app.setup';

describe('production CORS configuration', () => {
  it('uses the configured frontend URL', () => {
    expect(resolveCorsOrigins('https://eventora.vercel.app')).toEqual([
      'https://eventora.vercel.app',
    ]);
  });

  it('supports a comma-separated frontend allowlist', () => {
    expect(
      resolveCorsOrigins(
        'https://eventora.vercel.app, https://preview.eventora.vercel.app',
      ),
    ).toEqual([
      'https://eventora.vercel.app',
      'https://preview.eventora.vercel.app',
    ]);
  });

  it('falls back to the local frontend origin', () => {
    expect(resolveCorsOrigins(undefined)).toEqual(['http://localhost:5173']);
  });
});
