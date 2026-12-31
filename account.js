(function () {
  'use strict';

  const endpoint = '/api/customer-account';
  const status = document.querySelector('#account-status');
  const login = document.querySelector('#login-form');
  const signup = document.querySelector('#signup-form');
  const setup = document.querySelector('#setup-form');
  const heading = document.querySelector('#account-heading');
  const signOut = document.querySelector('#sign-out');
  let invite = new URLSearchParams(location.hash.slice(1)).get('invite');
  const returnTo = new URLSearchParams(location.search).get('returnTo') || '';
  const bookingReturn = returnTo === '/book.html' || returnTo.startsWith('/book.html?') ? returnTo : '';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);


  const formatDay = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'UTC' });
  const ukClock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/London',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });

  function node(tag, value, className) {
    const element = document.createElement(tag);
    element.textContent = value;
    if (className) element.className = className;
    return element;
  }

  const tools = window.HolostasisBookingTools;

  function link(label, href) {
    const element = node('a', label, 'button ghost');
    element.href = href;
    return element;
  }

  // Asks Holostasis to move or cancel. The appointment itself only changes once Holostasis confirms it.
  function changeForm(booking) {
    const box = node('details', '', 'appointment-change');
    const form = node('form', '', 'contact-form');
    const kinds = node('fieldset', '', 'change-kinds');
    kinds.append(node('legend', 'What would you like to do?'));
    for (const [value, label] of [['move','Move it'],['cancel','Cancel it']]) {
      const choice = node('label', '');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'change';
      input.value = value;
      input.required = true;
      choice.append(input, node('span', label));
      kinds.append(choice);
    }
    const question = node('label', 'Message (optional)');
    const text = document.createElement('textarea');
    text.name = 'message';
    text.rows = 3;
    text.maxLength = 1000;
    const questionText = question.firstChild;
    question.append(text);
    const send = node('button', 'Send request', 'button primary');
    send.type = 'submit';
    const result = node('p', '', 'account-small');
    result.setAttribute('role', 'status');
    kinds.addEventListener('change', () => {
      const moving = form.elements.change.value === 'move';
      questionText.data = moving ? 'Which days or times would suit you?' : 'Message (optional)';
      text.required = moving;
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (send.disabled) return;
      send.disabled = true;
      result.textContent = 'Sending…';
      const { day, time, service } = booking;
      const data = { change:form.elements.change.value, message:text.value.trim(), day, time, service };
      let reply;
      let answer;
      try {
        reply = await fetch('/api/booking-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
          signal: AbortSignal.timeout?.(35000),
        });
        answer = await reply.json();
      } catch { /* Handled below as not confirmed. */ }
      send.disabled = false;
      if (reply?.ok && answer?.ok) {
        const sent = node('p', 'Request sent. Your appointment stays as it is until Holostasis replies to confirm the change.', 'appointment-sent');
        sent.tabIndex = -1;
        sent.setAttribute('role', 'status');
        box.replaceWith(sent);
        sent.focus();
        return;
      }
      if ([400,401,409].includes(reply?.status) && answer?.error) {
        result.textContent = answer.error;
        return;
      }
      const email = node('a', 'hello@holostasis.co.uk');
      email.href = 'mailto:hello@holostasis.co.uk?subject=' + encodeURIComponent((data.change === 'move' ? 'Move' : 'Cancel') + ' my booking: ' + service) +
        '&body=' + encodeURIComponent([service, day + ' at ' + time, data.message].filter(Boolean).join('\n'));
      result.replaceChildren('We could not confirm that your request was sent. Please email ', email, ' instead.');
    });
    form.append(kinds, question, send, result);
    box.append(node('summary', 'Change or cancel'), form);
    return box;
  }

  function customerActions(booking, upcoming) {
    if (upcoming) return [tools.calendarMenu(booking), changeForm(booking)];
    const actions = node('div', '', 'appointment-actions');
    const again = tools.bookAgain(booking);
    if (again) actions.append(link('Book again', again));
    // Only a visit that was not cancelled can be reviewed.
    if (['confirmed','completed'].includes(booking.status)) {
      actions.append(link('Leave a review', 'index.html?review=' + encodeURIComponent(tools.reviewService(booking)) + '#reviews'));
    }
    return actions.childNodes.length ? [actions] : [];
  }

  function renderList(selector, list, empty, actions) {
    const container = document.querySelector(selector);
    container.replaceChildren();
    if (!list.length) container.append(node('p', empty));
    for (const booking of list) {
      const card = node('article', '', 'appointment');
      card.append(
        node('p', booking.status, 'appointment-status'),
        node('h3', booking.service),
        node('p', formatDay.format(new Date(booking.day + 'T12:00:00Z')) + ' · ' + booking.time + (booking.end_time ? '–' + booking.end_time : '')),
      );
      if (booking.customer_name) card.append(node('p', 'Customer · ' + booking.customer_name));
      if (booking.location) card.append(node('p', 'Location · ' + booking.location));
      if (booking.phone) {
        const phone = node('a', 'Call ' + booking.phone);
        phone.href = 'tel:' + booking.phone.replace(/[^+0-9]/g, '');
        card.append(phone);
      }
      if (booking.notes) card.append(node('p', booking.notes));
      if (actions) card.append(...actions(booking));
      container.append(card);
    }
  }

  function markSession(signedIn) {
    try { sessionStorage.setItem('holostasis-profile', signedIn ? '1' : '0'); }
    catch { /* Session checks still work if browser storage is disabled. */ }
  }

  function show(mode, isAdmin = false) {
    document.querySelector('#owner-controls').hidden = !isAdmin;
    for (const control of document.querySelectorAll('[data-customer-control]')) control.hidden = isAdmin;
    document.querySelector('#owner-history-period').hidden = !isAdmin;
    login.hidden = mode !== 'login';
    signup.hidden = mode !== 'signup';
    setup.hidden = mode !== 'setup';
    document.querySelector('#account-controls').hidden = mode !== 'bookings';
    document.querySelector('#account-bookings').hidden = mode !== 'bookings';
    heading.textContent = mode === 'bookings' ? (isAdmin ? 'Service bookings' : 'My Bookings') : mode === 'setup' ? 'Set your password' : mode === 'signup' ? 'Sign up' : 'Log in';
    document.title = heading.textContent + ' | Holostasis';
    document.querySelector('[data-account-nav]').textContent = mode === 'bookings' ? 'Profile' : 'Log in';
  }

  async function load() {
    if (invite) {
      show('setup');
      status.textContent = '';
      return;
    }
    try {
      const response = await fetch(endpoint, { cache: 'no-store' });
      if (response.status === 401) {
        markSession(false);
        show('login');
        status.textContent = 'Log in to see your appointments.';
        return;
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (bookingReturn) {
        markSession(true);
        location.replace(bookingReturn);
        return;
      }
      const now = ukClock.format(new Date());
      const isAdmin = data.customer.isAdmin === true;
      const upcoming = data.bookings.filter(booking => booking.status === 'confirmed' &&
        (isAdmin || booking.day + ' ' + booking.time >= now));
      const past = data.bookings.filter(booking => isAdmin ? booking.status === 'completed' : !upcoming.includes(booking)).reverse();
      renderList('#upcoming-bookings', upcoming, isAdmin ? 'There are no upcoming customer bookings.' : 'You have no upcoming bookings.', isAdmin ? null : booking => customerActions(booking, true));
      renderList('#past-bookings', past, isAdmin ? 'No completed appointments in the last 30 days.' : 'You have no past bookings.', isAdmin ? null : booking => customerActions(booking, false));
      markSession(true);
      status.textContent = 'Welcome, ' + data.customer.name + '.';
      show('bookings', isAdmin);
    } catch {
      show('login');
      status.textContent = 'My Bookings is temporarily unavailable. Please try again.';
    }
  }

  async function action(button, payload) {
    button.disabled = true;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      if (payload.action === 'setup') {
        markSession(false);
        invite = null;
        setup.reset();
        show('login');
        status.textContent = 'Password saved. Log in with your email and new password.';
        return;
      }
      if (payload.action === 'login') login.reset();
      if (payload.action === 'signup') signup.reset();
      if (payload.action === 'sign-out') {
        markSession(false);
        try { sessionStorage.removeItem('holostasis-booking-draft'); }
        catch { /* Nothing was stored. */ }
        document.querySelector('#upcoming-bookings').replaceChildren();
        document.querySelector('#past-bookings').replaceChildren();
      }
      await load();
    } catch (error) {
      status.textContent = error.message || 'Please try again.';
    } finally {
      button.disabled = false;
    }
  }

  document.querySelector('#open-signup').addEventListener('click', () => {
    show('signup');
    status.textContent = '';
    signup.elements.name.focus();
  });
  document.querySelector('#open-login').addEventListener('click', () => {
    show('login');
    status.textContent = '';
    login.elements.email.focus();
  });
  signup.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(signup);
    action(event.submitter, {
      action:'signup', name:fields.get('name'), email:fields.get('email'), password:fields.get('password')
    });
  });
  login.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(login);
    action(event.submitter, { action:'login', email:fields.get('email'), password:fields.get('password') });
  });
  setup.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(setup);
    if (fields.get('password') !== fields.get('confirmPassword')) {
      status.textContent = 'The passwords do not match.';
      return;
    }
    action(event.submitter, { action:'setup', invite, password:fields.get('password') });
  });
  signOut.addEventListener('click', () => action(signOut, { action: 'sign-out' }));
  load();
})();
