import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAppLoader } from './lib/load-app-module.mjs';

const XML = (lines) => `<transcript>${lines.map(([s, t]) => `<text start="${s}" dur="2">${t}</text>`).join('')}</transcript>`;

/** Stubs only the network edges: YouTube and the Gemini API, both over fetch. */
function fixture({ language = 'en', xml = XML([[1, 'Hello there.'], [4, 'Second line.']]), translate, tracklist, geminiKey = 'test-key' }) {
  const calls = { model: 0, captionUrls: [] };
  const youtube = async (url, init) => {
    if (String(url).startsWith('https://generativelanguage.googleapis.com/')) {
      calls.model++;
      const body = JSON.parse(init.body);
      try {
        return Response.json({ choices: [{ message: { content: await translate(JSON.parse(body.messages[1].content), body) } }] });
      } catch (error) {
        return new Response(error.message, { status: error.status ?? 500 });
      }
    }
    if (String(url).includes('/player')) return Response.json({ playabilityStatus: { status: 'OK' }, videoDetails: { title: 'Test video' },
      captions: { playerCaptionsTracklistRenderer: tracklist ?? { captionTracks: [{ baseUrl: 'https://yt.test/tt?x=1&fmt=srv3', languageCode: language }] } } });
    calls.captionUrls.push(String(url));
    return new Response(xml);
  };
  const load = createAppLoader({
    globals: { fetch: youtube, process: { env: geminiKey ? { GEMINI_API_KEY: geminiKey } : {} } },
  });
  const route = load('src/app/api/youtube-subs/route.ts');
  const post = async (url) => {
    const res = await route.POST({ json: async () => ({ url }), signal: new AbortController().signal });
    if (!res.headers.get('content-type')?.includes('ndjson')) return { status: res.status, body: await res.json() };
    const events = (await res.text()).trim().split('\n').map((line) => JSON.parse(line));
    // Rebuild what the page shows: captions first, then each translated block in place.
    const captions = events.find((e) => e.type === 'captions');
    const lines = captions.lines.map((l) => ({ ...l, vi: undefined }));
    for (const e of events.filter((e) => e.type === 'batch')) e.vi.forEach((vi, i) => { lines[e.from + i].vi = vi; });
    return { status: res.status, events, lines, done: events.at(-1) };
  };
  return { calls, post, lib: load('src/lib/youtube-subs.ts') };
}

