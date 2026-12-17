/**
 * Omega Tech English Lab — Free Phonics & Vocal Studio (Common for ALL)
 * Features Ms. Aria (3D Teacher Avatar) teaching:
 * 1. A–Z Alphabet Phonics (all 26 letters with phonetic sound, mouth/tongue tip, 3 words, TTS + Mic scoring)
 * 2. Vowel & Clarity Pairs (Short vs Long Vowels + V/W, S/SH, TH, P/F)
 * 3. Vocal Warm-Up & Articulation Exercises (guided vocal drills + tongue twisters)
 */
(function (global) {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ALPHABET = [
    ['A', '/æ/', 'Apple',    ['Apple', 'Ant', 'Arrow'],          'Open your mouth wide, keep your tongue low and flat: "aaah — Apple".'],
    ['B', '/b/', 'Ball',     ['Ball', 'Book', 'Bird'],           'Press both lips gently together, then pop them open with voice: "buh".'],
    ['C', '/k/', 'Cat',      ['Cat', 'Cup', 'Cloud'],            'Lift the back of your tongue to the soft roof of your mouth and release a crisp puff: "kuh".'],
    ['D', '/d/', 'Dog',      ['Dog', 'Desk', 'Drum'],            'Tap the tip of your tongue lightly behind your upper front teeth with voice: "duh".'],
    ['E', '/e/', 'Elephant', ['Elephant', 'Egg', 'Engine'],      'Relax your jaw halfway and smile slightly: "eh — Egg".'],
    ['F', '/f/', 'Fish',     ['Fish', 'Flower', 'Friend'],       'Touch your top front teeth softly to your bottom lip and blow air gently: "fff".'],
    ['G', '/g/', 'Goat',     ['Goat', 'Garden', 'Gold'],         'Lift the back of your tongue like /k/, but turn your voice on in your throat: "guh".'],
    ['H', '/h/', 'Hat',      ['Hat', 'House', 'Happy'],          'Open your mouth and breathe out a soft warm sigh from your throat: "hhh".'],
    ['I', '/ɪ/', 'Igloo',    ['Igloo', 'Ink', 'India'],          'Keep it short and crisp with relaxed lips: "ih — Ink" (shorter than "ee").'],
    ['J', '/dʒ/','Jam',      ['Jam', 'Jump', 'Journey'],         'Round your lips slightly, touch the roof behind your teeth, and release with voice: "juh".'],
    ['K', '/k/', 'Kite',     ['Kite', 'King', 'Kitchen'],        'Release a crisp, unvoiced burst of air from the back of your tongue: "kuh".'],
    ['L', '/l/', 'Lion',     ['Lion', 'Lamp', 'Language'],       'Press the tip of your tongue firmly behind your top teeth and let voice flow around the sides: "lll".'],
    ['M', '/m/', 'Mango',    ['Mango', 'Moon', 'Music'],         'Close both lips gently and hum smoothly through your nose: "mmm".'],
    ['N', '/n/', 'Nest',     ['Nest', 'Night', 'Nature'],        'Place your tongue tip behind your top teeth and hum through your nose: "nnn".'],
    ['O', '/ɒ/', 'Orange',   ['Orange', 'Owl', 'Octopus'],       'Shape your lips into a clean round circle: "oh — Orange".'],
    ['P', '/p/', 'Pen',      ['Pen', 'Paper', 'Planet'],         'Press both lips tightly and release a crisp puff of air (feel it on your palm!): "puh".'],
    ['Q', '/kw/','Queen',    ['Queen', 'Quick', 'Question'],     'Combine a crisp /k/ with rounded lips for /w/: "kwuh — Queen".'],
    ['R', '/r/', 'Rabbit',   ['Rabbit', 'River', 'Rainbow'],     'Curl the tip of your tongue slightly back without touching the roof of your mouth: "rrr".'],
    ['S', '/s/', 'Sun',      ['Sun', 'Star', 'Smile'],           'Bring your teeth close, smile slightly, and hiss smoothly: "sss" (not "shh").'],
    ['T', '/t/', 'Tiger',    ['Tiger', 'Table', 'Time'],         'Tap the tip of your tongue right behind your upper teeth with a light puff of air: "tuh".'],
    ['U', '/ʌ/', 'Umbrella', ['Umbrella', 'Up', 'Uncle'],        'Relax your tongue in the center of your mouth for a short, clear "uh — Umbrella".'],
    ['V', '/v/', 'Van',      ['Van', 'Voice', 'Victory'],        'Touch top teeth to bottom lip and vibrate your voice: "vvv" (different from W!).'],
    ['W', '/w/', 'Water',    ['Water', 'Window', 'World'],       'Round your lips tightly into a small O (teeth do NOT touch lip!): "wuh — Water".'],
    ['X', '/ks/','Box',      ['Box', 'Fox', 'Six'],              'Blend a crisp /k/ and /s/ smoothly together: "ks — Box".'],
    ['Y', '/j/', 'Yellow',   ['Yellow', 'Yes', 'Young'],         'Lift the middle of your tongue close to the roof and glide smoothly: "yuh — Yes".'],
    ['Z', '/z/', 'Zebra',    ['Zebra', 'Zero', 'Zoom'],          'Same tongue position as /s/, but turn on a buzzing bee voice: "zzz — Zebra".']
  ];

  const CLARITY_PAIRS = [
    { title: 'V vs W (Teeth-Lip vs Round Lips)', tip: 'For V, top teeth touch bottom lip (Van). For W, round both lips like whistling (Water).', pairs: [['Vine', 'Wine'], ['Vest', 'West'], ['Very', 'Worry']] },
    { title: 'S vs SH (Smile Hiss vs Rounded Shh)', tip: 'For S, smile wide (Sip). For SH, push lips slightly forward (Ship).', pairs: [['Sip', 'Ship'], ['Sea', 'She'], ['Same', 'Shame']] },
    { title: 'Short I vs Long EE', tip: 'Keep short /ɪ/ quick (Sit). Stretch /iː/ clearly (Seat).', pairs: [['Sit', 'Seat'], ['Ship', 'Sheep'], ['Live', 'Leave']] },
    { title: 'Soft TH vs T/D', tip: 'Place the very tip of your tongue gently between your front teeth and blow air softly.', pairs: [['Think', 'Tink'], ['Three', 'Tree'], ['Thank', 'Tank']] }
  ];

  const VOCAL_WARMUPS = [
    { icon: '🌬️', title: '1. Breath & Humming Resonance', desc: 'Inhale slowly for 4 seconds, then hum "Mmmmm…" steadily for 6 seconds to warm up your vocal cords.', phrase: 'Mmmmm — my voice is clear, calm, and confident.' },
    { icon: '👄', title: '2. Five-Vowel Articulation Stretch', desc: 'Open your jaw and exaggerate all 5 pure vowel shapes smoothly without rushing.', phrase: 'Aaa — Eee — Iii — Ooo — Uuu. Every vowel sounds crisp and clear.' },
    { icon: '⚡', title: '3. Consonant Clarity Drill (P-T-K / B-D-G)', desc: 'Activate lips and tongue tip with sharp, clean bursts of air.', phrase: 'Puh tuh kuh, buh duh guh — Peter Piper picked a peck of pickled peppers.' },
    { icon: '🌊', title: '4. Smooth V & W Flow', desc: 'Master the difference between upper-teeth-on-lip V and rounded-lips W.', phrase: 'Very warm winds blow swiftly over the vivid valley.' },
    { icon: '🐚', title: '5. S & SH Precision Twister', desc: 'Keep your tongue agile switching cleanly between S and SH.', phrase: 'She sells seashells by the seashore on sunny Saturdays.' }
  ];

  /* ---------- Animated, Lip-Syncing 3D-Styled Teacher Avatar SVG ("Ms. Aria") ---------- */
  const MOUTH_SHAPES = {
    rest:  '<path d="M87 109 Q100 116 113 109" fill="none" stroke="#8a3342" stroke-width="3.2" stroke-linecap="round"/>',
    smile: '<path d="M84 107 Q100 120 116 107" fill="#fff" stroke="#8a3342" stroke-width="2.6" stroke-linecap="round"/>',
    openA: '<ellipse cx="100" cy="112" rx="11" ry="9" fill="#5c1624" stroke="#8a3342" stroke-width="2.4"/><path d="M91 107 Q100 109 109 107" stroke="#fff" stroke-width="3" stroke-linecap="round"/><ellipse cx="100" cy="117" rx="6" ry="3.2" fill="#e86f82"/>',
    openE: '<path d="M85 110 Q100 119 115 110 Q100 105 85 110 Z" fill="#5c1624" stroke="#8a3342" stroke-width="2.2"/><path d="M88 109 Q100 111 112 109" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>',
    roundO:'<ellipse cx="100" cy="112" rx="7.5" ry="9" fill="#5c1624" stroke="#8a3342" stroke-width="2.5"/>',
    biteFV:'<path d="M87 110 Q100 113 113 110" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M88 113 Q100 116 112 113" fill="none" stroke="#8a3342" stroke-width="2.6" stroke-linecap="round"/>',
    closed:'<path d="M88 111 Q100 112 112 111" fill="none" stroke="#8a3342" stroke-width="3.4" stroke-linecap="round"/>'
  };

  function visemeForChar(ch) {
    const c = String(ch || '').toLowerCase();
    if ('a'.includes(c)) return 'openA';
    if ('ei'.includes(c)) return 'openE';
    if ('ouwq'.includes(c)) return 'roundO';
    if ('fv'.includes(c)) return 'biteFV';
    if ('mbp'.includes(c)) return 'closed';
    if ('tdnlrszckghjxy'.includes(c)) return 'openE';
    return 'rest';
  }

  function ariaAvatarSvg() {
    return `
      <div class="phx-aria-stage">
        <svg class="phx-aria-svg" viewBox="0 0 200 200" aria-label="Ms. Aria Animated Phonics Teacher">
          <defs>
            <linearGradient id="ariaBlazer" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#7c3aed"/>
              <stop offset="100%" stop-color="#4c1d95"/>
            </linearGradient>
            <linearGradient id="ariaSkin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f2b88c"/>
              <stop offset="100%" stop-color="#dfa074"/>
            </linearGradient>
            <linearGradient id="ariaHair" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#23192d"/>
              <stop offset="100%" stop-color="#110b18"/>
            </linearGradient>
          </defs>
          <!-- Subtle studio halo -->
          <circle cx="100" cy="95" r="74" fill="rgba(196,181,253,0.12)"/>
          <circle cx="100" cy="95" r="58" fill="rgba(255,255,255,0.08)"/>

          <g class="aria-body">
            <!-- Back hair -->
            <ellipse cx="100" cy="94" rx="50" ry="56" fill="url(#ariaHair)"/>
            <!-- Shoulders & Royal Purple Blazer with Metallic Silver Collar -->
            <path d="M36 196 C40 152 68 140 100 140 C132 140 160 152 164 196 Z" fill="url(#ariaBlazer)"/>
            <path d="M84 140 L100 168 L116 140 Z" fill="#f8fafc"/>
            <path d="M74 142 L94 176 L82 144 Z" fill="#cbd5e1" opacity="0.85"/>
            <path d="M126 142 L106 176 L118 144 Z" fill="#cbd5e1" opacity="0.85"/>
            <!-- Neck -->
            <rect x="89" y="122" width="22" height="24" rx="10" fill="url(#ariaSkin)"/>

            <!-- Expressive Head -->
            <g class="aria-head">
              <!-- Ears -->
              <circle cx="60" cy="90" r="8" fill="url(#ariaSkin)"/>
              <circle cx="140" cy="90" r="8" fill="url(#ariaSkin)"/>
              <circle cx="60" cy="96" r="2.8" fill="#fbbf24"/>
              <circle cx="140" cy="96" r="2.8" fill="#fbbf24"/>
              <!-- Face -->
              <rect x="62" y="46" width="76" height="86" rx="36" fill="url(#ariaSkin)"/>
              <!-- Soft cheeks -->
              <ellipse cx="75" cy="99" rx="7" ry="4" fill="#f472b6" opacity="0.28"/>
              <ellipse cx="125" cy="99" rx="7" ry="4" fill="#f472b6" opacity="0.28"/>
              <!-- Hair bangs -->
              <path d="M58 84 C58 44 82 32 104 34 C132 36 144 54 143 84 C134 62 122 54 104 54 C84 54 70 62 58 84 Z" fill="url(#ariaHair)"/>
              <!-- Small bindi -->
              <circle cx="100" cy="72" r="2.1" fill="#7c3aed"/>
              <!-- Eyebrows -->
              <path d="M74 74 Q84 70 92 74" fill="none" stroke="#1f152b" stroke-width="2.8" stroke-linecap="round"/>
              <path d="M108 74 Q116 70 126 74" fill="none" stroke="#1f152b" stroke-width="2.8" stroke-linecap="round"/>
              <!-- Blinking Eyes -->
              <g class="aria-eyes">
                <ellipse cx="83" cy="84" rx="5.5" ry="6" fill="#1e1535"/>
                <circle cx="85" cy="82" r="2" fill="#fff"/>
                <ellipse cx="117" cy="84" rx="5.5" ry="6" fill="#1e1535"/>
                <circle cx="119" cy="82" r="2" fill="#fff"/>
              </g>
              <!-- Nose -->
              <path d="M100 86 Q103 95 98 97" fill="none" stroke="#c07b53" stroke-width="2" stroke-linecap="round"/>
              <!-- Dynamic Lip-Sync Mouth -->
              <g id="ariaMouth">${MOUTH_SHAPES.rest}</g>
              <!-- Wireless Studio Headset Mic -->
              <path d="M58 86 C56 46 144 46 142 86" fill="none" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/>
              <rect x="52" y="80" width="9" height="18" rx="4" fill="#4c1d95" stroke="#e2e8f0" stroke-width="1.5"/>
              <path d="M57 96 Q68 113 84 114" fill="none" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>
              <circle cx="85" cy="114" r="3.4" fill="#fbbf24"/>
            </g>

            <!-- Expressive Teaching Hand -->
            <g class="aria-hand">
              <circle cx="156" cy="154" r="11" fill="url(#ariaSkin)"/>
              <path d="M150 148 L153 136 M156 146 L159 134 M162 148 L166 138" stroke="url(#ariaSkin)" stroke-width="4.2" stroke-linecap="round"/>
            </g>
          </g>
        </svg>
        <div class="phx-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
    `;
  }

  let lipTimer = null;
  function stopLipSync(container) {
    if (lipTimer) { clearInterval(lipTimer); lipTimer = null; }
    const m = container && container.querySelector('#ariaMouth');
    if (m) m.innerHTML = MOUTH_SHAPES.rest;
  }

  function startLipSync(container, text, rate) {
    stopLipSync(container);
    const chars = String(text || '').replace(/[^a-zA-Z ]/g, '').split('');
    if (!chars.length) return;
    let idx = 0;
    const stepMs = Math.max(70, Math.round(105 / (rate || 1)));
    lipTimer = setInterval(() => {
      const m = container && container.querySelector('#ariaMouth');
      if (!m) { stopLipSync(container); return; }
      const ch = chars[idx % chars.length];
      m.innerHTML = MOUTH_SHAPES[visemeForChar(ch)] || MOUTH_SHAPES.rest;
      idx++;
    }, stepMs);
  }

  function speakText(text, rate = 0.95, onStart, onEnd, container = null) {
    const S = window.speechSynthesis;
    if (!S || !window.SpeechSynthesisUtterance) {
      if (onEnd) onEnd();
      return;
    }
    S.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    const voices = (S.getVoices() || []).filter(v => /^en/i.test(v.lang));
    const pick = voices.find(v => /en-IN/i.test(v.lang)) || voices.find(v => /female|samantha|zira|google/i.test(v.name)) || voices[0];
    if (pick) u.voice = pick;
    u.lang = pick ? pick.lang : 'en-IN';
    u.rate = rate;
    u.pitch = 1.06;
    u.onstart = () => {
      if (container) startLipSync(container, text, rate);
      if (onStart) onStart();
    };
    u.onboundary = ev => {
      if (!container || ev.charIndex == null) return;
      const m = container.querySelector('#ariaMouth');
      if (m) m.innerHTML = MOUTH_SHAPES[visemeForChar(text[ev.charIndex])] || MOUTH_SHAPES.openE;
    };
    u.onend = u.onerror = () => {
      if (container) stopLipSync(container);
      if (onEnd) onEnd();
    };
    S.speak(u);
  }

  function listenOnce(onResult, onLive) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return false;
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    let finalTxt = '';
    rec.onresult = e => {
      let it = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalTxt += e.results[i][0].transcript;
        else it += e.results[i][0].transcript;
      }
      if (onLive) onLive((finalTxt + ' ' + it).trim());
    };
    rec.onend = () => onResult(finalTxt.trim());
    rec.onerror = () => onResult(finalTxt.trim());
    try { rec.start(); return true; } catch (e) { return false; }
  }

  function renderPhonicsContent(container, opts = {}) {
    let tab = 'az'; // 'az' | 'pairs' | 'vocal'
    let selIdx = 0;
    const mastered = new Set();
    let ariaLine = 'Hi! I am Ms. Aria, your Omega Phonics Coach. Tap any letter A–Z or vocal drill to practice with me!';
    let ariaTip = ALPHABET[0][4];
    let ariaState = 'idle'; // 'idle' | 'speaking' | 'listening' | 'happy'
    let feedbackHtml = '';

    const setAriaState = st => {
      ariaState = st;
      const av = container.querySelector('#ariaRing');
      if (!av) return;
      av.classList.remove('speaking', 'listening', 'happy');
      if (st !== 'idle') av.classList.add(st);
      const m = container.querySelector('#ariaMouth');
      if (m && st === 'happy') m.innerHTML = MOUTH_SHAPES.smile;
      else if (m && st === 'idle') m.innerHTML = MOUTH_SHAPES.rest;
    };
    const setSpeaking = on => setAriaState(on ? 'speaking' : 'idle');

    const paint = () => {
      const cur = ALPHABET[selIdx];
      const hasMic = !!(window.SpeechRecognition || window.webkitSpeechRecognition);

      container.innerHTML = `
        <section class="phx-wrap">
          <div class="phx-hero-3d">
            <div class="phx-aria-col">
              <div id="ariaRing" class="phx-aria-ring ${ariaState !== 'idle' ? ariaState : ''}">
                ${ariaAvatarSvg()}
              </div>
              <span class="phx-aria-badge">👩‍🏫 Ms. Aria · Live Animated Coach</span>
            </div>
            <div class="phx-speech-col">
              <div class="phx-free-pill">✨ FREE FOR ALL LEVELS · ALPHABET PHONICS &amp; VOCAL STUDIO</div>
              <h2>Master Clear Pronunciation with Ms. Aria</h2>
              <div class="phx-bubble">
                <p id="ariaSay">${esc(ariaLine)}</p>
                <div class="phx-tip"><b>💡 Mouth &amp; Tongue Tip:</b> <span id="ariaTip">${esc(ariaTip)}</span></div>
              </div>
              <div class="phx-tabs">
                <button type="button" class="phx-tab ${tab === 'az' ? 'on' : ''}" data-ptab="az">🔤 A–Z Phonics (${mastered.size}/26)</button>
                <button type="button" class="phx-tab ${tab === 'pairs' ? 'on' : ''}" data-ptab="pairs">👂 Clarity Pairs</button>
                <button type="button" class="phx-tab ${tab === 'vocal' ? 'on' : ''}" data-ptab="vocal">🎵 Vocal Warm-Ups</button>
              </div>
            </div>
          </div>

          ${tab === 'az' ? `
            <div class="phx-stage-grid">
              <div class="phx-card-3d">
                <h3 style="margin:0 0 12px">Tap Any Letter (A – Z)</h3>
                <div class="phx-az-grid">
                  ${ALPHABET.map((item, i) => `
                    <button type="button" class="phx-key-3d ${i === selIdx ? 'active' : ''} ${mastered.has(item[0]) ? 'done' : ''}" data-idx="${i}">
                      <b>${item[0]}</b>
                      <span>${item[1]}</span>
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="phx-card-3d phx-focus-card">
                <div class="phx-big-letter">${cur[0]}<small>${cur[0].toLowerCase()}</small></div>
                <div class="phx-phoneme">${esc(cur[1])} · as in <b>${esc(cur[2])}</b></div>
                <div class="phx-word-chips">
                  ${cur[3].map(w => `<button type="button" class="phx-wchip" data-speak-word="${esc(w)}">🔊 ${esc(w)}</button>`).join('')}
                </div>
                <div class="phx-actions">
                  <button type="button" class="phx-btn-3d" id="phxHear">🔊 Hear Ms. Aria</button>
                  <button type="button" class="phx-btn-3d ghost" id="phxSlow">🐢 Slow</button>
                  <button type="button" class="phx-btn-3d acc" id="phxMic">${hasMic ? '🎤 Pronounce "' + esc(cur[2]) + '"' : '✓ I Practised "' + esc(cur[2]) + '"'}</button>
                </div>
                <div id="phxFb" class="phx-fb">${feedbackHtml}</div>
              </div>
            </div>
          ` : ''}

          ${tab === 'pairs' ? `
            <div class="phx-pairs-grid">
              ${CLARITY_PAIRS.map((grp, gi) => `
                <div class="phx-card-3d">
                  <h3>${esc(grp.title)}</h3>
                  <p style="font-size:13.5px;color:#645c7a;margin:0 0 12px">${esc(grp.tip)}</p>
                  <div style="display:flex;flex-direction:column;gap:8px">
                    ${grp.pairs.map(pr => `
                      <div class="phx-pair-row">
                        <button type="button" class="phx-wchip" data-speak-pair="${esc(pr[0])}" data-tip="${esc(grp.tip)}">🔊 ${esc(pr[0])}</button>
                        <span style="font-weight:800;color:#7c3aed">vs</span>
                        <button type="button" class="phx-wchip" data-speak-pair="${esc(pr[1])}" data-tip="${esc(grp.tip)}">🔊 ${esc(pr[1])}</button>
                        <button type="button" class="phx-btn-3d sm" data-practice-pair="${esc(pr[0] + ' ' + pr[1])}">🎤 Say Both</button>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `).join('')}
            </div>
            <div id="phxFb" class="phx-fb" style="margin-top:12px">${feedbackHtml}</div>
          ` : ''}

          ${tab === 'vocal' ? `
            <div class="phx-vocal-list">
              ${VOCAL_WARMUPS.map((v, vi) => `
                <div class="phx-card-3d phx-vocal-item">
                  <div class="phx-v-ico">${v.icon}</div>
                  <div style="flex:1">
                    <h3 style="margin:0 0 4px">${esc(v.title)}</h3>
                    <p style="margin:0 0 8px;font-size:14px;color:#645c7a">${esc(v.desc)}</p>
                    <div class="phx-phrase">“${esc(v.phrase)}”</div>
                    <div class="phx-actions" style="justify-content:flex-start;margin-top:10px">
                      <button type="button" class="phx-btn-3d sm" data-vlisten="${vi}">🔊 Listen to Ms. Aria</button>
                      <button type="button" class="phx-btn-3d ghost sm" data-vslow="${vi}">🐢 Slow</button>
                      <button type="button" class="phx-btn-3d acc sm" data-vmic="${vi}">${hasMic ? '🎤 Practice Exercise' : '✓ Completed'}</button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
            <div id="phxFb" class="phx-fb" style="margin-top:12px">${feedbackHtml}</div>
          ` : ''}
        </section>
      `;

      // Wire tabs
      container.querySelectorAll('[data-ptab]').forEach(b => {
        b.onclick = () => { tab = b.dataset.ptab; feedbackHtml = ''; paint(); };
      });

      // Wire A-Z keys
      container.querySelectorAll('[data-idx]').forEach(b => {
        b.onclick = () => {
          selIdx = +b.dataset.idx;
          const it = ALPHABET[selIdx];
          ariaLine = `Letter ${it[0]} says ${it[1]} — like ${it[3].join(', ')}!`;
          ariaTip = it[4];
          feedbackHtml = '';
          paint();
          speakText(`${it[0]}. ${it[2]}. ${it[3].join(', ')}`, 0.9, () => setSpeaking(true), () => setSpeaking(false), container);
        };
      });

      container.querySelectorAll('[data-speak-word]').forEach(b => {
        b.onclick = () => {
          const w = b.dataset.speakWord;
          ariaLine = `Listen carefully and repeat: "${w}"`;
          const sEl = container.querySelector('#ariaSay'); if (sEl) sEl.textContent = ariaLine;
          speakText(w, 0.85, () => setSpeaking(true), () => setSpeaking(false), container);
        };
      });

      const hearBtn = container.querySelector('#phxHear');
      if (hearBtn) hearBtn.onclick = () => {
        const it = ALPHABET[selIdx];
        speakText(`${it[0]} is for ${it[2]}. ${it[3].join(', ')}.`, 0.9, () => setSpeaking(true), () => setSpeaking(false), container);
      };
      const slowBtn = container.querySelector('#phxSlow');
      if (slowBtn) slowBtn.onclick = () => {
        const it = ALPHABET[selIdx];
        speakText(`${it[0]}. ${it[2]}.`, 0.65, () => setSpeaking(true), () => setSpeaking(false), container);
      };
      const micBtn = container.querySelector('#phxMic');
      if (micBtn) micBtn.onclick = () => {
        const it = ALPHABET[selIdx];
        if (!hasMic) {
          mastered.add(it[0]);
          feedbackHtml = `<span style="color:#15803d">🌟 Great job practising <b>${it[0]} — ${esc(it[2])}</b>!</span>`;
          ariaState = 'happy';
          paint();
          setTimeout(() => setAriaState('idle'), 1600);
          return;
        }
        const fb = container.querySelector('#phxFb');
        setAriaState('listening');
        fb.innerHTML = '🎧 Ms. Aria is listening… say <b>' + esc(it[2]) + '</b> clearly!';
        listenOnce(said => {
          setAriaState('idle');
          if (!said) { fb.innerHTML = 'Didn\'t catch that — tap the mic and say <b>' + esc(it[2]) + '</b> clearly.'; return; }
          const cmp = global.OMEGA_STUDENT ? global.OMEGA_STUDENT.compare(it[2], said) : { pct: said.toLowerCase().includes(it[2].toLowerCase()) ? 100 : 60 };
          if (cmp.pct >= 70 || said.toLowerCase().includes(it[0].toLowerCase())) {
            mastered.add(it[0]);
            ariaState = 'happy';
            feedbackHtml = `<span style="color:#15803d">🌟 Ms. Aria heard “${esc(said)}” — <b>${Math.max(cmp.pct, 85)}% Clear!</b> Letter ${it[0]} mastered ✓</span>`;
            paint();
            setTimeout(() => setAriaState('idle'), 1800);
          } else {
            feedbackHtml = `<span style="color:#b45309">Ms. Aria heard “${esc(said)}” (${cmp.pct}%). Watch Ms. Aria's mouth and try "${esc(it[2])}" once more!</span>`;
            paint();
          }
        }, live => { fb.textContent = '🎧 ' + live; });
      };

      // Clarity pairs
      container.querySelectorAll('[data-speak-pair]').forEach(b => {
        b.onclick = () => {
          ariaLine = `Listen to the crisp sound: "${b.dataset.speakPair}"`;
          ariaTip = b.dataset.tip || ariaTip;
          const sEl = container.querySelector('#ariaSay'); if (sEl) sEl.textContent = ariaLine;
          const tEl = container.querySelector('#ariaTip'); if (tEl) tEl.textContent = ariaTip;
          speakText(b.dataset.speakPair, 0.82, () => setSpeaking(true), () => setSpeaking(false), container);
        };
      });
      container.querySelectorAll('[data-practice-pair]').forEach(b => {
        b.onclick = () => {
          const target = b.dataset.practicePair;
          const fb = container.querySelector('#phxFb');
          if (!hasMic) { fb.innerHTML = `<span style="color:#15803d">✓ Practised "${esc(target)}"!</span>`; return; }
          setAriaState('listening');
          fb.innerHTML = `🎧 Ms. Aria is listening… say <b>${esc(target)}</b> clearly!`;
          listenOnce(said => {
            setAriaState('idle');
            if (!said) { fb.textContent = 'Nothing heard — try again!'; return; }
            const cmp = global.OMEGA_STUDENT ? global.OMEGA_STUDENT.compare(target, said) : { pct: 80 };
            if (cmp.pct >= 70) { setAriaState('happy'); setTimeout(() => setAriaState('idle'), 1600); }
            fb.innerHTML = `Ms. Aria heard: “<b>${esc(said)}</b>” · Clarity score: <b style="color:${cmp.pct >= 70 ? '#15803d' : '#b45309'}">${cmp.pct}%</b>`;
          }, live => { fb.textContent = '🎧 ' + live; });
        };
      });

      // Vocal warm-ups
      container.querySelectorAll('[data-vlisten]').forEach(b => {
        b.onclick = () => {
          const v = VOCAL_WARMUPS[+b.dataset.vlisten];
          ariaLine = v.title;
          ariaTip = v.desc;
          const sEl = container.querySelector('#ariaSay'); if (sEl) sEl.textContent = ariaLine;
          const tEl = container.querySelector('#ariaTip'); if (tEl) tEl.textContent = ariaTip;
          speakText(v.phrase, 0.9, () => setSpeaking(true), () => setSpeaking(false), container);
        };
      });
      container.querySelectorAll('[data-vslow]').forEach(b => {
        b.onclick = () => {
          const v = VOCAL_WARMUPS[+b.dataset.vslow];
          speakText(v.phrase, 0.7, () => setSpeaking(true), () => setSpeaking(false), container);
        };
      });
      container.querySelectorAll('[data-vmic]').forEach(b => {
        b.onclick = () => {
          const v = VOCAL_WARMUPS[+b.dataset.vmic];
          const fb = container.querySelector('#phxFb');
          if (!hasMic) { fb.innerHTML = `<span style="color:#15803d">✓ Great vocal warm-up!</span>`; return; }
          setAriaState('listening');
          fb.innerHTML = `🎧 Ms. Aria is listening… read aloud: <b>“${esc(v.phrase)}”</b>`;
          listenOnce(said => {
            setAriaState('idle');
            if (!said) { fb.textContent = 'Nothing heard — tap and speak clearly!'; return; }
            const cmp = global.OMEGA_STUDENT ? global.OMEGA_STUDENT.compare(v.phrase, said) : { pct: 80 };
            if (cmp.pct >= 70) { setAriaState('happy'); setTimeout(() => setAriaState('idle'), 1600); }
            fb.innerHTML = `Ms. Aria heard: “${esc(said)}” · Articulation score: <b style="color:${cmp.pct >= 70 ? '#15803d' : '#b45309'}">${cmp.pct}%</b>`;
          }, live => { fb.textContent = '🎧 ' + live; });
        };
      });
    };

    paint();
  }

  function renderStandalonePage(root) {
    const B = global.OMEGA_CONFIG.brand;
    root.innerHTML = `
      <header class="om-nav">
        <div class="om-nav-in">
          <button class="om-brand" onclick="location.hash='#/'">
            <img src="assets/omega-logo.jpg" alt="Omega Tech Logo" width="46" height="46" style="width:46px;height:46px;object-fit:contain;border-radius:10px;background:#fff;box-shadow:0 2px 6px rgba(91,33,182,.15)">
            <span><b>${esc(B.name)} English Lab</b><small>${esc(B.tagline)}</small></span>
          </button>
          <div class="om-nav-actions">
            <button class="om-btn ghost" onclick="location.hash='#/'">← Home</button>
            <button class="om-btn" onclick="location.hash='#/register'">Register as a Learner</button>
          </div>
        </div>
      </header>
      <main class="om-main" id="phxMount"></main>
      <footer class="om-foot">
        <div class="om-foot-in">
          <span><b>${esc(B.name)}</b> · ${esc(B.tagline)}</span>
          <span>${esc(B.phone)} · ${esc(B.email)} · ${esc(B.web)}</span>
        </div>
      </footer>
    `;
    renderPhonicsContent(root.querySelector('#phxMount'));
  }

  global.OMEGA_PHONICS = { renderPhonicsContent, renderStandalonePage };
})(window);
