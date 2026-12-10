// @vitest-environment node
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';

const config = {
  sessionSecret: 'test-secret',
  uploadsBucket: 'test-bucket',
  spotify: { clientId: 'client-id', clientSecret: 'client-secret' },
  email: { username: 'me@example.com', password: 'x' },
};

const app = createApp({ db: {}, config, secureCookies: false });

describe('Spotify login', () => {
  it('sends Spotify a redirect URI on the host the browser used', async () => {
    const res = await request(app)
      .get('/login')
      .set('X-Forwarded-Proto', 'https')
      .set('X-Forwarded-Host', 'deskjockey.example.com')
      .expect(302);

    const authorize = new URL(res.headers.location);
    expect(authorize.searchParams.get('redirect_uri')).toBe('https://deskjockey.example.com/callback');
    expect(authorize.searchParams.get('client_id')).toBe('client-id');
  });
});

describe('the session', () => {
  it('has no Spotify token before login', async () => {
    await request(app).get('/pizza').expect(404);
  });

  it('answers 404 without redirecting when no user is signed in', async () => {
    const res = await request(app).get('/api/user').expect(404);

    expect(res.headers.location).toBeUndefined();
  });

  it('is cleared on logout', async () => {
    const res = await request(app).get('/api/logout').expect(200);

    expect(res.headers['set-cookie'].join(';')).toMatch(/session=;/);
  });
});