test('captions arrive before any translation, so the video can start at once', async () => {
  const f = fixture({ translate: ({ lines }) => JSON.stringify({ t: lines.map((l) => `VI ${l}`) }) });
  const res = await f.post('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(res.events[0].type, 'captions');
  assert.equal(res.events[0].lines[0].text, 'Hello there.');
  assert.equal(res.lines[1].vi, 'VI Second line.');
  assert.equal(res.done.type, 'done');
  assert.equal(res.done.failed, 0);
});

test('a failed translation is reported, not shown as if it were translated', async () => {
  const f = fixture({ translate: () => { throw new Error('server error'); } });
  const res = await f.post('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(res.done.failed, res.done.batches);
  assert.ok(res.lines.every((l) => l.vi === null));
});

test('a partly failed translation keeps the good lines and counts the failed block', async () => {
  const many = XML(Array.from({ length: 45 }, (_, i) => [i * 3, `Line ${i}.`]));
  const f = fixture({ xml: many, translate: ({ lines }) => {
    if (lines[0] === 'Line 0.') throw new Error('flaky');
    return JSON.stringify({ t: lines.map((l) => `VI ${l}`) });
  } });
  const res = await f.post('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.deepEqual([res.done.failed, res.done.batches], [1, 2]);
  assert.equal(res.lines[0].vi, null);
  assert.equal(res.lines[44].vi, 'VI Line 44.');
});

test('a line naming a muscle carries the atlas Vietnamese name and the lines before it', async () => {
  const many = XML(Array.from({ length: 60 }, (_, i) => [i * 3, i === 51 ? 'Now load the gluteus medius.' : `Line ${i}.`]));
  const sent = [];
  const f = fixture({ xml: many, translate: (input) => { sent.push(input); return JSON.stringify({ t: input.lines }); } });
  await f.post('dQw4w9WgXcQ');
  const withMuscle = sent.find((s) => s.lines.includes('Now load the gluteus medius.'));
  assert.equal(withMuscle.terms['gluteus medius'], 'cơ mông nhỡ');
  const first = Number(withMuscle.lines[0].match(/\d+/)[0]);
  assert.deepEqual(withMuscle.context_before, [first - 3, first - 2, first - 1].map((n) => `Line ${n}.`));
  assert.deepEqual(Object.keys(sent.find((s) => s.lines[0] === 'Line 0.').terms), []);
});

test('long unpunctuated speech is split into blocks small enough to translate whole', async () => {
  const long = 'word '.repeat(50).trim();
  const many = XML(Array.from({ length: 40 }, (_, i) => [i * 15, long]));
  const sizes = [];
  const f = fixture({ xml: many, translate: ({ lines }) => { sizes.push(lines.join(' ').length); return JSON.stringify({ t: lines }); } });
  const res = await f.post('dQw4w9WgXcQ');
  assert.ok(sizes.length > 1 && sizes.every((n) => n <= 4000), String(sizes));
  assert.ok(res.lines.every((l) => l.vi === long));
});

test('a block that fails once is retried before it is reported', async () => {
  let attempts = 0;
  const f = fixture({ translate: ({ lines }) => (++attempts === 1 ? '{"t": ["cut of' : JSON.stringify({ t: lines })) });
  const res = await f.post('dQw4w9WgXcQ');
  assert.equal(res.done.failed, 0);
  assert.equal(res.lines[0].vi, 'Hello there.');
});

test('a used-up free quota is named as the reason, without retrying', async () => {
  let attempts = 0;
  const f = fixture({ translate: () => { attempts++; throw Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 }); } });
  const res = await f.post('dQw4w9WgXcQ');
  assert.equal(res.done.reason, 'quota');
  assert.equal(attempts, 1);
});

test('auto-dubbed videos translate from the original speech track, not the first listed one', async () => {
  const track = (languageCode) => ({ baseUrl: `https://yt.test/${languageCode}`, languageCode, kind: 'asr' });
  const f = fixture({
    tracklist: { captionTracks: [track('ar'), track('bn'), track('en')], defaultTranslationSourceTrackIndices: [2] },
    translate: ({ lines }) => JSON.stringify({ t: lines }),
  });
  const res = await f.post('https://www.youtube.com/watch?v=lxCoCAcPmZM&t=804s');
  assert.equal(res.events[0].language, 'en');
  assert.deepEqual(f.calls.captionUrls, ['https://yt.test/en']);
});

test('a human-made track in the original language beats its auto-generated twin', async () => {
  const f = fixture({
    tracklist: { captionTracks: [{ baseUrl: 'https://yt.test/asr', languageCode: 'en', kind: 'asr' }, { baseUrl: 'https://yt.test/manual', languageCode: 'en-GB' }],
      defaultTranslationSourceTrackIndices: [0] },
    translate: ({ lines }) => JSON.stringify({ t: lines }),
  });
  const res = await f.post('dQw4w9WgXcQ');
  assert.equal(res.events[0].generated, false);
  assert.deepEqual(f.calls.captionUrls, ['https://yt.test/manual']);
});

test('Vietnamese captions are shown as they are, with no model call', async () => {
  const f = fixture({ language: 'vi', xml: XML([[1, 'Xin chào.']]), translate: () => assert.fail('should not translate') });
  const res = await f.post('dQw4w9WgXcQ');
  assert.equal(res.lines[0].vi, 'Xin chào.');
  assert.equal(f.calls.model, 0);
});

test('links that are not YouTube videos are refused before any network call', async () => {
  const f = fixture({ translate: () => assert.fail('should not translate') });
  for (const url of ['https://evil.test/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=short', '', 42]) {
    assert.equal((await f.post(url)).status, 400, String(url));
  }
});

test('a video without captions says so', async () => {
  const f = fixture({ translate: () => assert.fail('should not translate') });
  const load = createAppLoader({
    globals: { fetch: async () => Response.json({ playabilityStatus: { status: 'OK' } }) },
  });
  const res = await load('src/app/api/youtube-subs/route.ts').POST({ json: async () => ({ url: 'dQw4w9WgXcQ' }), signal: new AbortController().signal });
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /không có phụ đề/);
  assert.equal(f.calls.model, 0);
});

