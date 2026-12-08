// Set this to your Formspree endpoint or a backend URL to receive callback requests.
// For Google Sheets, send to a small Apps Script web app that accepts JSON POSTs.
const FORM_ENDPOINT = 'https://example.com/api/callback';

document.addEventListener('DOMContentLoaded', () => {
  const header = document.querySelector('.site-header');
  const menuToggle = document.querySelector('.menu-toggle');
  const navLinks = document.querySelector('.nav-links');
  const modal = document.querySelector('#lead-modal');
  const modalPanel = modal.querySelector('.modal-panel');
  const leadForm = document.querySelector('#lead-form');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastFocused = null;

  // Sticky header and active section link.
  const updateHeader = () => header.classList.toggle('scrolled', window.scrollY > 24);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  const sections = [...document.querySelectorAll('main section[id]')];
  const navAnchors = [...document.querySelectorAll('.nav-links a')];
  if ('IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) navAnchors.forEach(link => link.classList.toggle('active', link.hash === `#${entry.target.id}`));
    }), { rootMargin: '-40% 0px -50% 0px' });
    sections.forEach(section => sectionObserver.observe(section));
  }

  menuToggle.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') !== 'true';
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    navLinks.classList.toggle('open', open);
  });
  navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    navLinks.classList.remove('open'); menuToggle.setAttribute('aria-expanded', 'false'); menuToggle.setAttribute('aria-label', 'Open menu');
  }));

  // Entrance, Ken Burns and scroll reveals. The page remains usable if GSAP is offline.
  if (window.gsap && !reducedMotion) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.from('.nav', { y: -28, opacity: 0, duration: .8, ease: 'power3.out' });
    gsap.from('.hero-eyebrow, .hero h1, .hero-copy, .hero-button', { y: 25, opacity: 0, duration: .8, stagger: .13, delay: .12, ease: 'power3.out' });
    gsap.to('.hero-bg', { scale: 1.12, duration: 18, ease: 'none' });
    gsap.to('.hero-bg', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.utils.toArray('.reveal').forEach(element => gsap.from(element, { y: 28, opacity: 0, scale: .985, duration: .7, ease: 'power2.out', scrollTrigger: { trigger: element, start: 'top 88%', once: true } }));
    gsap.utils.toArray('.places-grid, .cab-grid, .trip-grid').forEach(grid => {
      const cards = grid.querySelectorAll('.place-card, .cab-card, .trip-card');
      gsap.from(cards, { y: 30, opacity: 0, scale: .98, duration: .65, stagger: .1, ease: 'power2.out', scrollTrigger: { trigger: grid, start: 'top 85%', once: true } });
    });
    document.querySelectorAll('[data-count]').forEach(counter => {
      const target = Number(counter.dataset.count);
      gsap.to(counter, { textContent: target, duration: 1.6, snap: { textContent: 1 }, ease: 'power1.out', scrollTrigger: { trigger: counter, start: 'top 90%', once: true } });
    });
  } else {
    document.querySelectorAll('[data-count]').forEach(counter => counter.textContent = counter.dataset.count);
  }

  function openModal() {
    if (sessionStorage.getItem('tourhuts-lead-dismissed')) return;
    lastFocused = document.activeElement;
    modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false'); document.body.classList.add('modal-open');
    if (window.gsap && !reducedMotion) gsap.to(modal, { autoAlpha: 1, duration: .25 }); else modal.style.opacity = '1';
    if (window.gsap && !reducedMotion) gsap.fromTo(modalPanel, { scale: .94, opacity: 0 }, { scale: 1, opacity: 1, duration: .35, ease: 'power2.out' });
    else { modalPanel.style.transform = 'scale(1)'; modalPanel.style.opacity = '1'; }
    window.setTimeout(() => document.querySelector('#lead-name').focus(), 30);
  }
  function closeModal() {
    sessionStorage.setItem('tourhuts-lead-dismissed', 'true');
    const finish = () => { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); document.body.classList.remove('modal-open'); if (lastFocused) lastFocused.focus(); };
    if (window.gsap && !reducedMotion) gsap.to(modalPanel, { scale: .95, opacity: 0, duration: .18, onComplete: finish });
    else finish();
  }
  if (!sessionStorage.getItem('tourhuts-lead-dismissed')) window.setTimeout(openModal, 30000);
  modal.querySelectorAll('[data-close-modal]').forEach(button => button.addEventListener('click', closeModal));
  document.addEventListener('keydown', event => {
    if (!modal.classList.contains('is-open')) return;
    if (event.key === 'Escape') closeModal();
    if (event.key === 'Tab') {
      const focusable = [...modal.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href]')];
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });

  leadForm.addEventListener('submit', async event => {
    event.preventDefault();
    const name = leadForm.elements.name.value.trim();
    const phone = leadForm.elements.phone.value.trim();
    const phoneDigits = phone.replace(/\D/g, '');
    const validPhone = /^(?:\+91[ -]?)?[6-9]\d{9}$/.test(phone) || (phoneDigits.length === 12 && phoneDigits.startsWith('91') && /^[6-9]\d{9}$/.test(phoneDigits.slice(2)));
    const nameError = document.querySelector('#name-error');
    const phoneError = document.querySelector('#phone-error');
    nameError.textContent = name.length >= 2 ? '' : 'Please enter at least 2 characters.';
    phoneError.textContent = validPhone ? '' : 'Enter a valid 10-digit Indian number (optional +91).';
    if (name.length < 2 || !validPhone) return;
    const submit = leadForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      // Replace FORM_ENDPOINT with Formspree, a Google Apps Script URL, or your own JSON API.
      const response = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, phone }) });
      if (!response.ok) throw new Error('Request failed');
      leadForm.querySelector('.modal-success').textContent = "Thank you, we'll call you shortly.";
      sessionStorage.setItem('tourhuts-lead-dismissed', 'true');
      window.setTimeout(() => { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); document.body.classList.remove('modal-open'); }, 2200);
    } catch (error) {
      leadForm.querySelector('.modal-success').textContent = 'Thanks! Please try again or call us directly.';
      submit.disabled = false;
    }
  });

  document.querySelector('#contact-form').addEventListener('submit', event => {
    event.preventDefault();
    document.querySelector('.form-status').textContent = 'Thanks! We’ll be in touch soon.';
    event.currentTarget.reset();
  });
});
