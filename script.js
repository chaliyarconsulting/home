(function(){
  "use strict";

  /* ============================================================
     0. UTILITIES
     ============================================================ */
  function debounce(fn, wait){
    var t; return function(){ clearTimeout(t); var args = arguments; t = setTimeout(function(){ fn.apply(null,args); }, wait); };
  }
  function throttle(fn, wait){
    var last = 0; return function(){ var now = Date.now(); if(now - last >= wait){ last = now; fn.apply(null, arguments); } };
  }

  /* ============================================================
     1. RIVER SCROLL ANIMATION (home page only — guarded)
     ============================================================ */
  var riverFg = document.getElementById('river-path-fg');
  var riverBg = document.getElementById('river-path-bg');
  var riverSvg = document.getElementById('river-svg');

  function buildPath(h){
    var steps = 8, seg = h / steps, d = 'M50,0';
    for(var i=1;i<=steps;i++){
      var y = seg*i;
      var x = (i % 2 === 0) ? 35 : 65;
      d += ' S' + x + ',' + (y - seg/2) + ' 50,' + y;
    }
    return d;
  }
  function sizeRiver(){
    if(!riverSvg || !riverFg || !riverBg) return;
    var h = document.body.scrollHeight;
    riverSvg.setAttribute('viewBox', '0 0 100 ' + h);
    riverFg.setAttribute('d', buildPath(h));
    riverBg.setAttribute('d', buildPath(h));
  }
  function updateRiverScroll(){
    if(!riverFg) return;
    var scrollTop = window.scrollY || document.documentElement.scrollTop;
    var docHeight = document.body.scrollHeight - window.innerHeight;
    var pct = docHeight > 0 ? Math.min(scrollTop / docHeight, 1) : 0;
    riverFg.setAttribute('stroke-dashoffset', 1000 - (pct * 1000));
  }
  if(riverSvg){
    window.addEventListener('resize', debounce(sizeRiver, 200));
    window.addEventListener('scroll', throttle(updateRiverScroll, 16));
    window.addEventListener('load', function(){ sizeRiver(); updateRiverScroll(); });
    sizeRiver();
  }

  /* ============================================================
     2. NAV: mobile menu
     ============================================================ */
  var menuToggle = document.getElementById('menuToggle');
  var navLinks = document.getElementById('navLinks');
  if(menuToggle && navLinks){
    menuToggle.addEventListener('click', function(){
      var isOpen = navLinks.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
    navLinks.querySelectorAll('a').forEach(function(a){
      a.addEventListener('click', function(){
        navLinks.classList.remove('open');
        menuToggle.setAttribute('aria-expanded','false');
      });
    });
  }

  /* ============================================================
     3. SCROLL REVEAL
     ============================================================ */
  var revealEls = document.querySelectorAll('.reveal');
  if(revealEls.length){
    if('IntersectionObserver' in window){
      var io = new IntersectionObserver(function(entries){
        entries.forEach(function(e){
          if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
        });
      }, {threshold:0.12});
      revealEls.forEach(function(el){ io.observe(el); });
    } else {
      revealEls.forEach(function(el){ el.classList.add('in'); });
    }
  }

  /* ============================================================
     4. ANIMATED BAR CHARTS (.chart-card .bar[data-height])
     ============================================================ */
  document.querySelectorAll('.chart-card').forEach(function(card){
    var bars = card.querySelectorAll('.bar');
    if(!bars.length) return;
    var animated = false;
    var obs = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting && !animated){
          animated = true;
          bars.forEach(function(b){
            var h = b.getAttribute('data-height') || 40;
            requestAnimationFrame(function(){ b.style.height = h + '%'; });
          });
          obs.disconnect();
        }
      });
    }, {threshold:0.3});
    obs.observe(card);
  });

  /* Dashboard mock mini-bars (.dash-bars i[data-height]) */
  document.querySelectorAll('.dash-bars').forEach(function(row){
    var bars = row.querySelectorAll('i');
    var animated = false;
    var obs = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting && !animated){
          animated = true;
          bars.forEach(function(b){
            var h = b.getAttribute('data-height') || 30;
            requestAnimationFrame(function(){ b.style.height = h + '%'; });
          });
          obs.disconnect();
        }
      });
    }, {threshold:0.3});
    obs.observe(row);
  });

  /* ============================================================
     5. TABS (Services page capability explorer)
     ============================================================ */
  document.querySelectorAll('.tab-nav').forEach(function(nav){
    var group = nav.getAttribute('data-tab-group');
    var buttons = nav.querySelectorAll('.tab-btn');
    var panels = document.querySelectorAll('.tab-panel[data-tab-group="' + group + '"]');
    buttons.forEach(function(btn){
      btn.addEventListener('click', function(){
        var target = btn.getAttribute('data-tab-target');
        buttons.forEach(function(b){ b.classList.remove('active'); });
        panels.forEach(function(p){ p.classList.remove('active'); });
        btn.classList.add('active');
        var panel = document.querySelector('.tab-panel[data-tab-group="' + group + '"][data-tab-id="' + target + '"]');
        if(panel) panel.classList.add('active');
      });
    });
  });

  /* ============================================================
     6. FAQ ACCORDION
     ============================================================ */
  document.querySelectorAll('.faq-item').forEach(function(item){
    var q = item.querySelector('.faq-q');
    if(!q) return;
    q.addEventListener('click', function(){
      var wasOpen = item.classList.contains('open');
      item.parentElement.querySelectorAll('.faq-item').forEach(function(i){ i.classList.remove('open'); });
      if(!wasOpen) item.classList.add('open');
    });
  });

  /* ============================================================
     7. EDITABLE CONTENT ENGINE
     Storage key is per-page: "chaliyar_data_<page>" so edits on
     one page never bleed into another page's content.
     Schema: { text: { "<edit-id>": "innerHTML" }, images: { "<imgId>": "dataURL" } }
     ============================================================ */
  var pageSlug = document.body.getAttribute('data-page') || 'page';
  var STORAGE_KEY = 'chaliyar_data_' + pageSlug;
  var body = document.body;
  var editToggle = document.getElementById('edit-toggle');
  var editDock = document.getElementById('edit-dock');
  var toast = document.getElementById('toast');
  var imgFileInput = document.getElementById('imgFileInput');
  var activeImgWrap = null;

  var editableEls = Array.prototype.slice.call(document.querySelectorAll('[data-editable="true"]'));
  editableEls.forEach(function(el, i){ el.setAttribute('data-edit-id', 'e' + i); });
  var imgWraps = Array.prototype.slice.call(document.querySelectorAll('.img-edit-wrap'));

  function loadData(){
    try{
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : { text:{}, images:{} };
    }catch(err){
      console.warn('Chaliyar site: could not read saved edits', err);
      return { text:{}, images:{} };
    }
  }
  function saveData(data){
    try{
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    }catch(err){
      console.warn('Chaliyar site: could not save edits (storage may be full or unavailable)', err);
      return false;
    }
  }
  function applySavedData(){
    var data = loadData();
    editableEls.forEach(function(el){
      var id = el.getAttribute('data-edit-id');
      if(data.text && Object.prototype.hasOwnProperty.call(data.text, id)){
        el.innerHTML = data.text[id];
      }
    });
    imgWraps.forEach(function(wrap){
      var id = wrap.getAttribute('data-img-id');
      if(data.images && data.images[id]){
        wrap.style.backgroundImage = 'url(' + data.images[id] + ')';
        wrap.style.backgroundSize = 'cover';
        wrap.style.backgroundPosition = 'center';
      }
    });
  }
  applySavedData();

  function showToast(msg){
    if(!toast) return;
    toast.textContent = msg || 'Changes saved';
    toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function(){ toast.classList.remove('show'); }, 1800);
  }

  function persistTextEdit(el){
    var data = loadData();
    if(!data.text) data.text = {};
    data.text[el.getAttribute('data-edit-id')] = el.innerHTML;
    if(saveData(data)) showToast('Changes saved');
  }

  var editModeOn = false;
  function setEditMode(on){
    editModeOn = on;
    body.classList.toggle('edit-mode', on);
    if(editDock) editDock.classList.toggle('active', on);
    if(editToggle){
      editToggle.innerHTML = on
        ? '<span class="dot"></span> Editing — click to stop'
        : '<span class="dot"></span> Edit this page';
    }
    editableEls.forEach(function(el){ el.setAttribute('contenteditable', on ? 'true' : 'false'); });
  }
  setEditMode(false);

  if(editToggle){
    editToggle.addEventListener('click', function(){ setEditMode(!editModeOn); });
  }

  editableEls.forEach(function(el){
    el.addEventListener('blur', function(){ if(editModeOn) persistTextEdit(el); });
    el.addEventListener('keydown', function(ev){
      if(ev.key === 'Enter' && el.tagName !== 'DIV' && el.tagName !== 'P' && el.tagName !== 'LI'){
        ev.preventDefault(); el.blur();
      }
    });
  });

  imgWraps.forEach(function(wrap){
    wrap.addEventListener('click', function(){
      if(!editModeOn || !imgFileInput) return;
      activeImgWrap = wrap;
      imgFileInput.value = '';
      imgFileInput.click();
    });
  });
  if(imgFileInput){
    imgFileInput.addEventListener('change', function(){
      var file = imgFileInput.files && imgFileInput.files[0];
      if(!file || !activeImgWrap) return;
      if(file.size > 4.5 * 1024 * 1024){
        showToast('Image too large — please use one under ~4MB');
        return;
      }
      var reader = new FileReader();
      reader.onload = function(e){
        var url = e.target.result;
        activeImgWrap.style.backgroundImage = 'url(' + url + ')';
        activeImgWrap.style.backgroundSize = 'cover';
        activeImgWrap.style.backgroundPosition = 'center';
        var data = loadData();
        if(!data.images) data.images = {};
        data.images[activeImgWrap.getAttribute('data-img-id')] = url;
        if(saveData(data)) showToast('Image updated');
      };
      reader.onerror = function(){ showToast('Could not read that image file'); };
      reader.readAsDataURL(file);
    });
  }

  var resetBtn = document.getElementById('resetBtn');
  if(resetBtn){
    resetBtn.addEventListener('click', function(){
      if(confirm('Reset this page\'s edits back to the original content? This cannot be undone.')){
        try{ localStorage.removeItem(STORAGE_KEY); }catch(err){}
        location.reload();
      }
    });
  }

  var downloadBtn = document.getElementById('downloadBtn');
  if(downloadBtn){
    downloadBtn.addEventListener('click', function(){
      var htmlContent = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
      var blob = new Blob([htmlContent], {type:'text/html'});
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = pageSlug + '.html';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
      showToast('Page downloaded');
    });
  }

  var sendEnquiry = document.getElementById('sendEnquiry');
  if(sendEnquiry){
    sendEnquiry.addEventListener('click', function(){
      var nameEl = document.getElementById('fname');
      var msgEl = document.getElementById('fmsg');
      var name = nameEl ? nameEl.value.trim() : '';
      var msg = msgEl ? msgEl.value.trim() : '';
      if(!name || !msg){
        showToast('Please add your name and a short message');
        return;
      }
      showToast('Thanks — connect a form service to receive this (see notes)');
    });
  }

})();