test('each translation request caps its output tokens', async () => {
  let seen;
  const f = fixture({ translate: (input, body) => { seen = body.max_tokens; return JSON.stringify({ t: input.lines }); } });
  await f.post('dQw4w9WgXcQ');
  assert.ok(seen > 0 && seen <= 8192, `max_tokens ${seen}`);
});

test('without a Gemini key the captions still arrive and the browser is asked to translate', async () => {
  const f = fixture({ geminiKey: '', translate: () => assert.fail('no server translation without a key') });
  const res = await f.post('dQw4w9WgXcQ');
  assert.equal(res.events[0].translator, 'browser');
  assert.equal(res.events[0].lines.length, 2);
  assert.equal(f.calls.model, 0);
});

test('watch, short, Shorts and embed links all open the same video', () => {
  const { parseVideoId } = fixture({ translate: () => '' }).lib;
  for (const link of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s', 'youtu.be/dQw4w9WgXcQ?si=x',
    'https://m.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', ' dQw4w9WgXcQ ']) {
    assert.equal(parseVideoId(link), 'dQw4w9WgXcQ', link);
  }
});

test('caption fragments become whole sentences, with doubly escaped quotes decoded', () => {
  const { parseTimedText, mergeCues } = fixture({ translate: () => '' }).lib;
  const cues = parseTimedText('<transcript><text start="1" dur="2">that&amp;#39;s the\nfirst</text><text start="3" dur="2">sentence.</text><text start="5.5" dur="1">Next one</text><text start="20" dur="1">after a gap</text></transcript>');
  assert.deepEqual(JSON.parse(JSON.stringify(mergeCues(cues).map((c) => [c.start, c.text]))), [[1, "that's the first sentence."], [5.5, 'Next one'], [20, 'after a gap']]);
  // Auto captions have no punctuation: lines still break at about 15 seconds.
  const unpunctuated = mergeCues(Array.from({ length: 10 }, (_, i) => ({ start: i * 4, dur: 4, text: 'w' })));
  assert.ok(unpunctuated.every((c) => c.dur <= 15));
});

test('a time in the link opens the video at that moment', () => {
  const { parseStartTime } = fixture({ translate: () => '' }).lib;
  for (const [link, seconds] of [['https://www.youtube.com/watch?v=lxCoCAcPmZM&t=804s', 804], ['youtu.be/lxCoCAcPmZM?t=13m24s', 804],
    ['https://www.youtube.com/watch?v=lxCoCAcPmZM&t=1h2m3s', 3723], ['https://www.youtube.com/embed/lxCoCAcPmZM?start=90', 90],
    ['https://youtu.be/lxCoCAcPmZM?t=45', 45], ['https://www.youtube.com/watch?v=lxCoCAcPmZM', 0], ['lxCoCAcPmZM', 0]]) {
    assert.equal(parseStartTime(link), seconds, link);
  }
});

test('YouTube refusing the caption download is reported, not shown as an empty video', async () => {
  const load = createAppLoader({
    globals: { process: { env: {} }, fetch: async (url) => String(url).includes('/player')
      ? Response.json({ playabilityStatus: { status: 'OK' }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ baseUrl: 'https://yt.test/tt', languageCode: 'en' }] } } })
      : new Response('<html>Sorry...</html>', { status: 429 }) },
  });
  const res = await load('src/app/api/youtube-subs/route.ts').POST({ json: async () => ({ url: 'dQw4w9WgXcQ' }), signal: new AbortController().signal });
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /YouTube/);
});

