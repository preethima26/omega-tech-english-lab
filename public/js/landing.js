/**
 * Omega Tech English Lab — Landing Page & Authentication Views
 * Handles:
 * - Omega Tech branded landing page with 5 category cards
 * - Student Login (Username/Mobile + PIN OR Picture-PIN for young learners)
 * - Join with Batch Code
 * - Optional Self Sign-Up (admin-switchable, grade/profession → auto-mapped category → pending approval)
 * - Admin / Teacher Staff Login (Email + Password)
 */
(function (global) {
  'use strict';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function logoSvg(size = 44) {
    return `<img src="assets/omega-logo.jpg" alt="Omega Tech Logo" width="${size}" height="${size}" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:10px;background:#fff;box-shadow:0 2px 6px rgba(91,33,182,.15)">`;
  }

  function shell(bodyHtml, isPrivateStaff = false) {
    const B = global.OMEGA_CONFIG.brand;
    return `
      <header class="om-nav">
        <div class="om-nav-in">
          <button class="om-brand" onclick="location.hash='#/'">
            ${logoSvg(46)}
            <span><b>${esc(B.name)} English Lab</b><small>${esc(B.tagline)}</small></span>
          </button>
          ${isPrivateStaff ? '' : `
          <div class="om-nav-actions">
            <button class="om-btn ghost" onclick="location.hash='#/phonics'">🔤 Free Phonics</button>
            <button class="om-btn ghost" onclick="location.hash='#/register'">Register as a Learner</button>
            <button class="om-btn" onclick="location.hash='#/login/student'">Student Login</button>
          </div>`}
        </div>
      </header>
      <main class="om-main">${bodyHtml}</main>
      <footer class="om-foot">
        <div class="om-foot-in">
          <span><b>${esc(B.name)}</b> · ${esc(B.tagline)}</span>
          <span>${esc(B.phone)} · ${esc(B.email)} · ${esc(B.web)}</span>
        </div>
      </footer>
    `;
  }

  async function renderHome(root) {
    const cats = global.OMEGA_CONFIG.categories;
    const settings = await global.OMEGA_API.getSettings();
    const html = `
      <section class="om-hero">
        <div>
          <span class="om-hero-badge">45-Day Spoken English Lab · Voice-Powered</span>
          <h1>Speak English with Confidence, Every Single Day.</h1>
          <p>One unified spoken English platform by Omega Tech — from Grade 1 young learners to working executives. Built-in voice practice, real-time teacher tracking, and CEFR-aligned skill reports.</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px">
            <button class="om-btn acc" onclick="location.hash='#/register'">✨ Register as a Learner</button>
            <button class="om-btn ghost" style="background:rgba(255,255,255,.16);color:#fff;border-color:rgba(255,255,255,.4);box-shadow:0 4px 0 rgba(0,0,0,.22)" onclick="location.hash='#/login/student'">🎤 Student Login</button>
            <button class="om-btn ghost" style="background:linear-gradient(180deg,#ffffff,#e2e8f0);color:#3b0764" onclick="location.hash='#/phonics'">🔤 Free Phonics Studio</button>
          </div>
        </div>
        <div class="om-hero-card">
          <img class="om-hero-img" src="assets/hero-banner.jpg" alt="Students speaking English with confidence at Omega Tech English Lab">
          <div class="om-hero-stats">
            <div><b>5</b><span>Labs</span></div>
            <div><b>225</b><span>Days</span></div>
            <div><b>9</b><span>Activities</span></div>
            <div><b>6</b><span>CEFR Skills</span></div>
          </div>
        </div>
      </section>

      <section class="om-section">
        <div class="phx-hero-3d" style="margin-bottom:0">
          <div class="phx-aria-col">
            <div class="phx-aria-ring">
              <div class="phx-aria-stage">
                <img class="phx-aria-3d-img" src="assets/teacher-phonics.jpg" alt="Ms. Aria — Omega Phonics Teacher Avatar">
              </div>
            </div>
            <span class="phx-aria-badge">👩‍🏫 Ms. Aria · AI Phonics Coach</span>
          </div>
          <div class="phx-speech-col">
            <div class="phx-free-pill">✨ FREE FOR EVERYONE · NO LOGIN NEEDED</div>
            <h2>Free Alphabet Phonics &amp; Vocal Exercise Studio</h2>
            <p style="margin:0 0 16px;opacity:.92">Practice all 26 A–Z alphabet sounds, mouth &amp; tongue tips, clarity pairs (V/W, S/SH, TH), and vocal warm-ups guided by Ms. Aria — common for all ages &amp; levels!</p>
            <button class="om-btn acc" onclick="location.hash='#/phonics'">🔤 Launch Free Phonics Studio →</button>
          </div>
        </div>
      </section>

      <section class="om-section">
        <div class="om-section-h">
          <h2>Choose Your Learning Lab</h2>
          <p>Students log in to enter their assigned category lab automatically in its own theme and personality.</p>
        </div>
        <div class="om-cats">
          ${cats.map(c => `
            <button class="om-cat-card" onclick="location.hash='#/login/student?cat=${esc(c.key)}'">
              <div class="om-cat-img-wrap">
                <img class="om-cat-img" src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy">
              </div>
              <div class="om-cat-body">
                <span class="om-cat-tag">${c.mascot} ${esc(c.grades)}</span>
                <h3>${esc(c.name)}</h3>
                <p>45-day voice &amp; speaking programme · Target ${c.wpmTarget} wpm</p>
                <span style="font-weight:700;color:var(--om-pri);font-size:14px">Enter Lab →</span>
              </div>
            </button>
          `).join('')}
        </div>
      </section>

      <section class="om-section" style="text-align:center;background:#fff;border:1px solid var(--om-line);border-radius:20px;padding:24px">
        <h2>New to Omega Tech English Lab?</h2>
        <p style="color:var(--om-mut);margin:4px 0 16px">Register with your Name and Grade to get your personal Login ID &amp; Password and unlock your matched Learning Pathway.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="om-btn" onclick="location.hash='#/register'">✨ Register as a Learner</button>
          <button class="om-btn ghost" onclick="location.hash='#/login/student'">Student Login</button>
        </div>
      </section>
    `;
    root.innerHTML = shell(html);
  }

  function renderStudentLogin(root) {
    let pinMode = 'num'; // 'num' | 'pic'
    let picSeq = [];
    const pics = global.OMEGA_CONFIG.picturePins;

    const paint = (errMsg = '') => {
      const html = `
        <div class="om-auth-wrap">
          <h2 style="text-align:center">Student Login</h2>
          <p style="text-align:center;color:var(--om-mut);margin:0 0 16px">Sign in with your Login ID (or Mobile Number) and Password / PIN.</p>
          <div class="om-tabs" role="tablist">
            <button type="button" class="${pinMode === 'num' ? 'on' : ''}" id="tabNum">🔑 Login ID &amp; Password</button>
            <button type="button" class="${pinMode === 'pic' ? 'on' : ''}" id="tabPic">🦉 Picture PIN (Kids)</button>
          </div>
          ${errMsg ? `<div class="om-err" role="alert">${esc(errMsg)}</div>` : ''}
          <form id="stuLoginForm">
            <div class="om-field">
              <label for="stuId">Login ID, Email ID, or Contact Number</label>
              <input id="stuId" required autocomplete="username" placeholder="e.g. ananya101, email, or 9876543210">
            </div>
            ${pinMode === 'num' ? `
              <div class="om-field">
                <label for="stuPin">Password / PIN</label>
                <input id="stuPin" type="password" required placeholder="Enter your password or PIN">
              </div>
            ` : `
              <div class="om-field">
                <label>Tap your 3 secret pictures</label>
                <div class="om-pic-slots">
                  ${[0, 1, 2].map(i => `<div class="om-pic-slot">${picSeq[i] ? pics.find(p => p.id === picSeq[i]).icon : ''}</div>`).join('')}
                  <button type="button" class="om-btn ghost" style="min-height:38px;padding:6px 12px;font-size:13px" id="clrPic">Clear</button>
                </div>
                <div class="om-pic-grid">
                  ${pics.map(p => `<button type="button" class="om-pic-btn" data-pic="${p.id}">${p.icon}<span>${p.label}</span></button>`).join('')}
                </div>
              </div>
            `}
            <button class="om-btn" style="width:100%" type="submit">Start Learning →</button>
          </form>
          <div style="text-align:center;margin-top:14px;font-size:14px">
            New learner? <a href="#/register" style="color:var(--om-pri);font-weight:700">Register as a Learner</a>
          </div>
        </div>
      `;
      root.innerHTML = shell(html);

      root.querySelector('#tabNum').onclick = () => { pinMode = 'num'; paint(); };
      root.querySelector('#tabPic').onclick = () => { pinMode = 'pic'; picSeq = []; paint(); };

      if (pinMode === 'pic') {
        root.querySelector('#clrPic').onclick = () => { picSeq = []; paint(); };
        root.querySelectorAll('[data-pic]').forEach(b => {
          b.onclick = () => {
            if (picSeq.length < 3) {
              picSeq.push(b.dataset.pic);
              const curId = root.querySelector('#stuId').value;
              paint();
              root.querySelector('#stuId').value = curId;
            }
          };
        });
      }

      root.querySelectorAll('[data-quick]').forEach(b => {
        b.onclick = async () => {
          const [u, p] = b.dataset.quick.split('|');
          try {
            const st = await global.OMEGA_API.loginStudent(u, p);
            location.hash = `#/student/${st.category}`;
          } catch (e) { paint(e.message); }
        };
      });

      root.querySelector('#stuLoginForm').onsubmit = async e => {
        e.preventDefault();
        const idf = root.querySelector('#stuId').value;
        const pin = pinMode === 'num' ? root.querySelector('#stuPin').value : picSeq.join('-');
        if (!pin) return paint('Please enter your PIN.');
        try {
          const st = await global.OMEGA_API.loginStudent(idf, pin);
          location.hash = `#/student/${st.category}`;
        } catch (err) {
          paint(err.message);
        }
      };
    };
    paint();
  }

  function renderStaffLogin(root) {
    const paint = (errMsg = '') => {
      const html = `
        <div class="om-auth-wrap">
          <h2 style="text-align:center">Admin &amp; Teacher Portal</h2>
          <p style="text-align:center;color:var(--om-mut);margin:0 0 18px">Sign in with your Omega Tech staff email and password.</p>
          ${errMsg ? `<div class="om-err" role="alert">${esc(errMsg)}</div>` : ''}
          <form id="staffForm">
            <div class="om-field">
              <label for="stEmail">Work Email</label>
              <input id="stEmail" type="email" required autocomplete="email" placeholder="trainer@omegatechs.in">
            </div>
            <div class="om-field">
              <label for="stPass">Password</label>
              <input id="stPass" type="password" required autocomplete="current-password" placeholder="••••••••">
            </div>
            <button class="om-btn" style="width:100%" type="submit">Sign In to Portal →</button>
          </form>
        </div>
      `;
      root.innerHTML = shell(html, true);

      root.querySelectorAll('[data-qstaff]').forEach(b => {
        b.onclick = async () => {
          const [em, pw] = b.dataset.qstaff.split('|');
          try {
            await global.OMEGA_API.loginStaff(em, pw);
            location.hash = '#/admin/overview';
          } catch (e) { paint(e.message); }
        };
      });

      root.querySelector('#staffForm').onsubmit = async e => {
        e.preventDefault();
        try {
          await global.OMEGA_API.loginStaff(root.querySelector('#stEmail').value, root.querySelector('#stPass').value);
          location.hash = '#/admin/overview';
        } catch (err) {
          paint(err.message);
        }
      };
    };
    paint();
  }

  function renderJoinBatch(root) {
    const paint = (errMsg = '') => {
      const html = `
        <div class="om-auth-wrap">
          <h2 style="text-align:center">Join with Batch Code</h2>
          <p style="text-align:center;color:var(--om-mut);margin:0 0 18px">Enter the batch code from your Omega Tech trainer. Your category and teacher are assigned automatically.</p>
          ${errMsg ? `<div class="om-err" role="alert">${esc(errMsg)}</div>` : ''}
          <form id="joinForm">
            <div class="om-field">
              <label for="jCode">Batch Join Code</label>
              <input id="jCode" required placeholder="e.g. WE2026" style="text-transform:uppercase;font-weight:700;letter-spacing:.08em">
            </div>
            <div class="om-field">
              <label for="jName">Learner Full Name</label>
              <input id="jName" required placeholder="e.g. Rohan Kumar">
            </div>
            <div class="om-field">
              <label for="jMobile">Mobile Number (Parent's number for under-18s)</label>
              <input id="jMobile" type="tel" required placeholder="10-digit mobile number">
            </div>
            <div class="om-field">
              <label for="jGrade">Grade or Profession</label>
              <input id="jGrade" required placeholder="e.g. Grade 5, College, Working Professional">
            </div>
            <div class="om-field">
              <label for="jPin">Choose a 4-Digit PIN</label>
              <input id="jPin" type="password" inputmode="numeric" maxlength="6" required value="1234">
            </div>
            <button class="om-btn" style="width:100%" type="submit">Join Batch &amp; Enter Lab →</button>
          </form>
        </div>
      `;
      root.innerHTML = shell(html, true);

      root.querySelector('#joinForm').onsubmit = async e => {
        e.preventDefault();
        try {
          const res = await global.OMEGA_API.joinWithBatchCode({
            joinCode: root.querySelector('#jCode').value,
            name: root.querySelector('#jName').value,
            mobile: root.querySelector('#jMobile').value,
            grade: root.querySelector('#jGrade').value,
            pin: root.querySelector('#jPin').value
          });
          location.hash = `#/student/${res.student.category}`;
        } catch (err) {
          paint(err.message);
        }
      };
    };
    paint();
  }

  async function renderSelfSignup(root) {
    const paint = (errMsg = '', created = null) => {
      if (created) {
        const catObj = global.OMEGA_CONFIG.categories.find(c => c.key === created.category);
        const html = `
          <div class="om-auth-wrap" style="text-align:center">
            <div style="font-size:48px;margin-bottom:6px">${catObj ? catObj.mascot : '🎉'}</div>
            <h2>Registration Successful!</h2>
            <p style="color:var(--om-mut)">Your grade has been matched to <b>${esc(catObj ? catObj.name : created.category)}</b> (${esc(catObj ? catObj.grades : '')}).</p>
            <div style="background:#f5f3ff;border:2px solid #c4b5fd;border-radius:14px;padding:16px;margin:16px 0;text-align:left">
              <div style="font-size:13px;color:var(--om-mut);font-weight:700;margin-bottom:6px">SAVE YOUR STUDENT LOGIN DETAILS</div>
              <div style="font-size:16px;margin-bottom:6px"><b>Login ID:</b> <code style="font-size:17px;color:var(--om-pri)">${esc(created.loginId)}</code></div>
              <div style="font-size:16px"><b>Password:</b> <code style="font-size:17px;color:var(--om-pri)">${esc(created.password)}</code></div>
            </div>
            <button class="om-btn" style="width:100%" id="goLoginNow">Open My Learning Journey →</button>
            <p style="font-size:13px;color:var(--om-mut);margin-top:10px">Next time, sign in on the Student Login page using this Login ID and Password.</p>
          </div>
        `;
        root.innerHTML = shell(html);
        root.querySelector('#goLoginNow').onclick = async () => {
          const st = await global.OMEGA_API.loginStudent(created.loginId, created.password);
          location.hash = `#/student/${st.category}`;
        };
        return;
      }

      const html = `
        <div class="om-auth-wrap">
          <h2 style="text-align:center">Register as a Learner</h2>
          <p style="text-align:center;color:var(--om-mut);margin:0 0 18px">Tell us your name and grade — we will assign your Learning Pathway and create your personal Login ID &amp; Password.</p>
          ${errMsg ? `<div class="om-err">${esc(errMsg)}</div>` : ''}
          <form id="signupForm">
            <div class="om-field">
              <label for="suName">Learner Full Name</label>
              <input id="suName" required placeholder="e.g. Ananya Sharma">
            </div>
            <div class="om-field">
              <label for="suGrade">Select Your Grade / Level</label>
              <select id="suGrade" required>
                <option value="">Choose Grade / Level…</option>
                ${[1,2,3,4,5,6,7,8,9,10,11,12].map(g => `<option value="Grade ${g}">Grade ${g}</option>`).join('')}
                <option value="College">College / University</option>
                <option value="Working Professional">Working Professional</option>
              </select>
            </div>
            <div class="om-field">
              <label for="suEmail">Email ID</label>
              <input id="suEmail" type="email" required autocomplete="email" placeholder="e.g. learner@gmail.com">
            </div>
            <div class="om-field">
              <label for="suMobile">Contact Number (Parent's number for under-18s)</label>
              <input id="suMobile" type="tel" required inputmode="numeric" minlength="10" maxlength="15" placeholder="10-digit mobile number">
            </div>
            <div class="om-field">
              <label for="suBranch">Omega Tech Branch</label>
              <select id="suBranch">
                <option value="br_pallikaranai">Pallikaranai</option>
                <option value="br_theni">Theni</option>
                <option value="br_ramanathapuram">Ramanathapuram</option>
              </select>
            </div>
            <div class="om-field">
              <label for="suUser">Create Login ID (optional — auto-created if blank)</label>
              <input id="suUser" autocomplete="username" placeholder="e.g. ananya2026">
            </div>
            <div class="om-field">
              <label for="suPin">Create Password / PIN (min 4 characters)</label>
              <input id="suPin" type="password" required minlength="4" placeholder="Choose your password">
            </div>
            <button class="om-btn" style="width:100%" type="submit">Register &amp; Get My Login ID →</button>
          </form>
          <div style="text-align:center;margin-top:14px;font-size:14px">
            Already registered? <a href="#/login/student" style="color:var(--om-pri);font-weight:700">Student Login</a>
          </div>
        </div>
      `;
      root.innerHTML = shell(html);

      root.querySelector('#signupForm').onsubmit = async e => {
        e.preventDefault();
        try {
          const res = await global.OMEGA_API.quickRegister({
            name: root.querySelector('#suName').value,
            email: root.querySelector('#suEmail').value,
            mobile: root.querySelector('#suMobile').value,
            gradeOrProfession: root.querySelector('#suGrade').value,
            branchId: root.querySelector('#suBranch').value,
            username: root.querySelector('#suUser').value.trim(),
            pin: root.querySelector('#suPin').value
          });
          paint('', res);
        } catch (err) {
          paint(err.message);
        }
      };
    };
    paint();
  }

  global.OMEGA_LANDING = {
    renderHome,
    renderStudentLogin,
    renderStaffLogin,
    renderJoinBatch,
    renderSelfSignup
  };
})(window);
