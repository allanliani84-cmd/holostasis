// Shared by My Bookings and the booking page: calendar entries, booking again and saved details.
(function (root) {
  'use strict';

  const Q = root.HolostasisQuote || (typeof require !== 'undefined' ? require('./quote-model.js') : null);
  const tidy = text => String(text || '').trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const packageFor = booking => Q.packages.find(pack => pack.extraPrice === undefined && tidy(pack.name) === tidy(booking.service));
  const ukClock = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/London', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
  });

  // Appointments are in UK time. Calendars get the exact moment, so they are right wherever the phone is set.
  function moment(day, time) {
    const asUtc = Date.parse(day + 'T' + time + ':00Z');
    const shown = Date.parse(ukClock.format(new Date(asUtc)).replace(' ','T') + ':00Z');
    return new Date(asUtc - (shown - asUtc));
  }
  const stamp = date => date.toISOString().replace(/[-:]|\.\d+/g,'');
  function times(booking) {
    const start = moment(booking.day,booking.time);
    let end = booking.end_time ? moment(booking.day,booking.end_time) : start;
    if (end < start) end = new Date(end.getTime()+86400000);
    return [stamp(start),stamp(end)];
  }

  function calendarFile(booking) {
    const text = value => String(value).replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n');
    const [start,end] = times(booking);
    const lines = [
      'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Holostasis//Bookings//EN','BEGIN:VEVENT',
      'UID:'+start+'-'+tidy(booking.service).replaceAll(' ','-')+'@holostasis.co.uk','DTSTAMP:'+stamp(new Date()),
      'DTSTART:'+start,...(end === start ? [] : ['DTEND:'+end]),
      'SUMMARY:'+text('Holostasis: '+booking.service),
      ...(booking.location ? ['LOCATION:'+text(booking.location)] : []),
      'END:VEVENT','END:VCALENDAR',
    ];
    // The format allows 75 bytes a line, and accented letters can use more than one.
    const encoder = new TextEncoder();
    return lines.map(line => {
      let result = '';
      let size = 0;
      for (const letter of line) {
        const bytes = encoder.encode(letter).length;
        if (size+bytes > 73) {
          result += '\r\n ';
          size = 1;
        }
        result += letter;
        size += bytes;
      }
      return result;
    }).join('\r\n')+'\r\n';
  }

  function googleUrl(booking) {
    return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
      action:'TEMPLATE', text:'Holostasis: '+booking.service, dates:times(booking).join('/'),
      ...(booking.location ? { location:booking.location } : {}),
    });
  }

  function calendarMenu(booking) {
    const menu = document.createElement('details');
    menu.className = 'calendar-menu';
    const summary = document.createElement('summary');
    summary.textContent = 'Add to calendar';
    const file = document.createElement('button');
    file.type = 'button';
    file.className = 'button ghost';
    file.textContent = 'Apple or Outlook';
    file.addEventListener('click',() => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([calendarFile(booking)],{ type:'text/calendar;charset=utf-8' }));
      link.download = 'holostasis-booking.ics';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),10000);
    });
    const google = document.createElement('a');
    google.className = 'button ghost';
    google.textContent = 'Google Calendar';
    google.href = googleUrl(booking);
    google.target = '_blank';
    google.rel = 'noopener noreferrer';
    const choices = document.createElement('div');
    choices.className = 'appointment-actions';
    choices.append(file,google);
    menu.append(summary,choices);
    return menu;
  }

  // The website writes the chosen options at the start of the notes, ending with the estimate.
  function savedOptions(pack, notes) {
    const lines = String(notes || '').split('\n').map(line => line.trim());
    const end = lines.findIndex(line => line.startsWith('Website estimate: '));
    if (end < 0) return null;
    const chosen = lines.slice(0,end);
    const vehicle = chosen[0]?.match(/^Vehicle: (\w+)$/)?.[1] || '';
    const labels = vehicle ? chosen.slice(1) : chosen;
    const has = id => labels.includes(Q.packages.find(item => item.id === id).name);
    const count = (id, words) => (has(id) ? 1 : 0) + Number(labels.map(label => label.match(words)?.[1]).find(Boolean) || 0);
    const options = {
      size:['medium','large'].includes(vehicle) ? vehicle : '',
      petHair:labels.includes('Pet hair removal'),
      photos:Q.packages.find(item => !item.clean && item.photos && !item.minutes && labels.includes(item.name))?.photos || 0,
      filming:pack.clean ? (has('filming-90') ? 90 : has('filming-45') ? 45 : 0) : 0,
      shortReels:count('reel',/^Additional short reel × (\d+)$/),
      longVideos:count('long-video',/^Additional longer video × (\d+)$/),
    };
    // Use them only if they rebuild exactly the same booking.
    const quote = Q.estimatePackage(pack.id,options);
    const same = quote && quote.lines.slice(1).map(line => line.label).join('\n') === labels.join('\n');
    return same ? { vehicle, options } : null;
  }

  function bookAgain(booking) {
    const pack = packageFor(booking);
    if (!pack) return null;
    const saved = savedOptions(pack,booking.notes);
    const page = pack.clean ? 'automotive.html' : 'wheel-wonders.html';
    // Without the saved options, open the package so the vehicle and extras can be chosen again.
    if (!saved) return page+'?package='+pack.id+'#finder';
    const query = new URLSearchParams({ package:pack.id });
    query.set('vehicle',pack.clean ? (pack.clean === 'bike' ? 'motorbike' : 'car') : saved.vehicle || 'car');
    for (const [name,value] of Object.entries(saved.options)) if (value) query.set(name,value === true ? '1' : String(value));
    return 'book.html?'+query;
  }

  function reviewService(booking) {
    const pack = packageFor(booking);
    return !pack ? 'Other' : pack.clean ? 'Auto Clean' : '4 Wheel Wonders';
  }

  const postcodes = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i;
  function lastDetails(bookings, postcode) {
    const latest = [...(bookings || [])].sort((a,b) => (b.day+b.time).localeCompare(a.day+a.time));
    const phone = latest.find(booking => booking.phone)?.phone || '';
    const place = latest.find(booking => booking.location)?.location || '';
    // An address with a different postcode belongs to another visit.
    const found = place.match(postcodes);
    const plain = text => text.replace(/\s/g,'').toUpperCase();
    return { phone, location:found && postcode && plain(found[0]) !== plain(postcode) ? '' : place };
  }

  const api = { calendarFile, googleUrl, calendarMenu, bookAgain, reviewService, lastDetails };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.HolostasisBookingTools = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