test('anatomy and rehab terms survive an on-device translator as their Vietnamese terms', async () => {
  const { protectTerms } = createAppLoader()('src/lib/msk-terms.ts');
  const { text, restore } = protectTerms('Keep the rotator cuff active during external rotation at 90 degrees of abduction, then the Serratus anterior.');
  assert.doesNotMatch(text, /rotator|abduction|serratus/i);
  // A translator that only reorders words keeps the placeholders, as Chrome's does.
  const vi = restore(text.replace('Keep the', 'Giữ').replace('active during', 'hoạt động khi').replace('at 90 degrees of', 'ở 90 độ').replace(', then the', ', rồi'));
  assert.equal(vi, 'Giữ nhóm cơ chóp xoay hoạt động khi xoay ngoài ở 90 độ dạng, rồi cơ răng trước.');
  assert.equal(protectTerms('ACL tears').restore(protectTerms('ACL tears').text), 'Dây chằng chéo trước (ACL) các vết rách');
  const twoSentences = protectTerms('The ACL is torn. Abduction hurts, abduction is limited');
  assert.equal(twoSentences.restore('ZQ0 bị rách. ZQ1 đau, ZQ1 hạn chế'), 'Dây chằng chéo trước (ACL) bị rách. Dạng đau, dạng hạn chế');
  assert.equal(protectTerms('abduction').restore('ZQ0'), 'dạng', 'a line that continues a sentence stays lowercase');
  assert.equal(protectTerms('Nothing technical here.').text, 'Nothing technical here.');
  // Chrome sometimes lowercases a placeholder at the end of a line.
  const tail = protectTerms('not many people can do that latissimus dorsi so');
  assert.equal(tail.restore(tail.text.replace('ZQ0', 'zq0')), 'not many people can do that cơ lưng rộng so');
});

test('a term split across two caption lines stays whole on the first', () => {
  const { keepTermsWhole } = createAppLoader()('src/lib/msk-terms.ts');
  const cues = [{ start: 0, dur: 5, text: 'these are the rotator' }, { start: 5, dur: 5, text: 'cuff muscles and they stabilise' }, { start: 10, dur: 5, text: 'the joint' }];
  assert.deepEqual(JSON.parse(JSON.stringify(keepTermsWhole(cues))), [
    { start: 0, dur: 5, text: 'these are the rotator cuff' },
    { start: 5, dur: 5, text: 'muscles and they stabilise' },
    { start: 10, dur: 5, text: 'the joint' },
  ]);
  // Moving the only word would leave an empty line.
  const last = [{ start: 0, dur: 5, text: 'rotator' }, { start: 5, dur: 5, text: 'cuff.' }];
  assert.deepEqual(JSON.parse(JSON.stringify(keepTermsWhole(last))), last);
});

test('the main muscles all have a locked Vietnamese name', () => {
  const { protectTerms } = createAppLoader()('src/lib/msk-terms.ts');
  for (const name of ['trapezius', 'pectoralis major', 'deltoid', 'biceps brachii', 'triceps brachii', 'erector spinae', 'multifidus', 'external oblique', 'internal oblique', 'rectus abdominis', 'iliopsoas', 'gluteus maximus', 'biceps femoris', 'rectus femoris', 'gastrocnemius', 'soleus', 'tibialis anterior', 'flexor carpi ulnaris', 'extensor carpi radialis brevis', 'levator scapulae']) {
    assert.equal(protectTerms(name).text, 'ZQ0', name);
  }
});

