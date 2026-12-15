/* ============================================================
   Northwest Camelid Foundation — Shared Scripts
   ============================================================ */

// Mobile navigation toggle
(function () {
  const toggle = document.querySelector('.nav-toggle');
  const nav    = document.querySelector('.main-nav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', function () {
    const isOpen = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', isOpen);
  });

  // Close nav when a non-dropdown link is clicked
  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      if (!link.closest('.has-dropdown > a') || link.getAttribute('href') !== '#') {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  });

  // Close nav on outside click
  document.addEventListener('click', function (e) {
    if (!nav.contains(e.target) && !toggle.contains(e.target)) {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
})();

// Dropdown behavior
// ─────────────────────────────────────────────────────────────────────────────
// Desktop (≥901px) — pure JS control, no CSS :hover dependency:
//   MOUSE:    mouseenter adds .js-open (closing all others first for mutual
//             exclusion). mouseleave removes .js-open.
//   KEYBOARD: Enter/ArrowDown adds .kb-open. Tab-out and Escape remove it.
//
// Mobile and tablet (≤900px) — click toggles .is-open; CSS shows panel from that class.
// ─────────────────────────────────────────────────────────────────────────────
(function () {
  var mq    = window.matchMedia('(max-width: 900px)');   // true = mobile
  var items = document.querySelectorAll('.has-dropdown');

  // ── Utilities ─────────────────────────────────────────────────────────────
  function setAria(item, val) {
    var t = item.querySelector(':scope > a');
    if (t) t.setAttribute('aria-expanded', String(val));
  }

  function closeAllDesktop() {
    items.forEach(function (i) {
      i.classList.remove('js-open', 'kb-open');
      setAria(i, false);
    });
  }

  function closeAllMobile() {
    items.forEach(function (i) {
      i.classList.remove('is-open');
      setAria(i, false);
    });
  }

  // ── Desktop: JS mouseenter/mouseleave manages .js-open ────────────────────
  items.forEach(function (item) {
    item.addEventListener('mouseenter', function () {
      if (mq.matches) { return; }
      closeAllDesktop();              // mutual exclusion: close all others first
      item.classList.add('js-open');
      setAria(item, true);
    });
    item.addEventListener('mouseleave', function () {
      if (mq.matches) { return; }
      item.classList.remove('js-open');
      setAria(item, false);
    });
  });

  // ── Desktop keyboard: Enter/ArrowDown opens; Tab-out/Escape closes ─────────
  document.querySelectorAll('.has-dropdown > a').forEach(function (trigger) {
    var parent = trigger.parentElement;

    trigger.addEventListener('keydown', function (e) {
      if (mq.matches) { return; }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        closeAllDesktop();
        parent.classList.add('kb-open');
        setAria(parent, true);
        var first = parent.querySelector('.dropdown a');
        if (first) { first.focus(); }
      }
    });

    // Tab-out of the whole .has-dropdown removes .kb-open
    parent.addEventListener('focusout', function () {
      if (!mq.matches) {
        setTimeout(function () {
          if (!parent.contains(document.activeElement)) {
            parent.classList.remove('kb-open');
            setAria(parent, false);
          }
        }, 0);
      }
    });
  });

  // ── Mobile: click trigger to toggle .is-open ──────────────────────────────
  document.querySelectorAll('.has-dropdown > a').forEach(function (trigger) {
    var parent = trigger.parentElement;

    trigger.addEventListener('click', function (e) {
      e.preventDefault();
      if (!mq.matches) { return; }                       // desktop: mouseenter handles it

      var isOpen = parent.classList.toggle('is-open');
      setAria(parent, isOpen);
      items.forEach(function (other) {
        if (other !== parent) {
          other.classList.remove('is-open');
          setAria(other, false);
        }
      });
    });
  });

  // ── Escape: close everything ───────────────────────────────────────────────
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') { return; }
    closeAllDesktop();
    closeAllMobile();
  });

  // ── Mobile: outside click closes ──────────────────────────────────────────
  document.addEventListener('click', function (e) {
    if (mq.matches && !e.target.closest('.has-dropdown')) { closeAllMobile(); }
  });
})();

// Mark active nav link and active parent dropdown
(function () {
  const page = window.location.pathname.split('/').pop() || 'index.html';

  document.querySelectorAll('.main-nav a').forEach(function (link) {
    const href = link.getAttribute('href');
    // Match exact page or page with hash
    if (href === page || href.split('#')[0] === page) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');

      // If inside a dropdown, mark the parent li as active-parent
      const dropdown = link.closest('.dropdown');
      if (dropdown) {
        const parentLi = dropdown.closest('.has-dropdown');
        if (parentLi) parentLi.classList.add('active-parent');
      }
    }
  });
})();

