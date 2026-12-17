/**
 * Omega Tech English Lab — Configuration
 *
 * To connect to your live Firebase project:
 * 1. Create a Firebase project and enable Authentication (Email/Password) and Cloud Firestore.
 * 2. Paste your Firebase Web App config below and set useDemoMode: false.
 *
 * When useDemoMode is true (or apiKey is empty), the platform automatically runs
 * with the built-in local/IndexedDB backend preloaded with demo data for all 5 categories,
 * 3 branches (Pallikaranai, Theni, Ramanathapuram), teachers, batches, and sample learners.
 */
window.OMEGA_CONFIG = {
  useDemoMode: false, // Connected to live Cloud Firestore (omega-tech-english-lab)
  firebase: {
    apiKey: 'AIzaSyBJY2V3p74SDPnee6TFcfcrFVD4tFLdjUI',
    authDomain: 'omega-tech-english-lab.firebaseapp.com',
    projectId: 'omega-tech-english-lab',
    storageBucket: 'omega-tech-english-lab.firebasestorage.app',
    messagingSenderId: '542312696137',
    appId: '1:542312696137:web:0f6cf75cf4a7078687f298',
    measurementId: 'G-XXEVSXFGDK'
  },
  categories: [
    { key: 'grade1-3',  name: 'Little Speakers',           grades: 'Grades 1–3',           mascot: '🦉', image: 'assets/cat-grade1-3.jpg',  color: '#7b2ff7', bg: '#fff7e0', wpmTarget: 45,  script: 'js/content/grade1-3.js',  theme: 'css/themes/grade1-3.css' },
    { key: 'grade4-6',  name: 'Word Explorers',            grades: 'Grades 4–6',           mascot: '🦊', image: 'assets/cat-grade4-6.jpg',  color: '#0f8f6f', bg: '#eefaf4', wpmTarget: 70,  script: 'js/content/grade4-6.js',  theme: 'css/themes/grade4-6.css' },
    { key: 'grade7-12', name: 'Speak Up Arena',            grades: 'Grades 7–12',          mascot: '⚡', image: 'assets/cat-grade7-12.jpg', color: '#ff5b6e', bg: '#140f26', wpmTarget: 100, script: 'js/content/grade7-12.js', theme: 'css/themes/grade7-12.css' },
    { key: 'college',   name: 'Campus Talk Lab',           grades: 'College & Job Ready',  mascot: '🎓', image: 'assets/cat-college.jpg',   color: '#5b21b6', bg: '#f7f6fb', wpmTarget: 120, script: 'js/content/college.js',   theme: 'css/themes/college.css' },
    { key: 'pro',       name: 'ProSpeak Executive Portal', grades: 'Working Professionals', mascot: '💼', image: 'assets/cat-pro.jpg',       color: '#8b5cf6', bg: '#0a0c11', wpmTarget: 135, script: 'js/content/pro.js',       theme: 'css/themes/pro.css' }
  ],
  picturePins: [
    { id: 'owl',     icon: '🦉', label: 'Owl' },
    { id: 'sun',     icon: '☀️', label: 'Sun' },
    { id: 'apple',   icon: '🍎', label: 'Apple' },
    { id: 'star',    icon: '⭐', label: 'Star' },
    { id: 'cat',     icon: '🐱', label: 'Cat' },
    { id: 'rocket',  icon: '🚀', label: 'Rocket' },
    { id: 'flower',  icon: '🌸', label: 'Flower' },
    { id: 'ball',    icon: '⚽', label: 'Ball' },
    { id: 'book',    icon: '📚', label: 'Book' }
  ],
  milestoneDays: [1, 15, 22, 30, 39, 45],
  brand: {
    name: 'Omega Tech',
    tagline: 'Knowledge · Skills · Excellence',
    phone: '+91 87542 63141',
    email: 'omegatechpvt@gmail.com',
    web: 'www.omegatechs.in'
  }
};