test('every library video opens in the translator and says where it comes from', () => {
  const { VIDEO_LIBRARY, VIDEO_LIBRARY_REVIEWED_BY } = createAppLoader()('src/lib/video-library.ts');
  const { parseVideoId } = createAppLoader()('src/lib/youtube-subs.ts');
  const videos = VIDEO_LIBRARY.flatMap((g) => g.videos);
  for (const g of VIDEO_LIBRARY) {
    const kinds = g.videos.map((v) => v.kind);
    assert.ok(kinds.includes('anatomy') && kinds.includes('rehab'), `${g.group} needs both kinds`);
    assert.ok(kinds.lastIndexOf('anatomy') < kinds.indexOf('rehab'), `${g.group}: anatomy comes first`);
  }
  assert.equal(new Set(videos.map((v) => v.id)).size, videos.length, 'duplicate id');
  for (const v of videos) {
    assert.equal(parseVideoId(`https://www.youtube.com/watch?v=${v.id}`), v.id, v.id);
    assert.ok(v.titleVi && v.summary && v.source && v.channel && v.minutes > 0, v.id);
  }
  assert.equal(VIDEO_LIBRARY_REVIEWED_BY, null, 'no professional review has happened');
});

test('a transcript copied from YouTube keeps every sentence at its time', () => {
  const { lib } = fixture({});
  const text = (copied) => Array.from(lib.parseTranscript(copied), (c) => [c.start, c.text]);
  const expected = [[0, 'First line.'], [66, '12 muscles here.'], [120, '30 seconds of rest.'], [3723, 'Last line.']];
  // Chrome puts the time, its read-aloud form and the sentence on one line.
  assert.deepEqual(text('Bản chép lời\nPhân cảnh 1: Intro\n0:000 giâyFirst line.\n1:061 phút, 6 giây12 muscles here.\nPhân cảnh 2: Rest\n2:002 phút30 seconds of rest.\n1:02:031 tiếng, 2 phút, 3 giâyLast line.'), expected);
  assert.deepEqual(text('0:00\n0 seconds\nFirst line.\n1:06\n1 minute, 6 seconds\n12 muscles here.\n2:00\n2 minutes\n30 seconds of rest.\n1:02:03\n1 hour, 2 minutes, 3 seconds\nLast line.'), expected);
  assert.deepEqual(text('0:00\nFirst line.\n1:06\n12 muscles here.\n2:00\n30 seconds of rest.\n1:02:03\nLast line.'), expected);
  assert.equal(lib.parseTranscript('0:000 giâyA\n0:099 giâyB')[0].dur, 9);
});

test('copying the whole YouTube page brings in no comments, chapters or other videos', () => {
  const { lib } = fixture({});
  const page = 'Tìm kiếm\n0:00 Intro\n4:10 Hip\n0:000 giâyFirst line.\n0:099 giâySecond line.\n12:34\nAnother video\n0:45 great tip!\n3 bình luận';
  assert.deepEqual(Array.from(lib.parseTranscript(page), (c) => c.text), ['First line.', 'Second line.']);
  assert.equal(lib.parseTranscript('hello, no transcript here').length, 0);
});

test('the trunk is a body part and the adductors are muscles, not a tree and a kidnapping', () => {
  const { protectTerms } = createAppLoader({})('src/lib/msk-terms.ts');
  for (const [en, vi] of [['consider the trunk here', 'thân mình'], ['the hip adductors bring it in', 'các cơ khép háng'], ['adductor longus', 'cơ khép dài'], ['the xiphoid process anteriorly', 'mỏm mũi kiếm'],
    ['the medial border of it', 'bờ trong'], ['just superior to the acetabulum', 'phía trên'], ['exercises were superior in terms of pain', 'vượt trội hơn'],
    ['the superficial fibular nerve', 'thần kinh mác nông'], ['the vastus lateralis', 'cơ rộng ngoài']]) {
    const locked = protectTerms(en);
    assert.ok(locked.restore(locked.text).includes(vi), `${en} → ${locked.restore(locked.text)}`);
  }
});

test('a term marker that loses its number still becomes the right term', () => {
  const { protectTerms } = createAppLoader({})('src/lib/msk-terms.ts');
  const locked = protectTerms('the femur and the viscera');
  assert.equal(locked.text, 'the ZQ0 and the ZQ1');
  assert.equal(locked.restore('ZQ0 và zq bụng'), 'xương đùi và tạng bụng');
});

