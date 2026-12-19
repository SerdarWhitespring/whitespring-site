/* Whitespring Development site.
   All words and pictures live in the files under /content, which the admin
   panel (/admin) edits. This script only places that content on the page. */
(function () {
  var root = document.documentElement;
  var motion = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (motion) root.className += ' js';

  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function img(src, alt, cls, sizes) {
    var i = el('img', cls);
    i.loading = 'lazy'; i.decoding = 'async'; i.alt = alt || '';
    responsive(i, src, sizes);
    i.src = src;
    return i;
  }
  /* photos under images/photos/ come in several widths (images/photos/sizes.json);
     the browser picks the smallest one that is sharp on the visitor's screen */
  var photoSizes = {};
  function responsive(n, src, sizes) {
    var m = /^(images\/photos\/[a-z0-9-]+?)-(\d+)\.jpg$/.exec(src || '');
    var key = m && m[1].split('/').pop();
    var info = key && photoSizes[key];
    if (!info) return;
    n.setAttribute('srcset', info.widths.map(function (w) { return m[1] + '-' + w + '.jpg ' + w + 'w'; }).join(', '));
    n.setAttribute('sizes', sizes || n.getAttribute('data-sizes') || '100vw');
  }
  function load(name) {
    return fetch('content/' + name + '.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; });
  }

  var sizesFile = fetch('images/photos/sizes.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
  Promise.all([load('site'), load('projects'), load('team'), load('certifications'), sizesFile]).then(function (res) {
    var data = res[0];
    photoSizes = res[4] || {};
    data.projects = res[1]; data.team = res[2]; data.certifications = res[3];

    if (data.seo) {
      if (data.seo.title) document.title = data.seo.title;
      var md = document.querySelector('meta[name="description"]');
      if (md && data.seo.description) md.setAttribute('content', data.seo.description);
    }

    /* simple text and image bindings */
    document.querySelectorAll('[data-bind]').forEach(function (n) {
      var v = get(data, n.getAttribute('data-bind'));
      if (v) n.textContent = v; else n.hidden = true;
    });
    document.querySelectorAll('[data-bind-src]').forEach(function (n) {
      var v = get(data, n.getAttribute('data-bind-src')); if (v) { responsive(n, v); n.src = v; }
    });
    document.querySelectorAll('[data-bind-srcset]').forEach(function (n) {
      var v = get(data, n.getAttribute('data-bind-srcset'));
      if (v) { n.srcset = v; responsive(n, v); } else n.remove();
    });
    document.querySelectorAll('[data-bind-alt]').forEach(function (n) {
      n.alt = get(data, n.getAttribute('data-bind-alt')) || '';
    });

    /* logos: the header and footer show the light version on the navy ground */
    if (data.logoOnDark) {
      document.getElementById('logoFull').src = data.logoOnDark;
      document.getElementById('footLogo').src = data.logoOnDark;
    }
    if (data.logoHorizontal) document.getElementById('logoHoriz').src = data.logoHorizontal;
    if (data.mark) document.getElementById('logoMark').src = data.mark;

    /* principles */
    var pillars = document.getElementById('pillars');
    ((data.principles || {}).items || []).forEach(function (p, i) {
      var d = el('div', 'pillar rise');
      d.appendChild(el('span', 'num', ['i', 'ii', 'iii', 'iv', 'v', 'vi'][i] || ''));
      d.appendChild(el('h3', null, p.title));
      d.appendChild(el('p', null, p.text));
      pillars.appendChild(d);
    });

    /* approach */
    var stages = document.getElementById('stages');
    ((data.approach || {}).stages || []).forEach(function (s) {
      var li = el('li', 'rise');
      li.appendChild(el('h3', null, s.title));
      li.appendChild(el('p', null, s.text));
      stages.appendChild(li);
    });

    /* character images */
    var trio = document.getElementById('trio');
    var charImgs = (data.character || {}).images || [];
    charImgs.forEach(function (p) {
      var f = el('figure');
      f.appendChild(img(p.image, p.alt, 'wipe', '(max-width:700px) 100vw, ' + Math.round(100 / Math.max(1, charImgs.length)) + 'vw'));
      trio.appendChild(f);
    });

    /* interiors */
    var duo = document.getElementById('interiorImgs');
    var inImgs = (data.interiors || {}).images || [];
    inImgs.forEach(function (p) {
      var f = el('figure');
      f.appendChild(img(p.image, p.alt, 'wipe', '(max-width:700px) 100vw, 50vw'));
      duo.appendChild(f);
    });
    if (!inImgs.length) document.getElementById('interiors').hidden = true;

    /* about paragraphs */
    var about = document.getElementById('aboutText');
    ((data.about || {}).paragraphs || []).forEach(function (p) {
      about.appendChild(el('p', 'rise', p.text));
    });

    /* developments: the section stays hidden until at least one is added */
    var projects = (data.projects.items || []).filter(function (p) { return p && p.name && p.published !== false; });
    if (projects.length) {
      var list = document.getElementById('projectList');
      projects.forEach(function (p) {
        var a = el('article', 'pj');
        if (p.image) { var f = el('figure'); f.appendChild(img(p.image, p.name, 'wipe', '100vw')); a.appendChild(f); }
        var m = el('div', 'pj-meta');
        var t = el('div');
        t.appendChild(el('h3', 'rise', p.name));
        if (p.location) t.appendChild(el('div', 'where', p.location + (p.year ? ' \u00b7 ' + p.year : '')));
        m.appendChild(t);
        m.appendChild(el('p', null, p.summary || ''));
        if (p.status) m.appendChild(el('span', 'state', p.status));
        a.appendChild(m);
        list.appendChild(a);
      });
      document.getElementById('projects').hidden = false;
    }

    /* people */
    var team = (data.team.items || []).filter(function (p) { return p && p.name; });
    if (team.length) {
      var people = document.getElementById('people');
      team.forEach(function (p) {
        var d = el('div', 'person rise');
        if (p.photo) d.appendChild(img(p.photo, p.name));
        d.appendChild(el('h3', null, p.name));
        if (p.title) d.appendChild(el('div', 'role', p.title));
        if (p.bio) d.appendChild(el('p', null, p.bio));
        if (p.email) { var a = el('a', null, p.email); a.href = 'mailto:' + p.email; d.appendChild(a); }
        people.appendChild(d);
      });
      document.getElementById('team').hidden = false;
    }

    /* licenses and certifications */
    var certs = (data.certifications.items || []).filter(function (c) { return c && c.name; });
    if (certs.length) {
      var cl = document.getElementById('certList');
      certs.forEach(function (c) {
        var li = el('li', 'rise');
        li.appendChild(el('strong', null, c.name));
        var bits = [c.issuer, c.number ? 'No. ' + c.number : '', c.year].filter(Boolean).join(' \u00b7 ');
        if (bits) li.appendChild(el('span', null, bits));
        cl.appendChild(li);
      });
      document.getElementById('certifications').hidden = false;
    }

    /* contact */
    var c = data.contact || {};
    var mail = document.getElementById('mail');
    if (c.email) { mail.textContent = c.email; mail.href = 'mailto:' + c.email; }
    document.getElementById('copy').textContent = '\u00a9 ' + new Date().getFullYear() + ' Whitespring Development LLC';

    /* menu built from the sections that are showing */
    var menu = document.getElementById('menu');
    document.querySelectorAll('section[data-nav]').forEach(function (s) {
      if (s.hidden) return;
      var a = el('a', null, s.getAttribute('data-nav'));
      a.href = '#' + s.id;
      menu.appendChild(a);
    });

    startMotion();
  });

  /* mobile menu */
  var toggle = document.getElementById('menuToggle');
  var menuEl = document.getElementById('menu');
  toggle.addEventListener('click', function () {
    var open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', open);
    menuEl.classList.toggle('open', open);
  });
  menuEl.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') { toggle.setAttribute('aria-expanded', 'false'); menuEl.classList.remove('open'); }
  });

  function startMotion() {
    var bar = document.getElementById('bar');
    var waiting = [].slice.call(document.querySelectorAll('.wipe,.rise'));
    var queued = false;
    requestAnimationFrame(function () { document.body.classList.add('ready'); });

    function pass() {
      queued = false;
      var vh = window.innerHeight, y = window.scrollY;
      bar.classList.toggle('solid', y > vh * 0.6);
      if (!motion) return;
      for (var i = waiting.length - 1; i >= 0; i--) {
        if (waiting[i].getBoundingClientRect().top < vh * 0.92) { waiting[i].classList.add('shown'); waiting.splice(i, 1); }
      }
    }
    function ask() { if (!queued) { queued = true; requestAnimationFrame(pass); } }
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask, { passive: true });
    window.addEventListener('load', ask);
    ask();
    /* nothing may stay hidden, whatever happens to scroll events */
    setTimeout(function () { waiting.forEach(function (n) { n.classList.add('shown'); }); waiting.length = 0; }, 6000);
  }
})();
