// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const Q = require('../quote-model.js');
const tools = require('../booking-tools.js');
const handler = require('../api/booking-calendar.js');

const booking = { service:'Mini Valet', day:'2027-01-05', time:'10:00', end_time:'12:00', location:'1 Test St, Birmingham' };

test('calendar entries use the right moment in winter and summer', () => {
  assert.match(tools.calendarFile(booking), /DTSTART:20270105T100000Z\r\nDTEND:20270105T120000Z/);
  assert.match(tools.calendarFile({ ...booking, day:'2027-07-05' }), /DTSTART:20270705T090000Z\r\nDTEND:20270705T110000Z/);
  assert.equal(new URL(tools.googleUrl(booking)).searchParams.get('dates'), '20270105T100000Z/20270105T120000Z');
});

test('calendar text is escaped and lines are folded', () => {
  const file = tools.calendarFile({ ...booking, location:'A; B, C\nEND:VEVENT ' + 'é'.repeat(120) });
  assert.match(file, /LOCATION:A\\; B\\, C\\nEND:VEVENT/);
  for (const line of file.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
});

test('book again rebuilds every kind of booking from the notes the website saves', async () => {
  const realFetch = globalThis.fetch;
  process.env.HOLOSTASIS_REVIEWS_TOKEN = 'test-token';
  let checked = 0;
  try {
    for (const pack of Q.packages.filter(item => item.extraPrice === undefined)) {
      for (const size of pack.clean && pack.clean !== 'bike' ? ['','medium','large'] : ['']) {
        for (const petHair of [false,true]) for (const photos of [0,12]) for (const filming of [0,90]) for (const [shortReels,longVideos] of [[0,0],[1,0],[3,2],[0,2]]) {
          const chosen = { package:pack.id, size, petHair, photos, filming, shortReels, longVideos, vehicle:'motorbike' };
          let saved;
          globalThis.fetch = async (url, options) => { saved = JSON.parse(options.body).notes; return Response.json({ ok:true }); };
          await handler({ method:'POST', headers:{ host:'a', origin:'https://a' }, body:{ ...chosen, action:'book', notes:'Pet hair removal please' } },
            { setHeader() {}, status() { return this; }, json() {} });
          const url = new URL(tools.bookAgain({ service:pack.name, notes:saved }),'https://a');
          assert.equal(url.pathname, '/book.html', JSON.stringify(chosen));
          const again = Q.estimatePackage(url.searchParams.get('package'), Object.fromEntries(url.searchParams));
          const before = Q.estimatePackage(pack.id, chosen);
          assert.deepEqual([again.min,again.max,again.onSite], [before.min,before.max,before.onSite], JSON.stringify(chosen));
          checked++;
        }
      }
    }
  } finally { globalThis.fetch = realFetch; }
  assert.ok(checked > 500);
});

test('older or changed bookings open the package to choose again, and unknown services offer nothing', () => {
  assert.equal(tools.bookAgain({ service:'Full Valet', notes:'Gate code' }), 'automotive.html?package=full#finder');
  assert.equal(tools.bookAgain({ service:'Snapshot' }), 'wheel-wonders.html?package=snapshot#finder');
  assert.equal(tools.bookAgain({ service:'Mini Valet', notes:'Vehicle: small\nSomething old\nWebsite estimate: £45' }), 'automotive.html?package=mini#finder');
  assert.equal(tools.bookAgain({ service:'Custom day' }), null);
});

test('saved details come from the latest booking, but never an address in another postcode', () => {
  const list = [{ day:'2026-01-01', time:'10:00', phone:'1', location:'Old' }, { day:'2026-02-01', time:'10:00', phone:'2', location:'9 New St, B1 1AA' }];
  assert.deepEqual(tools.lastDetails(list,'b11aa'), { phone:'2', location:'9 New St, B1 1AA' });
  assert.deepEqual(tools.lastDetails(list,'CV1 1AA'), { phone:'2', location:'' });
  assert.deepEqual(tools.lastDetails([],'B1 1AA'), { phone:'', location:'' });
});