test('rehab is rehabilitation, a tear is an injury, and hesitations are left out', () => {
  const { protectTerms } = createAppLoader({})('src/lib/msk-terms.ts');
  const vi = (en) => { const locked = protectTerms(en); return locked.restore(locked.text); };
  assert.equal(vi('and um your rehab uh, with a tear'), 'and your phục hồi chức năng with a vết rách');
  assert.equal(vi('Um'), 'Um');
});

/** The private store with an in-memory bucket in place of Supabase. */
function vaultFixture({ code = 'ma-rieng-cua-toi-Đ1' } = {}) {
  const files = new Map();
  const buckets = [];
  const bucket = () => ({
    list: async () => (buckets.length ? { data: [...files.keys()].map((name) => ({ name })), error: null } : { data: null, error: { message: 'Bucket not found' } }),
    download: async (name) => (files.has(name) ? { data: files.get(name), error: null } : { data: null, error: { message: 'Object not found' } }),
    upload: async (name, body) => {
      if (!buckets.length) return { error: { message: 'Bucket not found' } };
      files.set(name, body);
      return { error: null };
    },
  });
  const storage = { from: bucket, createBucket: async (name, options) => { buckets.push({ name, ...options }); return { error: null }; } };
  const route = createAppLoader({
    globals: { process: { env: { VIETSUB_CODE: code } }, setTimeout: (fn) => setTimeout(fn, 0) },
    mocks: { '@/lib/supabase/server': { hasSupabase: () => true, supabase: () => ({ storage }) } },
  })('src/app/api/vietsub/route.ts');
  const request = (given, { path = '', body } = {}) => ({
    url: `http://localhost/api/vietsub${path}`,
    headers: new Headers(given === undefined ? {} : { 'x-vietsub-code': encodeURIComponent(given) }),
    json: async () => body,
  });
  return { route, request, files, buckets, code };
}
const SAVED = { videoId: '6IK-YHK1ToM', title: 'Diaphragm', language: 'en', translator: 'browser', extra: 'x', lines: [{ start: 0, dur: 3, text: 'Hi.', vi: 'Chào.' }] };

test('saved translations open on another device with the code, and only with the code', async () => {
  const f = vaultFixture();
  assert.deepEqual(await (await f.route.GET(f.request(f.code))).json(), { ids: [] });
  assert.equal((await f.route.PUT(f.request(f.code, { body: SAVED }))).status, 200);
  assert.equal(f.buckets[0].public, false);
  assert.deepEqual(await (await f.route.GET(f.request(f.code))).json(), { ids: ['6IK-YHK1ToM'] });
  const copy = await (await f.route.GET(f.request(f.code, { path: '?id=6IK-YHK1ToM' }))).json();
  assert.equal(copy.lines[0].vi, 'Chào.');
  assert.equal(copy.extra, undefined);

  for (const wrong of [undefined, '', 'sai-ma-roi-nhe']) {
    assert.equal((await f.route.GET(f.request(wrong))).status, 401);
    assert.equal((await f.route.GET(f.request(wrong, { path: '?id=6IK-YHK1ToM' }))).status, 401);
    assert.equal((await f.route.PUT(f.request(wrong, { body: SAVED }))).status, 401);
  }
});

test('a device with an older copy gets the new translation, and one that is current gets nothing', async () => {
  const f = vaultFixture();
  const put = async (vi) => (await (await f.route.PUT(f.request(f.code, { body: { ...SAVED, lines: [{ ...SAVED.lines[0], vi }] } }))).json()).version;
  const get = (have) => f.route.GET(f.request(f.code, { path: `?id=6IK-YHK1ToM&have=${have}` }));
  const old = await put('Chào.');
  assert.equal((await get(old)).status, 204);
  const now = await put('Xin chào.');
  assert.notEqual(now, old);
  // '' is a copy saved before versions existed.
  for (const have of [old, '']) {
    const res = await get(have);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-vietsub-version'), now);
    assert.equal((await res.json()).lines[0].vi, 'Xin chào.');
  }
  assert.equal((await get(now)).status, 204);
});

