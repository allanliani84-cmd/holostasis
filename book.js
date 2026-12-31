(function () {
  'use strict';

  const endpoint = '/api/booking-calendar';
  const $ = selector => document.querySelector(selector);
  const { node, read, breakdown, create, vehicleLabel } = window.HolostasisBooking;
  const tools = window.HolostasisBookingTools;
  const message = $('#booking-status');
  const list = $('#available-times');
  const details = $('#booking-details');
  const timeSection = $('#booking-time');
  const done = $('#booking-done');
  const form = $('#reserve-form');
  const submit = form.querySelector('button[type=submit]');
  const release = $('#release-time');
  const formatDay = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'UTC' });
  const formatMonth = new Intl.DateTimeFormat('en-GB', { month:'long', year:'numeric', timeZone:'UTC' });
  const dateButtons = $('#booking-days');
  const previous = $('#booking-previous');
  const next = $('#booking-next');
  const monthPanel = $('#booking-month');
  const legend = $('#booking-legend');
  const earliest = $('#booking-earliest');
  const timeLabel = $('#booking-times-label');
  const choice = read(location.search);
  const { quote, options, vehicle } = choice;
  const normalize = text => text.trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const matches = slot => !quote || normalize(slot.service) === normalize(quote.pack.name);
  const updateSummary = create($('#booking-summary'));
  const postcodeForm = $('#postcode-form');
  const postcodeInput = postcodeForm.elements.postcode;
  const postcodeSubmit = postcodeForm.querySelector('button');
  const refresh = $('#refresh-times');
  const selection = JSON.stringify([quote?.pack.id,options]);
  const packageRequest = quote ? { package:quote.pack.id,...options } : null;
  let postcode = '';
  let slots = [];
  let stale = false;
  let month;
  let day;
  const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  let key = newKey();
  let held = null;
  let customer = null;
  let timer;
  let busy = false;
  const storageKey = 'holostasis-booking-hold';
  const draftKey = 'holostasis-booking-draft';
  const draftFields = ['name','email','phone','location','notes'];
  const formStatus = $('#booking-form-status');
  const problem = $('#booking-problem');
  const retry = $('#booking-retry');
  let retryWork = null;
  $('#booking-problem-email').href = 'mailto:hello@holostasis.co.uk?subject=' +
    encodeURIComponent('Booking request' + (quote ? ': '+quote.pack.name : ''));
  const loginUrl = 'account.html?' + new URLSearchParams({ returnTo:'/book.html' + location.search });
  for (const link of document.querySelectorAll('[data-booking-login]')) link.href = loginUrl;
  if (quote) {
    $('#booking-edit').href = (quote.pack.clean ? 'automotive.html' : 'wheel-wonders.html')+location.search+'#finder';
    // Leaves room for the package summary that the server adds to the notes.
    form.elements.notes.maxLength = 600;
  }

  function stored(name) {
    try { return JSON.parse(sessionStorage.getItem(name)); }
    catch { return null; /* Booking also works with browser storage disabled. */ }
  }
  function store(name, value) {
    try {
      if (value) sessionStorage.setItem(name,JSON.stringify(value));
      else sessionStorage.removeItem(name);
    } catch { /* Booking also works with browser storage disabled. */ }
  }
  function saveDraft() {
    store(draftKey,{ postcode, ...Object.fromEntries(draftFields.map(name => [name,form.elements[name].value])) });
  }
  function savedHold() {
    const saved = stored(storageKey);
    return saved?.slot && Date.parse(saved.slot.expires) > Date.now() && /^[0-9a-f]{64}$/.test(saved.key) ? saved : null;
  }

  function showIdentity(identity) {
    customer = identity || null;
    $('[data-account-nav]').href = customer ? 'account.html' : loginUrl;
    for (const prompt of document.querySelectorAll('[data-guest-prompt]')) prompt.hidden = Boolean(customer);
    $('#guest-details').hidden = Boolean(customer);
    for (const name of ['name','email']) form.elements[name].disabled = Boolean(customer);
    $('#booking-identity').textContent = customer ? 'Booking as '+customer.name+'.' : '';
  }

  // Saves signed-in customers typing their phone number and address again.
  let filled = false;
  async function fillFromLastBooking() {
    if (!customer || filled) return;
    filled = true;
    const { phone, location:place } = form.elements;
    if (phone.value || place.value) return;
    try {
      const response = await fetch('/api/customer-account', { cache:'no-store' });
      const data = response.ok ? await response.json() : null;
      // The owner's list holds other people's bookings.
      if (!data || data.customer?.isAdmin || phone.value || place.value) return;
      const last = tools.lastDetails(data.bookings,postcode);
      if (last.phone) phone.value = last.phone;
      if (last.location) place.value = last.location;
      $('#booking-filled').hidden = !(last.phone || last.location);
      saveDraft();
    } catch { /* The customer can type them instead. */ }
  }

  const label = slot => formatDay.format(new Date(slot.day + 'T12:00:00Z')) + ' · ' + slot.time + '–' + slot.end_time;
  const same = (left, right) => left?.id === right?.id && left?.day === right?.day && left?.time === right?.time;

  // Step 2 is "time" and step 3 is "details". The browser's Back button moves between them.
  function show(step, focus = true) {
    timeSection.hidden = step !== 'time';
    details.hidden = step !== 'details';
    done.hidden = step !== 'done';
    const items = document.querySelectorAll('.booking-steps li');
    items[1].classList.toggle('is-done',step !== 'time');
    items[2].classList.toggle('is-done',step === 'done');
    for (const [i,name] of [[1,'time'],[2,'details']]) {
      if (step === name) items[i].setAttribute('aria-current','step');
      else items[i].removeAttribute('aria-current');
    }
    const resume = node('button','Continue','button primary');
    resume.type = 'button';
    resume.addEventListener('click',openDetails);
    updateSummary(step === 'time' ? choice : { quote:null },held && resume);
    if (step === 'details') {
      fillFromLastBooking();
      $('#final-when').textContent = [label(held),postcode,quote && vehicleLabel(choice)].filter(Boolean).join(' · ');
      $('#final-lines').replaceChildren(...(quote ? [breakdown(quote)] : [node('p',held.service)]));
    }
    if (step === 'time') {
      renderCalendar();
      if (stale) run(null,reload);
    }
    if (focus) {
      const section = { time:timeSection, details, done }[step];
      section.querySelector('h2').focus({ preventScroll:true });
      $('.booking-main').scrollIntoView({ block:'start' });
    }
  }
  function openDetails() {
    if (!held) return;
    if (history.state?.step !== 'details') history.pushState({ step:'details' },'');
    message.textContent = '';
    show('details');
  }
  function openTime() {
    if (history.state?.step === 'details') history.replaceState(null,'');
    show('time');
  }
  addEventListener('popstate',() => {
    if (history.state?.step === 'details' && held) show('details');
    else if (details.hidden === false || done.hidden === false) show('time');
  });

  async function request(data) {
    let response;
    let result;
    try {
      response = await fetch(endpoint, {
        cache: 'no-store',
        signal: AbortSignal.timeout?.(20000),
        ...(data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {}),
      });
      result = await response.json();
    } catch {
      throw Object.assign(Error('We could not reach the booking calendar. Check your connection and try again.'), { unavailable:true });
    }
    if (response.status>=500) {
      throw Object.assign(Error('We could not reach the booking calendar just now.' +
        (result.code ? ' Reference: '+result.code+'.' : '')), { unavailable:true });
    }
    if (!response.ok) throw Object.assign(Error(result.error), { status: response.status });
    return result;
  }

  function setHold(slot) {
    clearInterval(timer);
    held = slot;
    formStatus.textContent = '';
    $('#hold-warning').textContent = '';
    store(storageKey,held && { key, slot:held, postcode, selection });
    if (!held) return;
    $('#chosen-time').textContent = slot.service + ' · ' + label(slot);
    const count = () => {
      const left = Math.ceil((Date.parse(slot.expires)-Date.now())/1000);
      if (left <= 0) {
        setHold(null);
        stale = true;
        openTime();
        message.textContent = 'Your hold expired. Choose an available time to continue. Your details are still here.';
        return;
      }
      $('#hold-expiry').textContent = 'Held for you: ' + Math.floor(left/60) + ':' + String(left%60).padStart(2,'0') + ' left';
      if (left <= 120 && !$('#hold-warning').textContent) $('#hold-warning').textContent = 'Your time is held for 2 more minutes.';
    };
    timer = setInterval(count,1000);
    count();
  }

  function shiftMonth(value, offset) {
    const date = new Date(value + '-01T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth()+offset);
    return date.toISOString().slice(0,7);
  }

  async function choose(slot, button, attemptKey) {
    if (same(slot,held)) return openDetails();
    // Trying again after a dropped reply reuses the key.
    await run(button, async () => {
      try {
        if (held) {
          await request({ action:'release', id:held.id, key });
          setHold(null);
        }
        key = attemptKey;
        const result = await request({
          action:'hold', id:slot.id, key, ...packageRequest, postcode, day:slot.day, time:slot.time,
        });
        setHold({ ...slot, expires:result.expires });
      } catch (error) {
        if (error.status===409) {
          setHold(null);
          await reload();
        }
        throw error;
      }
      day = slot.day;
      month = day.slice(0,7);
      stale = true;
      openDetails();
    });
  }

  // The held time is no longer in the free list, so add it back to show its own state.
  const shownSlots = () => (held ? [...slots.filter(slot => !same(slot,held)),held] : [...slots])
    .sort((left,right) => (left.day+left.time).localeCompare(right.day+right.time));

  function renderTimes(all) {
    list.replaceChildren();
    timeLabel.textContent = day ? 'Times for ' + formatDay.format(new Date(day+'T12:00:00Z')) : 'Select an available date.';
    const available = all.filter(slot => slot.day===day);
    if (day && !available.length) timeLabel.textContent = 'There are no other times for this date.';
    for (const slot of available) {
      const mine = same(slot,held);
      const select = node('button',slot.time+'–'+slot.end_time+(quote?'':' · '+slot.service),'booking-time'+(mine ? ' is-held' : ''));
      select.type = 'button';
      if (mine) select.append(node('small','Held for you'));
      const attemptKey = newKey();
      select.addEventListener('click', () => choose(slot,select,attemptKey));
      list.append(select);
    }
  }

  function renderCalendar() {
    const all = shownSlots();
    monthPanel.hidden = legend.hidden = !all.length;
    earliest.hidden = !slots.length || Boolean(held);
    if (!all.length) {
      list.replaceChildren();
      timeLabel.textContent = quote && postcode && !stale && problem.hidden
        ? 'No times fit this package in the next four weeks. Try a different package or contact Holostasis.' : '';
      return;
    }
    if (slots.length) earliest.querySelector('strong').textContent = label(slots[0]);
    const firstMonth = all[0].day.slice(0,7);
    const lastMonth = all[all.length-1].day.slice(0,7);
    if (!month || month<firstMonth || month>lastMonth) month = firstMonth;
    if (day && !day.startsWith(month+'-')) day = null;
    const days = new Set(all.map(slot => slot.day));
    const first = new Date(month+'-01T12:00:00Z');
    $('#booking-month-title').textContent = formatMonth.format(first);
    previous.disabled = month===firstMonth;
    next.disabled = month===lastMonth;
    dateButtons.replaceChildren();
    for (let i=0;i<(first.getUTCDay()+6)%7;i++) dateButtons.append(node('span',''));
    for (let date=first; date.toISOString().slice(0,7)===month; date.setUTCDate(date.getUTCDate()+1)) {
      const value = date.toISOString().slice(0,10);
      const button = node('button',String(date.getUTCDate()),'booking-day');
      button.type = 'button';
      button.disabled = !days.has(value);
      button.dataset.day = value;
      button.setAttribute('aria-label',formatDay.format(date)+(button.disabled?', unavailable':', available'));
      button.setAttribute('aria-pressed',String(value===day));
      button.addEventListener('click',() => {
        day = value;
        for (const option of dateButtons.querySelectorAll('button')) {
          option.setAttribute('aria-pressed',String(option.dataset.day===day));
        }
        renderTimes(shownSlots());
        list.scrollIntoView({ block:'nearest' });
      });
      dateButtons.append(button);
    }
    renderTimes(all);
  }

  previous.addEventListener('click',() => { month = shiftMonth(month,-1); day = null; renderCalendar(); });
  next.addEventListener('click',() => { month = shiftMonth(month,1); day = null; renderCalendar(); });
  let earliestKey = newKey();
  earliest.addEventListener('click',() => { if (slots.length) choose(slots[0],earliest,earliestKey); });

  async function load() {
    if (quote && !postcode) {
      try {
        const response = await fetch('/api/customer-account?session=1', { cache:'no-store' });
        showIdentity(response.ok ? (await response.json()).customer : null);
      } catch { showIdentity(null); }
      return;
    }
    let data;
    try { data = await request(quote ? { action:'availability', ...packageRequest, postcode } : undefined); }
    catch (error) {
      // Do not leave out-of-date times on screen.
      slots = [];
      stale = true;
      renderCalendar();
      throw error;
    }
    refresh.hidden = false;
    stale = false;
    earliestKey = newKey();
    showIdentity(data.customer);
    slots = data.slots.filter(matches).sort((left,right) => (left.day+left.time).localeCompare(right.day+right.time));
    renderCalendar();
  }

  // The hold, booking or release has already succeeded, so a failed refresh must not look like it did not.
  async function reload() {
    try { await load(); }
    catch {
      refresh.hidden = false;
      timeLabel.textContent = 'We could not refresh the available times.';
    }
  }

  async function run(button, work) {
    if (busy) return;
    busy = true;
    problem.hidden = true;
    if (button) {
      button.disabled = true;
      button.setAttribute('aria-busy','true');
    }
    formStatus.textContent = '';
    try { await work(); }
    catch (error) {
      const errorText = error.message || 'Please try again.';
      if (error.unavailable && button === submit) {
        const link = node('a','hello@holostasis.co.uk');
        link.href = 'mailto:hello@holostasis.co.uk?subject=' + encodeURIComponent('Please check my booking');
        formStatus.replaceChildren('We could not confirm whether your appointment was reserved. Before booking another time, please email ',link,
          ' and we will check.' + (customer ? ' You can also look in your profile.' : ''));
      } else if (error.unavailable && button !== release) {
        message.textContent = '';
        $('#booking-problem-text').textContent = errorText;
        retryWork = work;
        problem.hidden = false;
        problem.scrollIntoView({ block:'nearest' });
      } else if (held && (button === submit || button === release)) formStatus.textContent = errorText;
      else message.textContent = errorText;
    }
    finally {
      busy = false;
      if (button) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    }
  }

  async function checkPostcode() {
    slots = [];
    month = null;
    day = null;
    stale = true;
    renderCalendar();
    refresh.hidden = true;
    message.textContent = 'Checking availability…';
    await load();
    message.textContent = '';
  }

  form.addEventListener('input',saveDraft);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!held) return;
    const slot = held;
    const usedLocation = form.elements.location.value.trim();
    run(submit, async () => {
      try {
        await request({
          ...Object.fromEntries(new FormData(form)), ...packageRequest, vehicle,
          action:'book', id:slot.id, key, postcode, asGuest:!customer,
        });
      } catch (error) {
        if (error.status === 409) {
          setHold(null);
          await reload();
          openTime();
        } else if (error.status === 401) {
          await reload();
        }
        throw error;
      }
      setHold(null);
      key = newKey();
      form.reset();
      store(draftKey,null);
      stale = true;
      $('#booking-confirmation').textContent = slot.service + ' · ' + label(slot);
      $('#booking-calendar').replaceChildren(tools.calendarMenu({ ...slot, location:usedLocation }));
      $('#booking-account-link').hidden = !customer;
      message.textContent = '';
      history.replaceState(null,'');
      show('done');
    });
  });

  $('#change-time').addEventListener('click',openTime);
  release.addEventListener('click', () => {
    if (!held) return;
    run(release, async () => {
      await request({ action: 'release', id: held.id, key });
      setHold(null);
      key = newKey();
      await reload();
      openTime();
      message.textContent = 'The time was released.';
    });
  });
  postcodeForm.hidden = !quote;
  postcodeForm.addEventListener('submit', event => {
    event.preventDefault();
    postcodeInput.blur();
    run(postcodeSubmit, async () => {
      if (held) await request({ action:'release', id:held.id, key });
      setHold(null);
      postcode = postcodeInput.value.trim().toUpperCase();
      postcodeInput.value = postcode;
      saveDraft();
      show('time',false);
      await checkPostcode();
      if (slots.length) earliest.scrollIntoView({ block:'nearest' });
    });
  });
  retry.addEventListener('click', () => { if (retryWork) run(retry, retryWork); });
  refresh.addEventListener('click', event => run(event.currentTarget, load));

  const draft = stored(draftKey);
  if (draft) for (const name of draftFields) form.elements[name].value = draft[name] || '';
  updateSummary(choice);
  run(null, async () => {
    const saved = savedHold();
    if (saved && matches(saved.slot) && (!quote || (saved.postcode && saved.selection===selection))) {
      key = saved.key;
      postcode = saved.postcode || '';
      postcodeInput.value = postcode;
      await load();
      day = saved.slot.day;
      month = day.slice(0,7);
      setHold(saved.slot);
      openDetails();
      return;
    }
    if (saved) {
      await request({ action:'release', id:saved.slot.id, key:saved.key });
      setHold(null);
    }
    postcode = quote && draft?.postcode || '';
    postcodeInput.value = postcode;
    if (postcode) await checkPostcode();
    else {
      await load();
      renderCalendar();
      // Without a package, only times published individually by the owner can be booked.
      if (!quote) {
        $('#booking-choose').hidden = Boolean(slots.length);
        timeSection.hidden = !slots.length;
      }
    }
  });
})();
