import assert from 'node:assert/strict';

import { installSourceProperties, parseUtmParams, pickInstallSource } from './utm';

const organic = parseUtmParams('utm_source=google-play&utm_medium=organic');
assert.deepEqual(organic, { utm_source: 'google-play', utm_medium: 'organic' });

const encoded = parseUtmParams('utm_source%3Dnewsletter%26utm_medium%3Demail%26utm_campaign%3Doct');
assert.deepEqual(encoded, {
  utm_source: 'newsletter',
  utm_medium: 'email',
  utm_campaign: 'oct',
});

const playUrl = parseUtmParams(
  'https://play.google.com/store/apps/details?id=com.enzuna.app&referrer=' +
    encodeURIComponent('utm_source=instagram&utm_medium=social&utm_campaign=spring launch'),
);
assert.deepEqual(playUrl, {
  utm_source: 'instagram',
  utm_medium: 'social',
  utm_campaign: 'spring launch',
});

const appLink = parseUtmParams('enzuna://open?utm_source=site&utm_content=hero&gclid=secret-click');
assert.deepEqual(appLink, { utm_source: 'site', utm_content: 'hero' });
assert.equal('gclid' in appLink, false);

assert.deepEqual(parseUtmParams(''), {});
assert.deepEqual(parseUtmParams(null), {});
assert.deepEqual(parseUtmParams('not a campaign'), {});
assert.equal(parseUtmParams(`utm_source=${'x'.repeat(180)}`).utm_source?.length, 100);

const both = pickInstallSource({
  playReferrer: 'utm_source=google-play&utm_medium=organic',
  playReferrerStatus: 'value',
  initialUrl: 'https://enzuna.app/?utm_source=site&utm_medium=web',
});
assert.equal(both.attribution, 'play_referrer');
assert.equal(both.utm.utm_source, 'google-play');

const notSet = pickInstallSource({
  playReferrer: 'utm_source=(not%20set)&utm_medium=(not%20set)',
  playReferrerStatus: 'value',
  initialUrl: 'https://enzuna.app/?utm_source=site&utm_medium=web',
});
assert.equal(notSet.attribution, 'play_referrer');
assert.deepEqual(notSet.utm, { utm_source: 'google-play', utm_medium: 'organic' });

const emptyPlay = pickInstallSource({
  playReferrer: '',
  playReferrerStatus: 'value',
  initialUrl: 'https://enzuna.app/?utm_source=site',
});
assert.equal(emptyPlay.attribution, 'play_referrer');
assert.equal(emptyPlay.utm.utm_source, 'google-play');
assert.equal(emptyPlay.utm.utm_medium, 'organic');

const campaignKeepsRealSource = pickInstallSource({
  playReferrer: 'utm_source=instagram&utm_medium=(not set)&utm_campaign=spring',
  playReferrerStatus: 'value',
  initialUrl: null,
});
assert.deepEqual(campaignKeepsRealSource.utm, {
  utm_source: 'instagram',
  utm_campaign: 'spring',
});

const linkOnly = pickInstallSource({
  playReferrer: null,
  playReferrerStatus: 'unavailable',
  initialUrl: 'https://enzuna.app/install?utm_source=waitlist&utm_term=android',
});
assert.equal(linkOnly.attribution, 'link');
assert.deepEqual(linkOnly.utm, { utm_source: 'waitlist', utm_term: 'android' });

const sideload = pickInstallSource({
  playReferrer: null,
  playReferrerStatus: 'unavailable',
  initialUrl: null,
});
assert.equal(sideload.attribution, 'sideload');
assert.equal(sideload.utm.utm_source, 'sideload');

const none = pickInstallSource({
  playReferrer: null,
  playReferrerStatus: 'unsupported',
  initialUrl: null,
});
assert.equal(none.attribution, 'unattributed');
assert.deepEqual(installSourceProperties(none), {
  event: { attribution: 'unattributed' },
  person: { initial_install_attribution: 'unattributed' },
});

assert.deepEqual(installSourceProperties(linkOnly), {
  event: { attribution: 'link', utm_source: 'waitlist', utm_term: 'android' },
  person: {
    initial_install_attribution: 'link',
    initial_utm_source: 'waitlist',
    initial_utm_term: 'android',
  },
});

console.log('utm tests passed');