test('the store stays shut without a proper code, and refuses incomplete or foreign translations', async () => {
  for (const code of ['', 'ngan']) {
    const off = vaultFixture({ code });
    assert.equal((await off.route.GET(off.request(code))).status, 503);
  }
  const f = vaultFixture();
  const put = async (body) => (await f.route.PUT(f.request(f.code, { body }))).status;
  assert.equal(await put({ ...SAVED, videoId: 'dQw4w9WgXcQ' }), 400);
  assert.equal(await put({ ...SAVED, lines: [{ start: 0, dur: 3, text: 'Hi.', vi: null }] }), 400);
  assert.equal(await put(null), 400);
  assert.equal((await f.route.GET(f.request(f.code, { path: '?id=../secret' }))).status, 404);
  assert.equal(f.files.size, 0);
});

test('a line the time cap cut short gives its unfinished sentence to the next line', () => {
  const { lib } = fixture({});
  const cues = [{ start: 0, dur: 10, text: 'It bends the knee. This muscle also' }, { start: 10, dur: 4, text: 'extends the hip.' }];
  const out = Array.from(lib.endAtSentence(cues), (c) => ({ ...c }));
  assert.deepEqual(out.map((c) => c.text), ['It bends the knee.', 'This muscle also extends the hip.']);
  assert.ok(out[1].start > 4 && out[1].start < 7 && out[1].start + out[1].dur === 14, 'the moved words keep their time');
  const speech = [{ start: 0, dur: 10, text: 'the tendon is painful in the morning but it' }, { start: 10, dur: 5, text: 'warms up after a while' }];
  assert.deepEqual(Array.from(lib.endAtSentence(speech), (c) => c.text), ['the tendon is painful in the morning', 'but it warms up after a while']);
  const apart = [{ start: 0, dur: 5, text: 'One. Two' }, { start: 60, dur: 5, text: 'three' }];
  assert.deepEqual(Array.from(lib.endAtSentence(apart), (c) => c.text), ['One. Two', 'three']);
});

test('fillers and stutters are not translated, and terms are not doubled', () => {
  const { plainSpeech, protectTerms } = createAppLoader({})('src/lib/msk-terms.ts');
  assert.equal(plainSpeech("So you've got the, um, adductor. So it's it's big."), "There is the, adductor. It's big.");
  assert.equal(plainSpeech('you know it hurts and you know what helps'), 'it hurts and you know what helps');
  assert.equal(plainSpeech("you've got to rest so that it heals"), "you've got to rest so that it heals");
  const { restore } = protectTerms('the adductor longus and the hip adductors');
  assert.equal(restore('cơ ZQ0 và một ZQ1'), 'cơ khép dài và một cơ khép háng');
});

test('the cervical spine is the neck, and an action keeps the joint it moves', () => {
  const { protectTerms } = createAppLoader({})('src/lib/msk-terms.ts');
  const vi = (en) => { const locked = protectTerms(en); return locked.restore(locked.text); };
  assert.equal(vi('deep cervical flexor muscles'), 'các cơ gấp cổ sâu');
  assert.equal(vi('it extends the wrist, then flexes the big toe'), 'it duỗi cổ tay, then gập ngón chân cái');
  assert.equal(vi('extends from the pelvis'), 'extends from the pelvis');
  assert.equal(protectTerms('innervated by').restore('Đó là ZQ0 là thần kinh nách'), 'Nó được chi phối bởi thần kinh nách');
});

