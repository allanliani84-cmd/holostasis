(function () {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const form = $('#editing-form');
  const fields = $('#enquiry-fields');
  const status = $('#editing-status');
  const sent = $('#enquiry-sent');
  const submit = form.querySelector('[type=submit]');
  const rights = $('#enquiry-rights');
  const address = 'hello@holostasis.co.uk';
  let busy = false;

  // Show only the questions that suit the chosen work. Hidden ones are switched off so they are not checked or sent.
  function update() {
    const work = form.elements.work.value;
    fields.hidden = !work;
    for (const label of form.querySelectorAll('[data-for]')) {
      label.hidden = !label.dataset.for.split(' ').includes(work);
      label.querySelector('input').disabled = label.hidden;
    }
    rights.hidden = !form.elements.files.value.trim();
    form.elements.rights.disabled = rights.hidden;
  }

  function emailLink(data) {
    const text = Object.entries(data).filter(([name, value]) => value && !['website','rights'].includes(name))
      .map(([name, value]) => name + ': ' + value).join('\n');
    const link = document.createElement('a');
    // Very long links are cut short by some email apps.
    link.href = 'mailto:' + address + '?subject=' + encodeURIComponent('Editing enquiry') + '&body=' + encodeURIComponent(text.slice(0,1500));
    link.textContent = address;
    return link;
  }

  form.addEventListener('change', update);
  form.elements.files.addEventListener('input', update);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(form));
    busy = true;
    submit.setAttribute('aria-busy','true');
    submit.textContent = 'Sending…';
    status.textContent = '';
    try {
      let response;
      let result;
      try {
        response = await fetch('/api/editing-enquiry', {
          method: 'POST',
          headers: { 'Content-Type':'application/json' },
          body: JSON.stringify(data),
          signal: AbortSignal.timeout?.(15000),
        });
        result = await response.json();
      } catch { /* Handled below as not confirmed. */ }
      if (response?.ok && result?.ok) {
        $('#enquiry-sent-to').textContent = 'Thank you, ' + data.name.trim() + '. I will reply to ' + data.email.trim() + '.';
        form.reset();
        update();
        form.hidden = true;
        sent.hidden = false;
        sent.querySelector('h3').focus();
      } else if (response?.status === 400 && result?.error) {
        status.textContent = result.error;
        const field = result.field && form.querySelector('[name="' + result.field + '"]');
        if (field) {
          const more = field.closest('details');
          if (more) more.open = true;
          field.focus();
        }
      } else {
        const limited = response?.status === 429 && result?.error;
        status.replaceChildren(
          limited ? result.error + ' Please email ' : 'We could not confirm that your enquiry was sent. Your answers are still here, so you can try again, or email ',
          emailLink(data),
          '.' + (result?.code ? ' Reference: ' + result.code + '.' : ''));
      }
    } finally {
      busy = false;
      submit.removeAttribute('aria-busy');
      submit.textContent = 'Send enquiry';
    }
  });
  // A required answer inside the closed section would otherwise stop the form with no visible reason.
  form.addEventListener('invalid', event => {
    const more = event.target.closest('details');
    if (more) more.open = true;
  }, true);
  $('#enquiry-again').addEventListener('click', () => {
    sent.hidden = true;
    form.hidden = false;
    form.elements.work[0].focus();
  });
  const today = new Date();
  form.elements.deadline.min = [today.getFullYear(), today.getMonth()+1, today.getDate()].map(part => String(part).padStart(2,'0')).join('-');
  update();
})();
