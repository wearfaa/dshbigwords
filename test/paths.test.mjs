import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { composerPath, effectIdFromPath, portablePath, routeFromLocation } from '../src/paths.js';

describe('portable paths', () => {
  it('maps pages to html files next to index', () => {
    assert.equal(portablePath('/'), './index.html');
    assert.equal(portablePath('/?e=poster'), './index.html?e=poster');
    assert.equal(portablePath('/#Hello'), './index.html#Hello');
    assert.equal(portablePath('/editor'), './editor.html');
    assert.equal(portablePath('/editor#Hi'), './editor.html#Hi');
    assert.equal(portablePath('/docs'), './docs.html');
    assert.equal(portablePath('/guide'), './guide.html');
    assert.equal(portablePath('/favicon.svg'), './favicon.svg');
    assert.equal(portablePath('/fonts/inter/a.woff2'), './fonts/inter/a.woff2');
  });

  it('puts the composer at /app in a web build', () => {
    assert.equal(composerPath(), '/app');
  });

  it('reads the page from a file path or a server path', () => {
    assert.equal(routeFromLocation('/', '', ''), 'landing');
    assert.equal(routeFromLocation('/index.html', '', ''), 'landing');
    assert.equal(routeFromLocation('/app', '', ''), 'app');
    assert.equal(routeFromLocation('/app.html', '', '#Hello'), 'app');
    assert.equal(routeFromLocation('/F:/site/index.html', '?role=player', ''), 'player');
    assert.equal(routeFromLocation('/index.html', '?role=control', ''), 'control');
    assert.equal(routeFromLocation('/index.html', '?role=player', '#Hello'), 'viewer');
    assert.equal(routeFromLocation('/F:/site/index.html', '?e=chalk', ''), 'studio');
    assert.equal(routeFromLocation('/F:/site/index.html', '', '#Hello'), 'viewer');
    assert.equal(routeFromLocation('/editor', '', '#Hi'), 'notfound');
    assert.equal(routeFromLocation('/C:/site/docs.html', '', ''), 'docs');
    assert.equal(routeFromLocation('/guide.html', '', ''), 'notfound');
    assert.equal(routeFromLocation('/missing', '', ''), 'notfound');
  });

  it('routes the effects showcase, with or without the .html suffix', () => {
    assert.equal(routeFromLocation('/effects', '', ''), 'effects');
    assert.equal(routeFromLocation('/effects/', '', ''), 'effects');
    assert.equal(routeFromLocation('/effects.html', '', ''), 'effects');
    // A hash on a showcase page is not a display link; the page keeps serving.
    assert.equal(routeFromLocation('/effects', '', '#ticky'), 'effects');
    assert.equal(routeFromLocation('/effects/ticker', '', ''), 'effect');
    assert.equal(routeFromLocation('/effects/ticker.html', '', ''), 'effect');
    assert.equal(routeFromLocation('/effects/ticker/', '', ''), 'effect');
    // Only real effect ids get a page; anything else is an ordinary 404.
    assert.equal(routeFromLocation('/effects/nope', '', ''), 'notfound');
    assert.equal(routeFromLocation('/effects/nope.html', '', ''), 'notfound');
    // The showcase lives at the site root; /app/effects stays a 404.
    assert.equal(routeFromLocation('/app/effects', '', ''), 'notfound');
    assert.equal(effectIdFromPath('/effects/ticker.html'), 'ticker');
    assert.equal(effectIdFromPath('/effects/nope'), null);
    assert.equal(effectIdFromPath('/effects'), null);
    assert.equal(effectIdFromPath('/'), null);
  });
});