test('library search respects Vietnamese marks when they are typed and ignores them when not', () => {
  const { searchLibrary, VIDEO_LIBRARY } = createAppLoader({})('src/lib/video-library.ts');
  const titles = (q) => Array.from(searchLibrary(q)).flatMap((g) => Array.from(g.videos, (v) => v.titleVi));
  assert.equal(titles('  ').length, VIDEO_LIBRARY.flatMap((g) => g.videos).length);
  assert.ok(titles('co mong').includes('Cơ vùng mông — phần 1'));
  assert.deepEqual(titles('mông cơ'), titles('CƠ MÔNG'));
  assert.ok(titles('đau cổ').some((t) => t.startsWith('Hướng dẫn đau cổ')));
  assert.ok(titles('physiotutors red flag').length === 1);
  assert.deepEqual(titles('xyzkhongco'), []);
});

test('a half-watched video keeps its place, a finished one is taken off', () => {
  const { withProgress } = createAppLoader({})('src/lib/video-library.ts');
  const plain = (v) => JSON.parse(JSON.stringify(v));
  const left = plain(withProgress({}, 'a', 754.6, 1620, 1));
  assert.deepEqual(left, { a: { at: 754, when: 1 } });
  assert.deepEqual(plain(withProgress(left, 'a', 3, 1620, 2)), left, 'a glance at the opening does not lose the place');
  assert.deepEqual(plain(withProgress(left, 'a', 1610, 1620, 3)), {});
  assert.deepEqual(plain(withProgress(left, 'b', 60, 0, 4)), { ...left, b: { at: 60, when: 4 } });
});

test('everyday words keep their clinical meaning, and only where that meaning applies', () => {
  const { protectTerms } = createAppLoader({})('src/lib/msk-terms.ts');
  const vi = (en) => { const locked = protectTerms(en); return locked.restore(locked.text); };
  assert.equal(vi('During inspiration, it contracts'), 'Trong thì hít vào, it co');
  assert.equal(vi('During expiration, the diaphragm'), 'Trong thì thở ra, the cơ hoành');
  assert.equal(vi('you can see this little depression'), 'you can see this chỗ lõm nhỏ');
  assert.equal(vi('anxiety and depression'), 'anxiety and depression');
  assert.equal(vi('three sets of 10'), 'three hiệp 10');
  assert.equal(vi('he sets the timer'), 'he sets the timer');
  assert.equal(vi('in the history of the University'), 'trong lịch sử của trường đại học');
});

test('library search finds a pain area through its group, own words first', () => {
  const { searchLibrary, VIDEO_LIBRARY } = createAppLoader({})('src/lib/video-library.ts');
  const videos = (q) => Array.from(searchLibrary(q)).flatMap((g) => Array.from(g.videos));
  assert.ok(videos('đau gối').length > 0);
  assert.ok(videos('đau gối').every((v) => v.kind === 'rehab'));
  for (const [id, word] of [['vai', 'vai'], ['hong-dui-goi', 'gối'], ['lung-than-minh', 'thân mình']]) {
    const group = VIDEO_LIBRARY.find((g) => g.id === id);
    const found = new Set(videos(word).map((v) => v.id));
    assert.ok(group.videos.every((v) => found.has(v.id)), word);
  }
  const inGroup = Array.from(searchLibrary('gối')).find((g) => g.id === 'hong-dui-goi').videos;
  assert.match(`${inGroup[0].titleVi} ${inGroup[0].summary}`, /gối/i);
});

test('misheard tendons stay tendons, and plain "core" and "history" are not forced into clinical terms', () => {
  const { protectTerms } = createAppLoader({})('src/lib/msk-terms.ts');
  const vi = (en) => { const locked = protectTerms(en); return locked.restore(locked.text); };
  assert.match(vi('we have these tenderness bands these tenderness intersections'), /các dải gân .*các đường ngang gân/);
  assert.match(vi('isometrics can be for tender adaptation'), /sự thích nghi của gân/);
  assert.match(vi('to locate the area of tenderness'), /đau khi ấn/);
  assert.match(vi('tender over the greater tracer'), /mấu chuyển lớn/);
  assert.doesNotMatch(vi('one of the core treatment modalities'), /nhóm cơ/);
  assert.equal(vi('the core idea'), 'the core idea');
  assert.equal(vi('the history of medicine'), 'the history of medicine');
});