// Newsletter signup (Mailchimp)
// ─────────────────────────────────────────────────────────────────────────────
// Every form with [data-newsletter] posts to the Foundation's Mailchimp list.
// Without JavaScript the form still works: it opens Mailchimp's own page in a
// new tab. With JavaScript we send it in the background (Mailchimp's
// "post-json" endpoint) and show a friendly message right under the form.
//
// The timed pop-up is built here too, so no page needs extra markup.
// To change the list, edit NEWSLETTER_ACTION and the honeypot name below.
// ─────────────────────────────────────────────────────────────────────────────
(function () {
  var NEWSLETTER_ACTION = 'https://nwcamelidfoundation.us9.list-manage.com/subscribe/post?u=179b27fc31a3819797f1047e8&id=fe67c7dded';
  var HONEYPOT_NAME     = 'b_179b27fc31a3819797f1047e8_fe67c7dded';
  var SIGNUP_PAGE       = NEWSLETTER_ACTION.replace('/subscribe/post?', '/subscribe?');

  // Pop-up settings
  var POPUP_DELAY_MS    = 30000;   // show after 30 seconds...
  var POPUP_SCROLL_AT   = 0.5;     // ...or once the visitor scrolls halfway down
  var POPUP_SKIP_PAGES  = ['donate.html'];
  var DAYS_AFTER_CLOSE  = 30;
  var DAYS_AFTER_SIGNUP = 365;
  var STORAGE_KEY       = 'nwcf-newsletter-popup';

  var MESSAGES = {
    confirm: 'Thank you! Please check your email and click the link to confirm your subscription.',
    success: 'Thank you for subscribing!',
    already: 'You’re already on our list. Thank you!',
    error:   'Sorry, that didn’t work. Please check your email address and try again.',
    network: 'Sorry, we couldn’t reach our mailing list just now.'
  };

  // ── Remember whether to show the pop-up (fails quietly if storage is off) ──
  function snoozePopup(days) {
    try {
      localStorage.setItem(STORAGE_KEY, String(Date.now() + days * 86400000));
    } catch (e) { /* storage unavailable */ }
  }
  function popupSnoozed() {
    try {
      return Number(localStorage.getItem(STORAGE_KEY) || 0) > Date.now();
    } catch (e) { return true; }   // can't remember a "no", so don't nag
  }

  function statusFor(form) {
    var next = form.nextElementSibling;
    return next && next.classList.contains('signup-status') ? next : null;
  }

  function showStatus(el, text, isError, withLink) {
    if (!el) { return; }
    el.classList.toggle('is-error', !!isError);
    el.textContent = text;
    if (withLink) {
      el.appendChild(document.createTextNode(' You can also '));
      var a = document.createElement('a');
      a.href = SIGNUP_PAGE;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'sign up on our Mailchimp page';
      el.appendChild(a);
      el.appendChild(document.createTextNode('.'));
    }
  }

  // ── Send one form to Mailchimp with JSONP ──────────────────────────────────
  function sendToMailchimp(form, done) {
    var params = [];
    Array.prototype.forEach.call(form.elements, function (field) {
      if (field.name && field.type !== 'submit') {
        params.push(encodeURIComponent(field.name) + '=' + encodeURIComponent(field.value.trim()));
      }
    });

    var callback = 'nwcfMailchimp' + Date.now() + Math.floor(Math.random() * 1000);
    var script   = document.createElement('script');
    var finished = false;

    function finish(data) {
      if (finished) { return; }
      finished = true;
      clearTimeout(timer);
      delete window[callback];
      script.remove();
      done(data);
    }

    var timer = setTimeout(function () { finish(null); }, 10000);
    window[callback] = finish;
    script.onerror = function () { finish(null); };
    script.src = NEWSLETTER_ACTION.replace('/subscribe/post?', '/subscribe/post-json?') +
                 '&' + params.join('&') + '&c=' + callback;
    document.body.appendChild(script);
  }

  function handleSubmit(e) {
    var form = e.target;
    if (!form.matches || !form.matches('form[data-newsletter]')) { return; }
    e.preventDefault();

    var status = statusFor(form);
    var button = form.querySelector('[type="submit"]');
    var trap   = form.elements[HONEYPOT_NAME];
    if (trap && trap.value) { return; }          // a bot filled the hidden field

    if (button) { button.disabled = true; }
    showStatus(status, 'Sending…', false);

    sendToMailchimp(form, function (data) {
      if (button) { button.disabled = false; }

      if (!data) {
        showStatus(status, MESSAGES.network, true, true);
        return;
      }
      var msg = String(data.msg || '');
      if (data.result === 'success') {
        form.reset();
        showStatus(status, /confirm/i.test(msg) ? MESSAGES.confirm : MESSAGES.success, false);
        snoozePopup(DAYS_AFTER_SIGNUP);
        document.dispatchEvent(new CustomEvent('nwcf:subscribed', { detail: { form: form } }));
      } else if (/already subscribed/i.test(msg)) {
        showStatus(status, MESSAGES.already, false);
        snoozePopup(DAYS_AFTER_SIGNUP);
        document.dispatchEvent(new CustomEvent('nwcf:subscribed', { detail: { form: form } }));
      } else {
        showStatus(status, MESSAGES.error, true, true);
      }
    });
  }

  document.addEventListener('submit', handleSubmit);

  // ── Timed pop-up ───────────────────────────────────────────────────────────
  var page = window.location.pathname.split('/').pop() || 'index.html';
  if (POPUP_SKIP_PAGES.indexOf(page) !== -1 || popupSnoozed()) { return; }

  var popup, timer;

  function buildPopup() {
    var action = NEWSLETTER_ACTION.replace(/&/g, '&amp;');
    var el = document.createElement('aside');
    el.className = 'newsletter-popup';
    el.setAttribute('aria-labelledby', 'newsletter-popup-title');
    el.hidden = true;
    el.innerHTML =
      '<button type="button" class="newsletter-popup__close" aria-label="Close newsletter signup">' +
        '<span aria-hidden="true">&times;</span></button>' +
      '<h2 class="newsletter-popup__title" id="newsletter-popup-title">Stay in the loop</h2>' +
      '<p class="newsletter-popup__text">Get updates on research, events, and scholarship opportunities by email.</p>' +
      '<form class="newsletter-popup__form" action="' + action + '" method="post" target="_blank" data-newsletter>' +
        '<label class="sr-only" for="newsletter-popup-email">Email address</label>' +
        '<input class="newsletter-popup__input" id="newsletter-popup-email" type="email" name="EMAIL" ' +
          'placeholder="Email address" autocomplete="email" required />' +
        '<div class="signup-honeypot" aria-hidden="true"><input type="text" name="' + HONEYPOT_NAME + '" tabindex="-1" value="" autocomplete="off" /></div>' +
        '<button class="btn btn-primary" type="submit">Subscribe</button>' +
      '</form>' +
      '<p class="signup-status" role="status" aria-live="polite"></p>';
    document.body.appendChild(el);
    el.querySelector('.newsletter-popup__close').addEventListener('click', function () { closePopup(); });
    return el;
  }

  function openPopup() {
    clearTimeout(timer);
    window.removeEventListener('scroll', onScroll);
    if (popup || popupSnoozed()) { return; }
    // Don't interrupt someone who is typing in a form or using the phone menu.
    var active = document.activeElement;
    var navOpen = document.querySelector('.main-nav.is-open');
    if (navOpen || (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName))) {
      timer = setTimeout(openPopup, 10000);
      return;
    }
    popup = buildPopup();
    popup.hidden = false;
    requestAnimationFrame(function () { popup.classList.add('is-visible'); });
    document.addEventListener('keydown', onKey);
  }

  function closePopup(afterSignup) {
    if (!popup) { return; }
    var hadFocus = popup.contains(document.activeElement);
    if (afterSignup !== true) { snoozePopup(DAYS_AFTER_CLOSE); }
    popup.remove();
    popup = null;
    document.removeEventListener('keydown', onKey);
    if (hadFocus) {
      var main = document.querySelector('main');
      if (main) {
        main.setAttribute('tabindex', '-1');
        main.focus({ preventScroll: true });
      }
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') { closePopup(); }
  }

  function onScroll() {
    var scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollable > 0 && window.scrollY / scrollable >= POPUP_SCROLL_AT) { openPopup(); }
  }

  // Signed up somewhere else on the page? Tidy the pop-up away.
  // Signed up in the pop-up itself? Leave the thank-you showing for a moment.
  document.addEventListener('nwcf:subscribed', function (e) {
    clearTimeout(timer);
    window.removeEventListener('scroll', onScroll);
    if (!popup) { return; }
    if (popup.contains(e.detail.form)) {
      setTimeout(function () { closePopup(true); }, 6000);
    } else {
      closePopup(true);
    }
  });

  timer = setTimeout(openPopup, POPUP_DELAY_MS);
  window.addEventListener('scroll', onScroll, { passive: true });
})();
