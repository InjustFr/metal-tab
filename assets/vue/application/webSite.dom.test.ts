import { afterEach, describe, expect, it, vi } from 'vitest';
import { readSession, webSite } from './webSite.ts';

const session = { email: 'fern@example.com', logoutToken: 'token' };

describe('the site served by the back end', () => {
    afterEach(() => { vi.unstubAllGlobals(); });

    it('reads who is signed in from the page', () => {
        expect(readSession()).toBeNull();
        document.body.innerHTML = `<script type="application/json" id="app-session">${JSON.stringify(session)}</script>`;
        expect(readSession()).toEqual(session);
    });

    it('signs out with the token of the page', () => {
        const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => undefined);
        webSite(session).account?.signOut();
        const form = submit.mock.contexts[0] as HTMLFormElement;
        expect([form.method, form.getAttribute('action'), new FormData(form).get('_csrf_token')]).toEqual(['post', '/logout', 'token']);
    });

    it('remembers the language here, and on the account of a signed-in player', () => {
        const fetched = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
        vi.stubGlobal('fetch', fetched);
        webSite(null).setLanguage('fr');
        expect(document.cookie).toContain('locale=fr');
        expect(fetched).not.toHaveBeenCalled();
        webSite(session).setLanguage('en');
        expect(fetched).toHaveBeenCalledWith('/api/me/language', expect.objectContaining({ method: 'PUT', body: '{"language":"en"}' }));
    });
});
