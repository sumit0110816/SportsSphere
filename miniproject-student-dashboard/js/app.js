/**
 * SportSphere - Universal Sports & Student Talent Dashboard
 * Built with HTML5, CSS3, Tailwind CSS CDN, and native JavaScript (Fetch API).
 */

import { SportSphereAPI } from './api.js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  getCloudinaryConfig,
  saveCloudinaryConfig,
  uploadMediaToCloudinary,
  validateMediaFile,
} from './cloudinary.js';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  addDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  increment,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';

const FIREBASE_CFG = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || '',
};

const isFirebaseReady = Boolean(
  FIREBASE_CFG.apiKey &&
    FIREBASE_CFG.projectId &&
    FIREBASE_CFG.apiKey !== 'YOUR_FIREBASE_API_KEY' &&
    FIREBASE_CFG.projectId !== 'YOUR_PROJECT_ID'
);

let fbAuth = null;
let fbDb = null;
let fbGoogleProvider = null;

if (isFirebaseReady) {
  try {
    const fbApp = getApps().length === 0 ? initializeApp(FIREBASE_CFG) : getApps()[0];
    fbAuth = getAuth(fbApp);
    fbDb = getFirestore(fbApp);
    fbGoogleProvider = new GoogleAuthProvider();
    fbGoogleProvider.setCustomParameters({ prompt: 'select_account' });
  } catch (err) {
    console.warn('Firebase init warning:', err);
  }
}

// Global Application State
const state = {
  currentRole: 'Athlete',
  activeTab: 'overview', // Default landing view: Overview
  searchQuery: '',
  selectedCategory: 'all',
  selectedTier: 'all',
  profileLevel: 'All',
  sortBy: 'match',
  heroIndex: 0,
  userLocation: {
    latitude: 12.9716,
    longitude: 77.5946,
    cityName: 'Bengaluru Central, Karnataka',
    source: 'default',
    isDetecting: false
  },
  competitions: [],
  athletesDirectory: [],
  venues: [],
  athleteProfile: null,
  scholarships: [],
  highlights: [],
  categories: [],
  savedCompetitions: new Set(),
  selectedVenueId: 'ven-1',
  calendarYear: new Date().getFullYear(),
  calendarMonth: new Date().getMonth(),
  publicCvMode: false,
  publicCvData: null,
  activeModalComp: null
};

// Hero Carousel Data
const HERO_SLIDES = [
  {
    sport: 'Track & Field • 400m Varsity',
    title: 'Floodlit Stadium Sprint Track',
    focus: 'Varsity Athletics • Championship Circuit',
    badge: 'State Rank #2',
    image: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1600&q=80',
    color: 'from-blue-600/90 to-indigo-900/90'
  },
  {
    sport: 'University Football League',
    title: 'All-India Championship Arena',
    focus: 'Varsity Strikers & Scouting Trials',
    badge: 'AIU Sanctioned',
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1600&q=80',
    color: 'from-emerald-600/90 to-teal-950/90'
  },
  {
    sport: 'Badminton Championship Cup',
    title: 'Padukone High-Performance Courts',
    focus: 'Collegiate Singles & Doubles Gold Cup',
    badge: 'BWF Scoring',
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1600&q=80',
    color: 'from-violet-600/90 to-purple-950/90'
  },
  {
    sport: 'Aquatics 50m Olympic Pool',
    title: 'South Zone Invitational Meet',
    focus: 'High Velocity Freestyle & Touchpad Gates',
    badge: 'SFI Approved',
    image: 'https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=1600&q=80',
    color: 'from-cyan-600/90 to-blue-950/90'
  }
];

// Preset Indian Cities
const PRESET_CITIES = [
  { name: 'Bengaluru Central, KA', lat: 12.9716, lng: 77.5946 },
  { name: 'Delhi NCR University Hub', lat: 28.6903, lng: 77.2078 },
  { name: 'Mumbai University Campus, MH', lat: 19.0760, lng: 72.8777 },
  { name: 'Hyderabad Gachibowli Hub', lat: 17.4428, lng: 78.3496 },
  { name: 'Chennai Anna University, TN', lat: 13.0102, lng: 80.2355 },
  { name: 'Kolkata Salt Lake Stadium, WB', lat: 22.5697, lng: 88.4069 }
];

// Haversine formula to compute distance in km
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    !Number.isFinite(Number(lat1)) ||
    !Number.isFinite(Number(lon1)) ||
    !Number.isFinite(Number(lat2)) ||
    !Number.isFinite(Number(lon2))
  ) {
    return 12;
  }
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// Show Toast Notification
export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border bg-slate-900 text-white text-xs font-semibold animate-slide-up transition-all duration-300 z-50`;

  let icon = 'check_circle';
  if (type === 'warn') icon = 'warning';
  if (type === 'error') icon = 'error';

  toast.innerHTML = `
    <span class="material-symbols-outlined text-blue-400 text-lg">${icon}</span>
    <span class="flex-1">${message}</span>
    <button class="text-slate-400 hover:text-white" onclick="this.parentElement.remove()">
      <span class="material-symbols-outlined text-base">close</span>
    </button>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Update Distances for all Competitions
function updateAllDistances() {
  state.competitions = state.competitions.map(c => ({
    ...c,
    distanceKm: calculateDistanceKm(
      state.userLocation.latitude,
      state.userLocation.longitude,
      c.latitude,
      c.longitude
    )
  }));
}

// Retrieve Logged-In Student from URL query parameters (cross-port redirect) or localStorage
export function getLoggedInStudent() {
  if (typeof window === 'undefined') return null;

  // 1. Check URL query parameters (passed from sportsphere-auth)
  const params = new URLSearchParams(window.location.search);
  const nameParam = params.get('name');
  if (nameParam) {
    const nameParts = nameParam.trim().split(' ');
    const firstN = nameParts[0] || 'athlete';
    const defaultHandle = firstN.toLowerCase().replace(/[^a-z0-9]/g, '') + '_athlete';
    const studentData = {
      name: nameParam,
      email: params.get('email') || '',
      handle: params.get('handle') || defaultHandle,
      sport: params.get('sport') || 'Athletics',
      city: params.get('city') || 'Regional Hub',
      avatar: params.get('avatar') || '',
      bio: params.get('bio') || '',
      title: params.get('title') || 'Student Athlete',
      org: params.get('org') || 'Varsity Sports Hub',
    };
    try {
      localStorage.setItem('sportsphere_student_user', JSON.stringify(studentData));
    } catch (e) {
      // ignore
    }
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch (e) {
      // ignore
    }
    return studentData;
  }

  // 2. Check localStorage for sportsphere_student_user
  try {
    const stored = localStorage.getItem('sportsphere_student_user');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && parsed.name) return parsed;
    }
  } catch (e) {
    // ignore
  }

  // 3. Check localStorage for sportsphere_auth_user
  try {
    const authStored = localStorage.getItem('sportsphere_auth_user');
    if (authStored) {
      const parsed = JSON.parse(authStored);
      if (parsed && (parsed.name || parsed.email)) {
        const pName = parsed.name || parsed.email.split('@')[0];
        const studentData = {
          name: pName,
          email: parsed.email || '',
          handle: pName.toLowerCase().replace(/[^a-z0-9]/g, '') + '_athlete',
          sport: parsed.profile?.primarySport || 'Athletics',
          city: parsed.profile?.city || 'Regional Hub',
          avatar: parsed.profile?.avatar || '',
          bio: parsed.profile?.bio || '',
          title: parsed.profile?.title || parsed.profile?.positionOrEvent || 'Student Athlete',
          org: parsed.profile?.institution || parsed.profile?.organizationName || 'Varsity Sports Hub',
        };
        try {
          localStorage.setItem('sportsphere_student_user', JSON.stringify(studentData));
        } catch (e) { }
        return studentData;
      }
    }
  } catch (e) {
    // ignore
  }

  return null;
}

export function applyLoggedInSessionToProfile(athProfile) {
  const sessionUser = getLoggedInStudent();
  if (!sessionUser || !sessionUser.name) return athProfile;

  if (!athProfile) athProfile = {};
  if (!athProfile.profile) athProfile.profile = {};
  const p = athProfile.profile;

  p.name = sessionUser.name;
  if (sessionUser.handle) p.handle = sessionUser.handle.replace(/^@/, '');

  if (sessionUser.avatar && (sessionUser.avatar.startsWith('http') || sessionUser.avatar.startsWith('data:image'))) {
    p.avatar = sessionUser.avatar;
  } else {
    p.avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(sessionUser.name)}&background=2563eb&color=fff&size=400&bold=true`;
  }
  if (sessionUser.banner) {
    p.banner = sessionUser.banner;
  }

  const sportName = sessionUser.sport || 'Varsity Athletics';
  const titleName = sessionUser.title || 'Student Athlete';
  const orgName = sessionUser.org || 'Varsity Sports Federation';
  const cityName = sessionUser.city || 'Regional Sports Hub';

  p.role = `${sportName} • ${titleName}`;
  p.headline = `${sportName} Competitor | ${titleName} • ${orgName} | Scout Index: ${p.scoutIndex || 94}/100 | Open for Scouting & Trials`;
  p.institution = orgName;
  p.location = cityName;
  p.bio = sessionUser.bio && sessionUser.bio.trim()
    ? sessionUser.bio
    : `Competitive ${sportName} student athlete representing ${orgName}. Actively training and competing in championship trials.`;

  try {
    const savedExp = localStorage.getItem('sportsphere_student_experience');
    if (savedExp) {
      athProfile.experience = JSON.parse(savedExp);
    } else if (athProfile.experience && Array.isArray(athProfile.experience) && athProfile.experience[0]) {
      athProfile.experience[0].role = `Team Athlete • ${sportName}`;
      athProfile.experience[0].organization = orgName;
      athProfile.experience[0].location = cityName;
    }
  } catch {}

  try {
    const savedEdu = localStorage.getItem('sportsphere_student_education');
    if (savedEdu) {
      athProfile.education = JSON.parse(savedEdu);
    } else if (athProfile.education && Array.isArray(athProfile.education) && athProfile.education[0]) {
      athProfile.education[0].institution = orgName;
    }
  } catch {}

  if (athProfile.recommendations && Array.isArray(athProfile.recommendations)) {
    athProfile.recommendations.forEach((rec) => {
      if (rec.relation) rec.relation = rec.relation.replace(/Arjun/g, sessionUser.name);
      if (rec.text) rec.text = rec.text.replace(/Arjun/g, sessionUser.name);
    });
  }

  return athProfile;
}

// Initialize Application & Load Data via Fetch API
async function initApp() {
  try {
    // Initial fetch using Fetch API
    const [comps, syncedEvs, vens, ath, schs, hls, cats] = await Promise.all([
      SportSphereAPI.getCompetitions(),
      SportSphereAPI.getSyncedEvents(),
      SportSphereAPI.getVenues(),
      SportSphereAPI.getAthleteProfile(),
      SportSphereAPI.getScholarships(),
      SportSphereAPI.getHighlights(),
      SportSphereAPI.getCategories()
    ]);

    const mappedSynced = (syncedEvs || []).map((ev) => ({
      id: ev.id,
      title: ev.title,
      category: ev.sport || 'Athletics',
      circuitTier: ev.circuitTier || 'District',
      organizer: ev.organizerName || 'Verified Collegiate Organizer',
      organizerId: ev.organizerId || '',
      dateRange: ev.date || 'Dec 15, 2026',
      venue: ev.venue || 'University Main Ground',
      city: ev.city || ev.district || 'Belagavi',
      latitude: ev.latitude || 12.9716,
      longitude: ev.longitude || 77.5946,
      distanceKm: 0,
      entryFee: ev.fee || (Number(ev.feeAmount ?? 0) === 0 ? 'Free' : `₹${Number(ev.feeAmount)}`),
      feeAmount: Number(ev.feeAmount ?? 500),
      paymentCollectionMethod: ev.paymentCollectionMethod || 'both',
      paymentQrUrl: ev.paymentQrUrl || '',
      paymentUpiId: ev.paymentUpiId || '',
      paymentAccountName: ev.paymentAccountName || ev.organizerName || 'Verified Collegiate Organizer',
      deadline: `Closes in ${ev.daysLeft || 14} days`,
      matchScore: 95,
      image: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1200&q=80',
      registeredCount: ev.registeredCount || 0,
      maxSlots: ev.totalCapacity || 16,
      description: ev.subtitle || 'Sanctioned intercollegiate tournament.',
      tags: [ev.sport || 'Athletics', ev.circuitTier || 'District'],
    }));
    const existingIds = new Set(mappedSynced.map((e) => e.id));
    state.competitions = isFirebaseReady
      ? mappedSynced
      : [...mappedSynced, ...(comps || []).filter((c) => !existingIds.has(c.id))];
    state.venues = isFirebaseReady ? [] : (vens || []);
    state.athleteProfile = applyLoggedInSessionToProfile(ath);
    state.scholarships = isFirebaseReady ? [] : (schs || []);
    state.highlights = isFirebaseReady ? [] : (hls || []);
    state.categories = cats || [];

    // Load persisted registrations from sharedSyncDb
    const userEmail = state.athleteProfile?.profile?.email || '';
    const syncedRegs = await SportSphereAPI.getSyncedRegistrations(userEmail);
    if (Array.isArray(syncedRegs) && syncedRegs.length > 0) {
      const existingRegIds = new Set((state.athleteProfile.registrations || []).map((r) => r.id));
      const freshRegs = syncedRegs.filter((r) => !existingRegIds.has(r.id));
      state.athleteProfile.registrations = [...freshRegs, ...(state.athleteProfile.registrations || [])];

      // Also plot synced registrations onto Calendar upcomingEvents
      freshRegs.forEach((r) => {
        if (!state.athleteProfile.upcomingEvents.some((u) => u.id === r.id)) {
          state.athleteProfile.upcomingEvents.unshift({
            id: r.id,
            title: r.competitionTitle,
            dateStr: r.eventDate || r.appliedDate,
            venue: r.venue || 'Sanctioned Arena',
            callTime: `Bib ${r.bibNumber} • ${r.laneInfo}`,
          });
        }
      });
    }

    // Check if opened via public CV share link (?cv=handle)
    const cvHandle = new URLSearchParams(window.location.search).get('cv');
    if (cvHandle) {
      const cvRes = await SportSphereAPI.getAthleteCv(cvHandle);
      if (cvRes.found && cvRes.cv) {
        state.publicCvMode = true;
        state.publicCvData = cvRes.cv;
        state.activeTab = 'profile';
      } else {
        showToast(`Public CV for "@${cvHandle}" not found.`, 'warn');
      }
    } else {
      syncProfileCvToBackend();
    }

    if (fbDb) {
      subscribeFirestoreHighlights();
      subscribeFirestorePublishedEvents();
      subscribeFirestoreScholarships();
      subscribeFirestoreAthleteNotifications();
      subscribeFirestoreFollows();
    }

    updateAllDistances();
    bindGlobalEvents();
    renderNavigation();
    renderSidebar();
    renderActiveTab(); // Overview is rendered first!
    renderHeaderProfile();
    startHeroAutoRotation();

    showToast('Platform loaded with live Fetch API datasets!', 'info');
  } catch (err) {
    console.error('Initialization error:', err);
    showToast('Failed to load some dashboard data. Using local cache.', 'error');
  }
}

// Hero carousel rotation
let heroTimer = null;
function startHeroAutoRotation() {
  if (heroTimer) clearInterval(heroTimer);
  heroTimer = setInterval(() => {
    state.heroIndex = (state.heroIndex + 1) % HERO_SLIDES.length;
    renderHeroSection();
  }, 6000);
}

// Bind Global DOM Event Handlers
function bindGlobalEvents() {
  // Role selector
  const roleSelect = document.getElementById('role-selector');
  if (roleSelect) {
    roleSelect.addEventListener('change', (e) => {
      state.currentRole = e.target.value;
      showToast(`Role switched to ${state.currentRole}`, 'info');
      renderHeaderProfile();
      renderActiveTab();
    });
  }

  // Location Selector
  const citySelect = document.getElementById('location-city-select');
  if (citySelect) {
    citySelect.addEventListener('change', (e) => {
      const selected = PRESET_CITIES.find(c => c.name === e.target.value);
      if (selected) {
        state.userLocation = {
          latitude: selected.lat,
          longitude: selected.lng,
          cityName: selected.name,
          source: 'preset',
          isDetecting: false
        };
        updateAllDistances();
        showToast(`📍 Location updated to ${selected.name}`, 'info');
        renderActiveTab();
      }
    });
  }

  // GPS Button
  const gpsBtn = document.getElementById('gps-detect-btn');
  if (gpsBtn) {
    gpsBtn.addEventListener('click', handleGPSDetection);
  }

  // Global Search input
  const searchInput = document.getElementById('global-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.toLowerCase().trim();
      if (state.activeTab !== 'discover') {
        switchTab('discover');
      } else {
        renderDiscoverView();
      }
    });
  }

  // Keyboard Escape listener
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeSidebar();
      closeModal();
    }
  });
}

// Geolocation Detection via Browser API
function handleGPSDetection() {
  if (!navigator.geolocation) {
    showToast('Geolocation is not supported by your browser.', 'warn');
    return;
  }

  showToast('Requesting GPS location from browser...', 'info');
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      state.userLocation = {
        latitude,
        longitude,
        cityName: `GPS Live (${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E)`,
        source: 'gps',
        isDetecting: false
      };
      updateAllDistances();
      showToast('📍 Live GPS coordinates synced! Distances updated.', 'info');

      const citySelect = document.getElementById('location-city-select');
      if (citySelect) {
        citySelect.innerHTML = `<option value="gps" selected>📍 Live GPS (${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E)</option>` +
          PRESET_CITIES.map(c => `<option value="${c.name}">${c.name}</option>`).join('');
      }
      renderActiveTab();
    },
    (err) => {
      showToast('GPS detection denied or unavailable. Retaining current region.', 'warn');
    },
    { timeout: 8000, enableHighAccuracy: true }
  );
}

// Switch Navigation Tab
export function switchTab(tabId) {
  state.activeTab = tabId;
  closeSidebar();

  // Desktop nav buttons update
  document.querySelectorAll('#desktop-nav-tabs [data-tab]').forEach(btn => {
    if (btn.getAttribute('data-tab') === tabId) {
      btn.className = 'flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm transition-all whitespace-nowrap cursor-pointer';
    } else {
      btn.className = 'flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/90 border border-slate-200/80 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 transition-all whitespace-nowrap cursor-pointer';
    }
  });

  // Mobile nav buttons sync
  document.querySelectorAll('[data-mobile-tab]').forEach(btn => {
    if (btn.getAttribute('data-mobile-tab') === tabId) {
      btn.classList.add('text-blue-600', 'font-bold');
      btn.classList.remove('text-slate-400');
    } else {
      btn.classList.remove('text-blue-600', 'font-bold');
      btn.classList.add('text-slate-400');
    }
  });

  renderActiveTab();
  renderSidebar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Render Header profile info and stats
function renderHeaderProfile() {
  const profile = state.athleteProfile?.profile;
  if (!profile) return;

  const profileAvatar = document.getElementById('header-avatar');
  const profileName = document.getElementById('header-name');
  const profileRole = document.getElementById('header-role');

  if (profileAvatar) profileAvatar.src = profile.avatar;
  if (profileName) profileName.textContent = profile.name;
  if (profileRole) profileRole.textContent = `${state.currentRole} • ${profile.institution ? profile.institution.split(' ')[0] : 'Varsity'}`;

  const roleOptionAthlete = document.getElementById('role-option-athlete');
  if (roleOptionAthlete && profile.name) {
    roleOptionAthlete.textContent = `Athlete (${profile.name.split(' ')[0]})`;
  }

  const savedBadge = document.getElementById('saved-count-badge');
  if (savedBadge) {
    savedBadge.textContent = (state.competitions || []).filter(c => state.savedCompetitions.has(c.id)).length;
  }

  updateNotificationBadge();
}

// Render active tab view
function renderActiveTab() {
  const main = document.getElementById('main-content-view');
  if (!main) return;

  switch (state.activeTab) {
    case 'overview':
      main.innerHTML = getOverviewHTML();
      setupOverviewEvents();
      break;
    case 'highlights':
      main.innerHTML = getHighlightsHTML();
      setupHighlightsEvents();
      break;
    case 'profile':
      main.innerHTML = getProfileHTML();
      setupProfileEvents();
      break;
    case 'categories':
      main.innerHTML = getCategoriesHTML();
      setupCategoriesEvents();
      break;
    case 'discover':
      main.innerHTML = getDiscoverHTML();
      setupDiscoverEvents();
      break;
    case 'map':
      main.innerHTML = getMapHTML();
      setupMapEvents();
      break;
    case 'registrations':
      main.innerHTML = getRegistrationsHTML();
      setupRegistrationsEvents();
      break;
    case 'calendar':
      main.innerHTML = getCalendarHTML();
      setupCalendarEvents();
      break;
    case 'achievements':
      main.innerHTML = getAchievementsHTML();
      setupAchievementsEvents();
      break;
    case 'analytics':
      main.innerHTML = getAnalyticsHTML();
      setupAnalyticsEvents();
      break;
    case 'scholarships':
      main.innerHTML = getScholarshipsHTML();
      setupScholarshipsEvents();
      break;
    case 'saved':
      main.innerHTML = getSavedHTML();
      setupSavedEvents();
      break;
    default:
      main.innerHTML = getOverviewHTML();
      setupOverviewEvents();
  }
}

// ==========================================
// VIEW: OVERVIEW (FIRST VIEW SHOWN ON OPEN)
// ==========================================
function getOverviewHTML() {
  const hero = HERO_SLIDES[state.heroIndex];
  const profile = state.athleteProfile?.profile || {};
  const upcoming = state.athleteProfile?.upcomingEvents || [];
  const topComps = state.competitions.slice(0, 4);
  const recentHighlight = state.highlights[0];

  return `
    <div class="space-y-8 animate-fade-in">
      <!-- HERO BANNER -->
      <div id="hero-banner-container" class="relative rounded-3xl overflow-hidden shadow-2xl min-h-[380px] sm:min-h-[440px] flex items-end p-6 sm:p-10 text-white transition-all duration-700">
        <div class="absolute inset-0 bg-cover bg-center transition-all duration-700" style="background-image: url('${hero.image}'); filter: brightness(0.65);"></div>
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/60 to-transparent"></div>
        
        <div class="relative z-10 max-w-3xl space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-600/90 text-white backdrop-blur-md">
              ${hero.sport}
            </span>
            <span class="px-3 py-1 rounded-full text-xs font-semibold bg-white/20 text-white backdrop-blur-md border border-white/20">
              ${hero.badge}
            </span>
          </div>

          <h1 class="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            ${hero.title}
          </h1>

          <p class="text-sm sm:text-base text-slate-200 font-medium">
            ${hero.focus}
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-3">
            <button onclick="window.SportSphere.switchTab('discover')" class="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-lg transition-transform hover:scale-105">
              <span class="material-symbols-outlined text-base">explore</span>
              Discover Competitions
            </button>
            <button onclick="window.SportSphere.switchTab('highlights')" class="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-lg transition-transform hover:scale-105">
              <span class="material-symbols-outlined text-base">play_circle</span>
              Athlete Highlights
            </button>
            <button onclick="window.SportSphere.switchTab('profile')" class="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-bold backdrop-blur-md border border-slate-700 transition-all">
              <span class="material-symbols-outlined text-base">badge</span>
              Sports CV (LinkedIn Style)
            </button>
          </div>
        </div>

        <!-- Slide Indicators -->
        <div class="absolute bottom-6 right-6 sm:bottom-10 sm:right-10 flex items-center gap-2 z-20">
          ${HERO_SLIDES.map((_, idx) => `
            <button onclick="window.SportSphere.setHeroSlide(${idx})" class="h-2 rounded-full transition-all ${idx === state.heroIndex ? 'w-8 bg-blue-500' : 'w-2 bg-white/40 hover:bg-white/80'}"></button>
          `).join('')}
        </div>
      </div>

      <!-- KEY METRICS GRID -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs hover-card-elevate">
          <div class="flex items-center justify-between text-slate-500 mb-2">
            <span class="text-xs font-bold uppercase tracking-wider">AFI Scout Index</span>
            <span class="material-symbols-outlined text-blue-600 text-xl">verified</span>
          </div>
          <div class="flex items-baseline gap-2">
            <span class="text-3xl font-black text-slate-900">${profile.scoutIndex || 94}</span>
            <span class="text-xs font-bold text-slate-400">/ 100</span>
          </div>
          <p class="text-[11px] text-emerald-600 font-semibold mt-1">Top 2% Varsity Sprinters</p>
        </div>

        <div class="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs hover-card-elevate">
          <div class="flex items-center justify-between text-slate-500 mb-2">
            <span class="text-xs font-bold uppercase tracking-wider">State Ranking</span>
            <span class="material-symbols-outlined text-amber-500 text-xl">military_tech</span>
          </div>
          <div class="flex items-baseline gap-2">
            <span class="text-3xl font-black text-slate-900">#${profile.stateRank || 2}</span>
            <span class="text-xs font-bold text-slate-400">U-23 Men</span>
          </div>
          <p class="text-[11px] text-blue-600 font-semibold mt-1">Personal Best: ${profile.personalBest || '46.82s'}</p>
        </div>

        <div class="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs hover-card-elevate">
          <div class="flex items-center justify-between text-slate-500 mb-2">
            <span class="text-xs font-bold uppercase tracking-wider">Active Entries</span>
            <span class="material-symbols-outlined text-emerald-600 text-xl">app_registration</span>
          </div>
          <div class="flex items-baseline gap-2">
            <span class="text-3xl font-black text-slate-900">${state.athleteProfile?.registrations?.length || 4}</span>
            <span class="text-xs font-bold text-slate-400">Confirmed</span>
          </div>
          <p class="text-[11px] text-slate-500 font-semibold mt-1">Next: Oct 28 State Trials</p>
        </div>

        <div class="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs hover-card-elevate">
          <div class="flex items-center justify-between text-slate-500 mb-2">
            <span class="text-xs font-bold uppercase tracking-wider">Nearest Circuit</span>
            <span class="material-symbols-outlined text-purple-600 text-xl">location_on</span>
          </div>
          <div class="flex items-baseline gap-2">
            <span class="text-3xl font-black text-slate-900">0.8</span>
            <span class="text-xs font-bold text-slate-400">km</span>
          </div>
          <p class="text-[11px] text-purple-600 font-semibold mt-1">Kanteerava Stadium Track</p>
        </div>
      </div>

      <!-- HIGHLIGHTS SNEAK PEEK & SPORTS CATEGORIES ROW -->
      <!-- Nearby Events within 10-15 km Radius -->
      <div class="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-black text-slate-900">Nearby Events (${state.nearbyRadiusKm ? `Within ${state.nearbyRadiusKm} km` : 'All Distances'})</h2>
            <p class="text-[11px] text-slate-500">Live tournaments near ${state.userLocation?.cityName || 'your GPS location'}</p>
          </div>
          <div class="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button onclick="window.SportSphere.setNearbyRadius(10)" class="px-3 py-1 rounded-lg cursor-pointer ${(state.nearbyRadiusKm ?? 15) === 10 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">10 km</button>
            <button onclick="window.SportSphere.setNearbyRadius(15)" class="px-3 py-1 rounded-lg cursor-pointer ${(state.nearbyRadiusKm ?? 15) === 15 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">15 km</button>
            <button onclick="window.SportSphere.setNearbyRadius(0)" class="px-3 py-1 rounded-lg cursor-pointer ${state.nearbyRadiusKm === 0 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">All</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${(state.competitions || [])
            .filter((c) => !(state.nearbyRadiusKm ?? 15) || (Number(c.distanceKm) || 0) <= (state.nearbyRadiusKm ?? 15))
            .slice(0, 6)
            .map((c) => `
              <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2">
                <div>
                  <div class="flex items-center justify-between gap-1 text-[10px] font-bold">
                    <span class="text-blue-700 uppercase">${c.category}</span>
                    <span class="text-emerald-700">${c.distanceKm} km away</span>
                  </div>
                  <div class="font-bold text-slate-900 text-xs mt-1">${c.title}</div>
                  <div class="text-[11px] text-slate-500 truncate">${c.venue}${c.city ? `, ${c.city}` : ''}</div>
                </div>
                <div class="flex gap-1.5 pt-1">
                  <button onclick="window.SportSphere.openEventDetailsModal('${c.id}')" class="flex-1 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer">View Map & Details</button>
                  <button onclick="window.SportSphere.openRegistrationModal('${c.id}')" class="flex-1 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer">Register</button>
                </div>
              </div>
            `).join('') || '<p class="text-xs text-slate-400 col-span-full py-3">No events found within this radius. Switch to All to inspect farther tournaments.</p>'}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Quick Sports Category Cards -->
        <div class="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h2 class="text-base font-bold text-slate-900">Popular Sports Disciplines</h2>
              <p class="text-xs text-slate-500">Quick browse by sports category</p>
            </div>
            <button onclick="window.SportSphere.switchTab('categories')" class="text-xs font-bold text-blue-600 hover:text-blue-700">
              View All Categories →
            </button>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
            ${state.categories.slice(0, 6).map(cat => `
              <div onclick="window.SportSphere.openCategory('${cat.slug}')" class="p-3.5 rounded-2xl bg-slate-50 hover:bg-blue-50/60 border border-slate-100 hover:border-blue-200 cursor-pointer transition-all group">
                <div class="flex items-center gap-2 mb-1.5">
                  <div class="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <span class="material-symbols-outlined text-lg">${cat.icon}</span>
                  </div>
                  <span class="text-xs font-bold text-slate-900 leading-tight group-hover:text-blue-600 transition-colors">${cat.name.split(' ')[0]}</span>
                </div>
                <div class="text-[11px] text-slate-500 flex justify-between">
                  <span>${cat.activeTournaments} Events</span>
                  <span class="text-blue-600 font-semibold">Explore</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Latest Highlight Teaser -->
        ${recentHighlight ? `
          <div class="bg-gradient-to-br from-slate-900 to-blue-950 rounded-3xl p-6 text-white shadow-xl flex flex-col justify-between relative overflow-hidden">
            <div class="relative z-10 space-y-3">
              <div class="flex items-center justify-between">
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold">
                  Trending Reel
                </span>
                <span class="text-xs text-slate-400">${recentHighlight.views} Views</span>
              </div>

              <div class="flex items-center gap-3">
                <img src="${recentHighlight.author.avatar}" alt="${recentHighlight.author.name}" class="w-10 h-10 rounded-xl object-cover border border-white/20" />
                <div>
                  <h4 class="text-xs font-bold text-white">${recentHighlight.author.name}</h4>
                  <p class="text-[10px] text-slate-400">${recentHighlight.author.role}</p>
                </div>
              </div>

              <h3 class="text-sm font-bold line-clamp-2">${recentHighlight.title}</h3>
              <p class="text-xs text-slate-300 line-clamp-2">${recentHighlight.caption}</p>
            </div>

            <button onclick="window.SportSphere.switchTab('highlights')" class="relative z-10 mt-4 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all">
              <span class="material-symbols-outlined text-base">play_circle</span>
              Watch Highlights & Post Reel
            </button>
          </div>
        ` : ''}
      </div>

      <!-- UPCOMING EVENTS & SCHEDULE -->
      <!-- Nearby Events within 10-15 km Radius -->
      <div class="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-black text-slate-900">Nearby Events (${state.nearbyRadiusKm ? `Within ${state.nearbyRadiusKm} km` : 'All Distances'})</h2>
            <p class="text-[11px] text-slate-500">Live tournaments near ${state.userLocation?.cityName || 'your GPS location'}</p>
          </div>
          <div class="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button onclick="window.SportSphere.setNearbyRadius(10)" class="px-3 py-1 rounded-lg cursor-pointer ${(state.nearbyRadiusKm ?? 15) === 10 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">10 km</button>
            <button onclick="window.SportSphere.setNearbyRadius(15)" class="px-3 py-1 rounded-lg cursor-pointer ${(state.nearbyRadiusKm ?? 15) === 15 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">15 km</button>
            <button onclick="window.SportSphere.setNearbyRadius(0)" class="px-3 py-1 rounded-lg cursor-pointer ${state.nearbyRadiusKm === 0 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">All</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${(state.competitions || [])
            .filter((c) => !(state.nearbyRadiusKm ?? 15) || (Number(c.distanceKm) || 0) <= (state.nearbyRadiusKm ?? 15))
            .slice(0, 6)
            .map((c) => `
              <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2">
                <div>
                  <div class="flex items-center justify-between gap-1 text-[10px] font-bold">
                    <span class="text-blue-700 uppercase">${c.category}</span>
                    <span class="text-emerald-700">${c.distanceKm} km away</span>
                  </div>
                  <div class="font-bold text-slate-900 text-xs mt-1">${c.title}</div>
                  <div class="text-[11px] text-slate-500 truncate">${c.venue}${c.city ? `, ${c.city}` : ''}</div>
                </div>
                <div class="flex gap-1.5 pt-1">
                  <button onclick="window.SportSphere.openEventDetailsModal('${c.id}')" class="flex-1 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer">View Map & Details</button>
                  <button onclick="window.SportSphere.openRegistrationModal('${c.id}')" class="flex-1 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer">Register</button>
                </div>
              </div>
            `).join('') || '<p class="text-xs text-slate-400 col-span-full py-3">No events found within this radius. Switch to All to inspect farther tournaments.</p>'}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Upcoming Trials -->
        <div class="lg:col-span-3 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
          <div class="flex items-center justify-between mb-5">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-blue-600 text-xl">event_available</span>
              <h2 class="text-base font-bold text-slate-900">Confirmed Competition Schedule & Bibs</h2>
            </div>
            <button onclick="window.SportSphere.switchTab('calendar')" class="text-xs font-bold text-blue-600 hover:text-blue-700">
              View Calendar →
            </button>
          </div>

          <div class="space-y-4">
            ${upcoming.map(ev => {
              const parsedDate = ev.dateStr ? new Date(ev.dateStr) : null;
              const hasValidDate = parsedDate && !Number.isNaN(parsedDate.getTime());
              const monthLabel = ev.month || (hasValidDate ? parsedDate.toLocaleDateString('en-US', { month: 'short' }).toUpperCase() : 'EVT');
              const dayLabel = ev.day || (hasValidDate ? String(parsedDate.getDate()).padStart(2, '0') : '—');
              const callParts = String(ev.callTime || '').split('•').map(s => s.trim());
              const bibLabel = ev.bibNumber || (callParts[0] ? callParts[0].replace(/^Bib\s*/i, '') : 'Confirmed');
              const heatLabel = ev.heatInfo || callParts[1] || 'Official Entry';
              return `
              <div class="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200 gap-4 hover:border-blue-300 transition-all">
                <div class="flex items-center gap-4">
                  <div class="flex flex-col items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 text-white font-black shadow-sm shrink-0">
                    <span class="text-[10px] tracking-wider uppercase">${monthLabel}</span>
                    <span class="text-xl leading-none">${dayLabel}</span>
                  </div>
                  <div>
                    <h3 class="text-sm font-bold text-slate-900">${ev.title || 'Tournament Entry'}</h3>
                    <p class="text-xs text-slate-500 font-medium">${ev.venue || 'Sanctioned Arena'}</p>
                    <div class="flex items-center gap-2 mt-1 flex-wrap">
                      <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                        Bib: ${bibLabel}
                      </span>
                      <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        ${heatLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div class="flex items-center gap-2 sm:self-center">
                  <span class="text-xs text-slate-500 font-semibold">${ev.dateStr || ev.callTime || ''}</span>
                </div>
              </div>
            `;
            }).join('')}
          </div>
        </div>
      </div>

      <!-- FEATURED NEARBY COMPETITIONS -->
      <div>
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-xl font-black text-slate-900">Featured Competitions Near You</h2>
            <p class="text-xs text-slate-500">Sorted by distance from ${state.userLocation.cityName}</p>
          </div>
          <button onclick="window.SportSphere.switchTab('discover')" class="text-xs font-bold text-blue-600 hover:text-blue-700">
            View All (${state.competitions.length}) →
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          ${topComps.map(comp => renderCompetitionCard(comp)).join('')}
        </div>
      </div>
    </div>
  `;
}

function setupOverviewEvents() { }

// ==========================================
// VIEW: HIGHLIGHTS (SEPARATE SECTION)
// ==========================================
function getHighlightsHTML() {
  const highlights = state.highlights || [];

  return `
    <div class="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <!-- Highlight Header & Post Trigger -->
      <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-600 text-2xl">video_library</span>
            <h1 class="text-2xl font-black text-slate-900">Athletic Highlights & Match Reels</h1>
          </div>
          <p class="text-xs text-slate-500 mt-1">Watch verified race finishes, jump smashes, and training clips shared by varsity athletes.</p>
        </div>

        <div class="flex items-center gap-2">
          <button onclick="window.SportSphere.openModal('cloudinarySettings')" class="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-colors cursor-pointer" title="Configure Cloudinary Account">
            <span class="material-symbols-outlined text-base text-blue-600">cloud</span>
            <span>Cloudinary Config</span>
          </button>
          <button onclick="window.SportSphere.openModal('postHighlight')" class="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md hover:shadow-lg transition-transform hover:scale-105 cursor-pointer">
            <span class="material-symbols-outlined text-base">add_circle</span>
            <span>Post New Highlight</span>
          </button>
        </div>
      </div>

      <!-- Highlights Feed -->
      <div class="space-y-6">
        ${highlights.map(hl => `
          <div class="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden hover-card-elevate">
            <!-- Author Header (Clickable to open Athlete Profile) -->
            <div class="p-5 flex items-center justify-between border-b border-slate-100">
              <button type="button" onclick="window.SportSphere.viewAuthorProfile('${hl.id}')" class="flex items-center gap-3 text-left group cursor-pointer" title="View ${hl.author.name}'s Profile">
                <img src="${hl.author.avatar}" alt="${hl.author.name}" class="w-12 h-12 rounded-2xl object-cover border-2 border-emerald-500 shadow-xs group-hover:scale-105 transition-transform" />
                <div>
                  <div class="flex items-center gap-1.5">
                    <h3 class="text-sm font-bold text-slate-900 group-hover:text-blue-600 group-hover:underline transition-colors">${hl.author.name}</h3>
                    ${hl.author.verified ? `<span class="material-symbols-outlined text-blue-600 text-base" title="Verified Athlete">verified</span>` : ''}
                    <span class="text-xs text-slate-400 font-medium">${hl.author.handle}</span>
                  </div>
                  <div class="flex items-center gap-2 mt-0.5">
                    <span class="text-xs text-emerald-600 font-semibold">${hl.author.role}</span>
                    <span class="text-slate-300">•</span>
                    <span class="text-[11px] text-slate-400">${hl.timestamp}</span>
                    <span class="text-[10px] font-bold text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity ml-1">View Profile →</span>
                  </div>
                </div>
              </button>

              <span class="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                ${hl.sport}
              </span>
            </div>

            <!-- Content Title & Caption -->
            <div class="px-5 pt-4 pb-2 space-y-2">
              <h2 class="text-base font-bold text-slate-900">${hl.title}</h2>
              <p class="text-xs text-slate-600 leading-relaxed">${hl.caption}</p>
            </div>

            <!-- Media Banner (Video/Image showcase) -->
            ${(hl.mediaType === 'video' || (hl.mediaType !== 'image' && (/\.(mp4|webm)(\?|$)/i.test(hl.mediaUrl || '') || (hl.mediaUrl || '').includes('/video/upload/')))) ? `
              <div class="relative bg-slate-950 max-h-[460px] overflow-hidden flex items-center justify-center">
                <video src="${hl.mediaUrl}" controls preload="metadata" playsinline class="w-full max-h-[460px] object-contain bg-black"></video>
                <div class="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
                  <span class="px-2.5 py-1 rounded-xl bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-bold border border-white/20">
                    ⚡ ${hl.stats?.timing || 'Video Highlight'}
                  </span>
                  ${hl.duration ? `<span class="px-2.5 py-1 rounded-xl bg-slate-900/80 backdrop-blur-md text-slate-200 text-[11px] font-mono border border-white/20">${hl.duration}s</span>` : ''}
                </div>
              </div>
            ` : `
              <div class="relative bg-slate-900 max-h-[460px] overflow-hidden flex items-center justify-center group cursor-pointer" onclick="window.SportSphere.playHighlightMedia('${hl.id}')">
                <img src="${hl.mediaUrl}" alt="${hl.title}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-102" />
                <div class="absolute bottom-4 left-4 flex flex-wrap items-center gap-2">
                  <span class="px-3 py-1 rounded-xl bg-slate-900/80 backdrop-blur-md text-white text-xs font-bold border border-white/20">
                    ⚡ ${hl.stats?.timing || 'Photo Highlight'}
                  </span>
                  <span class="px-3 py-1 rounded-xl bg-slate-900/80 backdrop-blur-md text-slate-300 text-xs font-medium border border-white/20">
                    ${hl.stats?.splitTime || 'Verified Media'}
                  </span>
                </div>
              </div>
            `}

            <!-- Engagement & Actions Bar -->
            <div class="p-4 px-5 flex items-center justify-between border-t border-slate-100 text-xs text-slate-500">
              <div class="flex items-center gap-6">
                <!-- Like Button -->
                <button onclick="window.SportSphere.likeHighlight('${hl.id}')" class="flex items-center gap-1.5 font-bold hover:text-red-500 transition-colors ${hl.hasLiked ? 'text-red-500' : 'text-slate-600'}">
                  <span class="material-symbols-outlined text-xl ${hl.hasLiked ? 'material-symbols-fill' : ''}">favorite</span>
                  <span>${hl.likes}</span>
                </button>

                <!-- Comment Button -->
                <button onclick="window.SportSphere.openHighlightComments('${hl.id}')" class="flex items-center gap-1.5 font-bold text-slate-600 hover:text-blue-600 transition-colors">
                  <span class="material-symbols-outlined text-xl">chat_bubble</span>
                  <span>${hl.commentsCount}</span>
                </button>

                <!-- Share Button -->
                <button onclick="window.SportSphere.shareHighlight('${hl.id}')" class="flex items-center gap-1.5 font-bold text-slate-600 hover:text-emerald-600 transition-colors">
                  <span class="material-symbols-outlined text-xl">share</span>
                  <span>${hl.shares}</span>
                </button>
              </div>

              <div class="text-[11px] font-semibold text-slate-400">
                ${hl.views} total views
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function setupHighlightsEvents() { }

// ==========================================
// VIEW: PROFILE (SEPARATE LINKEDIN-STYLE SECTION)
// ==========================================
const ATHLETE_LEVELS = [
  { id: 'Local Sports', label: 'Local Sports', short: 'Local Sports', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200', activeClass: 'bg-rose-600 text-white border-rose-600' },
  { id: 'College', label: 'College Level', short: 'College', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { id: 'University', label: 'University Level', short: 'University', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200', activeClass: 'bg-sky-600 text-white border-sky-600' },
  { id: 'State', label: 'State Level', short: 'State', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200', activeClass: 'bg-amber-600 text-white border-amber-600' },
  { id: 'National', label: 'National Level', short: 'National', badgeClass: 'bg-violet-50 text-violet-700 border-violet-200', activeClass: 'bg-violet-600 text-white border-violet-600' },
];

function inferRecordLevel(item) {
  const explicit = String(item?.level || item?.tier || item?.circuitTier || '').trim();
  if (explicit.toLowerCase() === 'local' || explicit.toLowerCase() === 'local sports') return 'Local Sports';
  const matched = ATHLETE_LEVELS.find((lvl) => lvl.id.toLowerCase() === explicit.toLowerCase());
  if (matched) return matched.id;

  const text = [
    item?.title,
    item?.role,
    item?.organization,
    item?.category,
    item?.event,
    item?.description,
    item?.docType,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (/\b(national|nationals|khelo india|all-india|all india|federation cup|sai)\b/.test(text)) return 'National';
  if (/\b(state|state-level|karnataka|maharashtra|delhi state|inter-district)\b/.test(text)) return 'State';
  if (/\b(university|aiu|inter-university|varsity|intercollegiate|inter-collegiate)\b/.test(text)) return 'University';
  if (/\b(local|community|club|inter-club|interclub|neighborhood|town|ward|municipal|city open)\b/.test(text)) return 'Local Sports';
  return 'College';
}

export function setProfileLevel(level) {
  state.profileLevel = level || 'All';
  renderActiveTab();
}

function getProfileHTML() {
  const activeData = state.publicCvMode && state.publicCvData ? state.publicCvData : state.athleteProfile;
  const profile = activeData?.profile || {};
  const allExperiences = activeData?.experience || [];
  const educations = activeData?.education || [];
  const skills = activeData?.skills || [];
  const recommendations = activeData?.recommendations || [];
  const allAchievements = activeData?.achievements || [];
  const allSharedDocs = activeData?.sharedDocs || [];

  const activeLevel = state.profileLevel || 'All';
  const filterByLevel = (items) =>
    activeLevel === 'All' ? items : items.filter((item) => inferRecordLevel(item) === activeLevel);

  const experiences = filterByLevel(allExperiences);
  const achievements = filterByLevel(allAchievements);
  const sharedDocs = filterByLevel(allSharedDocs);

  const levelCounts = ATHLETE_LEVELS.reduce((acc, lvl) => {
    acc[lvl.id] =
      allExperiences.filter((i) => inferRecordLevel(i) === lvl.id).length +
      allAchievements.filter((i) => inferRecordLevel(i) === lvl.id).length +
      allSharedDocs.filter((i) => inferRecordLevel(i) === lvl.id).length;
    return acc;
  }, {});

  return `
    <div class="space-y-6 animate-fade-in max-w-5xl mx-auto">
      ${state.publicCvMode ? `
        <div class="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3 text-xs text-blue-900">
          <div class="flex items-center gap-2 font-bold">
            <span class="material-symbols-outlined text-blue-600">public</span>
            <span>Viewing Public Athlete Profile (@${(profile.handle || 'athlete').replace(/^@/, '')}) — Read-Only</span>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="window.SportSphere.exitPublicCv('highlights')" class="px-3.5 py-1.5 rounded-xl bg-white border border-blue-200 text-blue-700 font-bold hover:bg-blue-100 cursor-pointer">
              ← Back to Highlights
            </button>
            <button onclick="window.SportSphere.exitPublicCv('overview')" class="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 cursor-pointer">
              My Dashboard
            </button>
          </div>
        </div>
      ` : ''}
      
      <!-- TOP PROFILE HERO CARD (LINKEDIN STYLE) -->
      <div class="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden relative">
        <!-- Banner Image -->
        <div class="h-48 sm:h-64 bg-cover bg-center relative" style="background-image: url('${profile.banner || 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1600&q=80'}');">
          <div class="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent"></div>
          
          ${!state.publicCvMode ? `
            <button onclick="window.SportSphere.openModal('editProfile')" class="absolute top-4 right-4 px-3 py-1.5 rounded-full bg-black/50 hover:bg-black/70 text-white shadow-md backdrop-blur-md flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors" title="Change Cover Banner & Profile">
              <span class="material-symbols-outlined text-sm">photo_camera</span>
              <span class="hidden sm:inline text-[11px]">Edit Banner</span>
            </button>
          ` : ''}
        </div>

        <!-- Profile Content -->
        <div class="px-6 sm:px-8 pb-8 pt-0 relative">
          <!-- Avatar & Status -->
          <div class="flex flex-col sm:flex-row sm:items-end justify-between -mt-16 sm:-mt-20 gap-4 mb-4">
            <div class="relative inline-block">
              <img src="${profile.avatar}" alt="${profile.name}" class="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl object-cover border-4 border-white shadow-xl" />
              <span class="absolute bottom-2 right-2 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white shadow-xs" title="Active on circuit"></span>
            </div>

            <!-- Top Actions: Edit Profile, Share CV & PDF -->
            <div class="flex flex-wrap items-center gap-2.5">
              ${!state.publicCvMode ? `
                <button onclick="window.SportSphere.openModal('editProfile')" class="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-all cursor-pointer">
                  <span class="material-symbols-outlined text-base">edit</span>
                  Edit Profile
                </button>
              ` : `
                <button onclick="window.SportSphere.toggleFollowUser('${state.publicCvData?.userId || profile.handle || profile.name}', '${String(profile.name || '').replace(/'/g, "\\'")}', 'athlete')" class="flex items-center gap-2 px-4 py-2.5 rounded-xl ${(state.follows || []).some((f) => f.followerUid === (fbAuth?.currentUser?.uid || '') && f.targetUid === (state.publicCvData?.userId || profile.handle || profile.name)) ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-900 hover:bg-slate-800 text-white'} text-xs font-bold shadow-sm transition-all cursor-pointer">
                  <span class="material-symbols-outlined text-base">${(state.follows || []).some((f) => f.followerUid === (fbAuth?.currentUser?.uid || '') && f.targetUid === (state.publicCvData?.userId || profile.handle || profile.name)) ? 'check' : 'person_add'}</span>
                  ${(state.follows || []).some((f) => f.followerUid === (fbAuth?.currentUser?.uid || '') && f.targetUid === (state.publicCvData?.userId || profile.handle || profile.name)) ? 'Following' : 'Follow Athlete'}
                </button>
                <button onclick="window.SportSphere.openReportModal('${state.publicCvData?.userId || 'athlete'}', '${String(profile.name || '').replace(/'/g, "\\'")}', 'athlete')" class="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-all cursor-pointer">
                  <span class="material-symbols-outlined text-base">flag</span>
                  Report Athlete
                </button>
              `}
              <button onclick="window.SportSphere.shareProfileCV()" class="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition-all">
                <span class="material-symbols-outlined text-base">share</span>
                Share Sports CV
              </button>
              <button onclick="window.print()" class="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200 transition-all">
                <span class="material-symbols-outlined text-base">download</span>
                Download Resume (PDF)
              </button>
              <button onclick="window.SportSphere.openModal('athleteCv')" class="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-all" title="View Full Dossier">
                <span class="material-symbols-outlined text-base">more_horiz</span>
              </button>
            </div>
          </div>

          <!-- Name, Headline & Location -->
          <div class="space-y-2">
            <div class="flex items-center gap-2 flex-wrap">
              <h1 class="text-2xl sm:text-3xl font-black text-slate-900">${profile.name}</h1>
              <span class="material-symbols-outlined text-blue-600 text-xl" title="AFI Verified Athlete">verified</span>
              <span class="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">He/Him</span>
            </div>

            <p class="text-sm font-semibold text-slate-700 leading-snug max-w-3xl">
              ${profile.headline}
            </p>

            <div class="flex flex-wrap items-center gap-3 pt-1 font-bold text-xs">
              <span class="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                ${(state.follows || []).filter((f) => f.targetUid === (state.publicCvMode ? (state.publicCvData?.userId || profile.handle || profile.name) : (fbAuth?.currentUser?.uid || profile.handle || profile.name))).length} Followers
              </span>
              <span class="px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                ${(state.follows || []).filter((f) => f.followerUid === (state.publicCvMode ? (state.publicCvData?.userId || profile.handle || profile.name) : (fbAuth?.currentUser?.uid || profile.handle || profile.name))).length} Following
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1 font-medium">
              <span class="flex items-center gap-1">
                <span class="material-symbols-outlined text-sm text-slate-400">school</span>
                ${profile.institution}
              </span>
              <span class="flex items-center gap-1">
                <span class="material-symbols-outlined text-sm text-slate-400">location_on</span>
                ${profile.location}
              </span>
              <span class="text-blue-600 font-bold hover:underline cursor-pointer" onclick="window.SportSphere.showToast('Sports network connections: 840+')">
                ${profile.connectionsCount}
              </span>
            </div>
          </div>

          <!-- "Open To Scouting" Badge (LinkedIn Open to Work style) -->
          <div class="mt-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1">
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wider">
                  Open to Scouting & Trials
                </span>
                <span class="text-xs font-bold text-slate-900">National Pro & University Circuits</span>
              </div>
              <p class="text-xs text-slate-600 font-medium">
                Roles: ${(profile.scoutingRoles || []).join(' • ')}
              </p>
            </div>

            <button onclick="window.SportSphere.showToast('Recruitment inquiry channel opened!')" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm self-start sm:self-auto shrink-0">
              Scout Athlete
            </button>
          </div>

          <!-- Key Athletic Stats Bar -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-100 text-xs">
            <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span class="text-slate-400 text-[10px] font-bold uppercase">Personal Best</span>
              <div class="text-lg font-black text-blue-600 font-mono mt-0.5">${profile.personalBest}</div>
              <span class="text-[10px] text-slate-500">400m Flat Timing</span>
            </div>

            <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span class="text-slate-400 text-[10px] font-bold uppercase">Scout Index</span>
              <div class="text-lg font-black text-emerald-600 font-mono mt-0.5">${profile.scoutIndex}/100</div>
              <span class="text-[10px] text-slate-500">Top 2% Varsity Sprinters</span>
            </div>

            <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span class="text-slate-400 text-[10px] font-bold uppercase">Reaction Time</span>
              <div class="text-lg font-black text-slate-900 font-mono mt-0.5">${profile.reactionTime}</div>
              <span class="text-[10px] text-slate-500">Block Clearance Speed</span>
            </div>

            <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span class="text-slate-400 text-[10px] font-bold uppercase">Medals Record</span>
              <div class="text-lg font-black text-amber-500 font-mono mt-0.5">${achievements.length} Verified</div>
              <span class="text-[10px] text-slate-500">AIU & State Accreditations</span>
            </div>
          </div>

        </div>
      </div>

      <!-- LEVEL-WISE SEPARATION (COLLEGE / UNIVERSITY / STATE / NATIONAL) -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-black text-slate-900">Level-Wise Career &amp; Credentials</h2>
            <p class="text-xs text-slate-500">Filter your athletic positions, medals, and certificates across Local Sports, College, University, State, and National tiers.</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button onclick="window.SportSphere.setProfileLevel('All')" class="px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${activeLevel === 'All' ? 'bg-slate-900 text-white border-slate-900 shadow-xs' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}">
              All Levels (${allExperiences.length + allAchievements.length + allSharedDocs.length})
            </button>
            ${ATHLETE_LEVELS.map((lvl) => `
              <button onclick="window.SportSphere.setProfileLevel('${lvl.id}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${activeLevel === lvl.id ? `${lvl.activeClass} shadow-xs` : `${lvl.badgeClass} hover:opacity-90`}">
                ${lvl.short} (${levelCounts[lvl.id] || 0})
              </button>
            `).join('')}
          </div>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
          ${ATHLETE_LEVELS.map((lvl) => {
            const expCount = allExperiences.filter((i) => inferRecordLevel(i) === lvl.id).length;
            const achCount = allAchievements.filter((i) => inferRecordLevel(i) === lvl.id).length;
            const docCount = allSharedDocs.filter((i) => inferRecordLevel(i) === lvl.id).length;
            const isSelected = activeLevel === lvl.id;
            return `
              <button type="button" onclick="window.SportSphere.setProfileLevel('${isSelected ? 'All' : lvl.id}')" class="text-left p-4 rounded-2xl border transition-all cursor-pointer ${isSelected ? `${lvl.badgeClass} ring-2 ring-offset-1` : 'bg-slate-50 border-slate-200/80 hover:bg-white'}">
                <div class="flex items-center justify-between gap-2 mb-1.5">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${lvl.badgeClass}">${lvl.short}</span>
                  <span class="text-xs font-black text-slate-900">${expCount + achCount + docCount}</span>
                </div>
                <div class="text-xs font-bold text-slate-900">${lvl.label}</div>
                <div class="text-[11px] text-slate-500 mt-1">${expCount} Roles • ${achCount} Medals • ${docCount} Docs</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <!-- ABOUT SECTION -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-black text-slate-900">About & Athletic Summary</h2>
          <button onclick="window.SportSphere.openModal('editAbout')" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all cursor-pointer border border-blue-200 shadow-2xs" title="Edit About Summary">
            <span class="material-symbols-outlined text-base">edit</span>
            <span>Edit Summary</span>
          </button>
        </div>
        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
          ${profile.bio}
        </p>
      </div>

      <!-- SHARED CV, RESUME & CERTIFICATES SECTION (Visible to all visitors) -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-lg font-black text-slate-900">Shared Sports CV, Resume & Certificates</h2>
            <p class="text-xs text-slate-500">Publicly viewable by coaches, scouts, and fellow athletes visiting this profile.</p>
          </div>
          ${!state.publicCvMode ? `
            <button onclick="window.SportSphere.openShareDocumentModal()" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer">
              <span class="material-symbols-outlined text-base">upload_file</span>
              <span>Share CV / Resume</span>
            </button>
          ` : ''}
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${sharedDocs.map((d) => {
            const docLevel = inferRecordLevel(d);
            const docLvlMeta = ATHLETE_LEVELS.find((l) => l.id === docLevel) || ATHLETE_LEVELS[0];
            return `
            <div class="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
              <div class="space-y-1 min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-100 text-blue-700">${d.docType || 'Resume'}</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${docLvlMeta.badgeClass}">${docLevel}</span>
                </div>
                <div class="font-bold text-slate-900 text-sm truncate">${d.title}</div>
                <div class="text-[11px] text-slate-400">Shared ${d.uploadedAt || 'Recently'}</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${d.url ? `<a href="${d.url}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-50">View / Open</a>` : ''}
                ${!state.publicCvMode ? `<button onclick="window.SportSphere.removeSharedDoc('${d.id}')" class="px-2 py-1.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100 cursor-pointer">Remove</button>` : ''}
              </div>
            </div>
          `;
          }).join('') || `
            <div class="col-span-full text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
              ${state.publicCvMode ? 'No external CV or resume links shared for this level yet.' : 'No CV or certificate shared for this level yet. Click "Share CV / Resume" to attach one.'}
            </div>
          `}
        </div>
      </div>

      <!-- ATHLETIC CAREER & EXPERIENCE -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <h2 class="text-lg font-black text-slate-900">Athletic Career & Leadership Experience</h2>
            <span class="text-xs text-blue-600 font-bold">(${experiences.length} Positions)</span>
          </div>
          <button onclick="window.SportSphere.openModal('addExperience')" class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all cursor-pointer border border-blue-200 shadow-2xs">
            <span class="material-symbols-outlined text-base">add</span>
            Add Position
          </button>
        </div>

        <div class="space-y-4">
          ${experiences.length === 0 ? `
            <div class="p-6 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
              <span class="material-symbols-outlined text-3xl mb-1">sports_score</span>
              <p class="text-xs font-semibold">No career positions added yet. Click "Add Position" above to add your team leadership or club history.</p>
            </div>
          ` : experiences.map((exp, idx) => {
            const expLevel = inferRecordLevel(exp);
            const expLvlMeta = ATHLETE_LEVELS.find((l) => l.id === expLevel) || ATHLETE_LEVELS[0];
            return `
            <div class="flex gap-4 p-3.5 rounded-2xl hover:bg-slate-50 transition-colors group relative border border-transparent hover:border-slate-100">
              <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                <span class="material-symbols-outlined text-2xl">sports_score</span>
              </div>
              <div class="space-y-1 flex-1 min-w-0">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2 flex-wrap">
                    <h3 class="text-sm font-bold text-slate-900">${exp.role}</h3>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${expLvlMeta.badgeClass}">${expLevel}</span>
                  </div>
                  <div class="flex items-center gap-1">
                    <button onclick="window.SportSphere.openModal('editExperience', '${exp.id || idx}')" class="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 hover:text-blue-600 transition-colors cursor-pointer" title="Edit Position">
                      <span class="material-symbols-outlined text-base">edit</span>
                    </button>
                    <button onclick="window.SportSphere.deleteExperience('${exp.id || idx}')" class="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors cursor-pointer" title="Delete Position">
                      <span class="material-symbols-outlined text-base">delete</span>
                    </button>
                  </div>
                </div>
                <p class="text-xs font-semibold text-slate-700">${exp.organization}</p>
                <p class="text-[11px] text-slate-400 font-medium">${exp.duration} • ${exp.location}</p>
                <p class="text-xs text-slate-600 pt-1 leading-relaxed">${exp.description}</p>
              </div>
            </div>
          `;
          }).join('')}
        </div>
      </div>

      <!-- EDUCATION SECTION -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <h2 class="text-lg font-black text-slate-900">Education & Academic Record</h2>
            <span class="text-xs text-indigo-600 font-bold">(${educations.length} Degrees)</span>
          </div>
          <button onclick="window.SportSphere.openModal('addEducation')" class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-all cursor-pointer border border-indigo-200 shadow-2xs">
            <span class="material-symbols-outlined text-base">add</span>
            Add Education
          </button>
        </div>

        <div class="space-y-4">
          ${educations.length === 0 ? `
            <div class="p-6 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
              <span class="material-symbols-outlined text-3xl mb-1">school</span>
              <p class="text-xs font-semibold">No academic degrees added yet. Click "Add Education" above.</p>
            </div>
          ` : educations.map((edu, idx) => `
            <div class="flex gap-4 p-3.5 rounded-2xl hover:bg-slate-50 transition-colors group relative border border-transparent hover:border-slate-100">
              <div class="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
                <span class="material-symbols-outlined text-2xl">school</span>
              </div>
              <div class="space-y-1 flex-1 min-w-0">
                <div class="flex items-start justify-between gap-2">
                  <h3 class="text-sm font-bold text-slate-900">${edu.degree}</h3>
                  <div class="flex items-center gap-1">
                    <button onclick="window.SportSphere.openModal('editEducation', '${edu.id || idx}')" class="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer" title="Edit Education">
                      <span class="material-symbols-outlined text-base">edit</span>
                    </button>
                    <button onclick="window.SportSphere.deleteEducation('${edu.id || idx}')" class="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors cursor-pointer" title="Delete Education">
                      <span class="material-symbols-outlined text-base">delete</span>
                    </button>
                  </div>
                </div>
                <p class="text-xs font-semibold text-slate-700">${edu.institution}</p>
                <p class="text-[11px] text-slate-400 font-medium">${edu.duration} • ${edu.grade}</p>
                <p class="text-xs text-slate-600 pt-1 leading-relaxed">${edu.activities || edu.description || ''}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- SKILLS & ENDORSEMENTS -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-black text-slate-900">Athletic Skills & Coach Endorsements</h2>
          <span class="text-xs text-slate-400 font-semibold">${skills.length} Certified Attributes</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${skills.map((sk, idx) => `
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
              <div>
                <h4 class="text-xs font-bold text-slate-900">${sk.name}</h4>
                <p class="text-[10px] text-emerald-600 font-bold mt-0.5">${sk.endorsements} endorsements</p>
              </div>

              <button onclick="window.SportSphere.endorseSkill(${idx})" class="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-600 hover:text-white border border-slate-200 text-slate-700 text-xs font-bold shadow-2xs transition-all active:scale-95">
                + Endorse
              </button>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- RECOMMENDATIONS SECTION -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
        <h2 class="text-lg font-black text-slate-900">Coach & Athletic Faculty Recommendations</h2>

        <div class="space-y-6 divide-y divide-slate-100">
          ${recommendations.map(rec => `
            <div class="pt-6 first:pt-0 space-y-3">
              <div class="flex items-center gap-3">
                <img src="${rec.avatar}" alt="${rec.author}" class="w-12 h-12 rounded-2xl object-cover border border-slate-200" />
                <div>
                  <h3 class="text-xs font-bold text-slate-900">${rec.author}</h3>
                  <p class="text-[11px] text-blue-600 font-semibold">${rec.role}</p>
                  <p class="text-[10px] text-slate-400">${rec.relation}</p>
                </div>
              </div>
              <p class="text-xs text-slate-600 italic leading-relaxed pl-4 border-l-2 border-blue-500">
                "${rec.text}"
              </p>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- ATHLETE PUBLISHED HIGHLIGHTS -->
      ${(() => {
        const targetUid = activeData?.userId || '';
        const targetName = (profile.name || '').toLowerCase();
        const authorHighlights = (state.highlights || []).filter(
          (h) =>
            (targetUid && h.userId && h.userId === targetUid) ||
            (targetName && (h.author?.name || '').toLowerCase() === targetName)
        );
        if (authorHighlights.length === 0) return '';
        return `
          <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-lg font-bold text-slate-900">Published Highlights (${authorHighlights.length})</h2>
              <span class="text-xs font-semibold text-emerald-600">Cloudinary Verified</span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              ${authorHighlights
                .map(
                  (hl) => `
                  <div class="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                    <div class="aspect-video bg-black flex items-center justify-center">
                      ${
                        hl.mediaType === 'video' ||
                        /\.(mp4|webm)(\?|$)/i.test(hl.mediaUrl || '') ||
                        (hl.mediaUrl || '').includes('/video/upload/')
                          ? `<video src="${hl.mediaUrl}" controls preload="metadata" playsinline class="w-full h-full object-contain"></video>`
                          : `<img src="${hl.mediaUrl}" alt="${hl.title}" class="w-full h-full object-cover cursor-pointer" onclick="window.SportSphere.playHighlightMedia('${hl.id}')" />`
                      }
                    </div>
                    <div class="p-3.5 space-y-1">
                      <div class="flex items-center justify-between text-[11px]">
                        <span class="font-bold text-blue-600 uppercase">${hl.sport}</span>
                        <span class="text-slate-400">${hl.timestamp}</span>
                      </div>
                      <p class="text-xs font-bold text-slate-900 line-clamp-2">${hl.caption}</p>
                    </div>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        `;
      })()}

    </div>
  `;
}

function setupProfileEvents() { }

// ==========================================
// VIEW: CATEGORIES (SEPARATE DEDICATED SECTION)
// ==========================================
function getCategoriesHTML() {
  const categories = state.categories || [];

  return `
    <div class="space-y-6 animate-fade-in">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-blue-600 text-2xl">category</span>
            <h1 class="text-2xl font-black text-slate-900">Sports Categories & Disciplines</h1>
          </div>
          <p class="text-xs text-slate-500 mt-1">Browse university championships, state trials, and club meets by athletic discipline.</p>
        </div>

        <button onclick="window.SportSphere.switchTab('discover')" class="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm hover:bg-blue-700">
          Explore All Competitions
        </button>
      </div>

      <!-- Categories Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        ${categories.map(cat => `
          <div class="bg-white rounded-3xl border border-slate-200 shadow-xs hover-card-elevate overflow-hidden flex flex-col justify-between">
            <div>
              <div class="relative h-44 overflow-hidden bg-slate-900">
                <img src="${cat.image}" alt="${cat.name}" class="w-full h-full object-cover transition-transform duration-500 hover:scale-105" />
                <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/40 to-transparent"></div>

                <div class="absolute top-4 left-4 w-10 h-10 rounded-2xl bg-blue-600/90 backdrop-blur-md text-white flex items-center justify-center shadow-lg">
                  <span class="material-symbols-outlined text-xl">${cat.icon}</span>
                </div>

                <div class="absolute bottom-4 left-4 right-4 text-white">
                  <h2 class="text-lg font-black tracking-tight">${cat.name}</h2>
                  <p class="text-xs text-slate-300 font-medium">${cat.tagline}</p>
                </div>
              </div>

              <div class="p-6 space-y-4">
                <div class="grid grid-cols-2 gap-2 text-xs py-2 border-b border-slate-100">
                  <div>
                    <span class="text-[10px] text-slate-400 font-bold uppercase block">Active Tournaments</span>
                    <span class="text-base font-black text-blue-600">${cat.activeTournaments} Events</span>
                  </div>
                  <div>
                    <span class="text-[10px] text-slate-400 font-bold uppercase block">Registered Athletes</span>
                    <span class="text-base font-black text-slate-900">${cat.registeredAthletes}+</span>
                  </div>
                </div>

                <div>
                  <span class="text-[10px] text-slate-400 font-bold uppercase block mb-1.5">Top Venues</span>
                  <p class="text-xs text-slate-700 font-semibold flex items-center gap-1">
                    <span class="material-symbols-outlined text-sm text-blue-600">location_on</span>
                    ${cat.topVenue}
                  </p>
                </div>

                <div>
                  <span class="text-[10px] text-slate-400 font-bold uppercase block mb-1.5">Key Events</span>
                  <div class="flex flex-wrap gap-1.5">
                    ${(cat.popularEvents || []).map(ev => `
                      <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium">
                        ${ev}
                      </span>
                    `).join('')}
                  </div>
                </div>
              </div>
            </div>

            <div class="p-6 pt-0">
              <button onclick="window.SportSphere.openCategory('${cat.slug}')" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2">
                <span>Browse ${cat.slug} Tournaments</span>
                <span class="material-symbols-outlined text-base">arrow_forward</span>
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function setupCategoriesEvents() { }

// Category click handler
export function openCategory(categorySlug) {
  state.selectedCategory = categorySlug;
  switchTab('discover');
  showToast(`Filtered tournaments for ${categorySlug}`, 'info');
}

// Endorse skill interaction
export function endorseSkill(idx) {
  if (state.athleteProfile?.skills?.[idx]) {
    state.athleteProfile.skills[idx].endorsements += 1;
    showToast(`You endorsed "${state.athleteProfile.skills[idx].name}"!`, 'info');
    renderActiveTab();
  }
}

// Share profile CV
export async function shareProfileCV() {
  await syncProfileCvToBackend();
  const handle = (state.athleteProfile?.profile?.handle || 'student_athlete').replace(/^@/, '');
  const profileUrl = `${window.location.origin}/?cv=${encodeURIComponent(handle)}`;
  try {
    await navigator.clipboard?.writeText(profileUrl);
  } catch {}
  showToast(`Public Athlete CV link copied! Anyone can open: ${profileUrl}`, 'info');
}

export function exitPublicCv(nextTab = 'overview') {
  state.publicCvMode = false;
  state.publicCvData = null;
  try {
    window.history.replaceState({}, '', window.location.pathname);
  } catch {}
  switchTab(nextTab);
}

export async function openAthleteFromSearch(targetUidOrName) {
  const found = (state.athletesDirectory || []).find(
    (a) => a.uid === targetUidOrName || a.name.toLowerCase() === String(targetUidOrName).toLowerCase()
  );
  let firestoreUserCv = null;
  if (found?.uid && fbDb) {
    try {
      const uSnap = await getDoc(doc(fbDb, 'users', found.uid));
      if (uSnap.exists()) firestoreUserCv = uSnap.data();
    } catch {}
  }
  const name = found?.name || firestoreUserCv?.profile?.name || firestoreUserCv?.displayName || 'SportSync Athlete';
  const sport = found?.sport || firestoreUserCv?.sport || 'Athletics';
  if (firestoreUserCv) {
    state.publicCvMode = true;
    state.publicCvData = {
      ...firestoreUserCv,
      sharedDocs: firestoreUserCv?.sharedDocs || [],
      userId: found?.uid || firestoreUserCv.userId || '',
    };
  } else {
    state.publicCvMode = true;
    state.publicCvData = {
      userId: found?.uid || '',
      profile: {
        name,
        handle: found?.handle || name.toLowerCase().replace(/[^a-z0-9]/g, ''),
        headline: found?.headline || `${sport} Competitor • Verified SportSync Athlete`,
        institution: found?.institution || 'Varsity Sports Hub',
        location: found?.location || 'Regional Hub',
        avatar: found?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=2563eb&color=fff&size=150`,
        connectionsCount: 'Verified Member',
        scoutingRoles: [sport, 'Collegiate Circuits'],
      },
      sharedDocs: [],
      stats: { speedScore: '92', endurance: '88', agility: '90', verticalJump: '32"' },
      achievements: [],
      registrations: [],
      upcomingEvents: [],
    };
  }
  switchTab('profile');
}

export async function viewAuthorProfile(hlId) {
  const hl = (state.highlights || []).find((h) => h.id === hlId);
  if (!hl) return;

  const isOwn =
    (hl.userId && fbAuth?.currentUser?.uid && hl.userId === fbAuth.currentUser.uid) ||
    ((hl.author?.name || '').toLowerCase() === (state.athleteProfile?.profile?.name || '').toLowerCase() &&
      !hl.userId);

  if (isOwn) {
    exitPublicCv('profile');
    return;
  }

  const handle = (hl.author?.handle || '').replace(/^@/, '');
  let firestoreUserCv = null;
  if (hl.userId && fbDb) {
    try {
      const uSnap = await getDoc(doc(fbDb, 'users', hl.userId));
      if (uSnap.exists()) firestoreUserCv = uSnap.data();
    } catch {}
  }

  const res = await SportSphereAPI.getAthleteCv({
    uid: hl.userId || '',
    handle,
    name: hl.author?.name || '',
  });

  if (firestoreUserCv || (res.found && res.cv)) {
    const mergedCv = { ...(res.cv || {}), ...(firestoreUserCv || {}) };
    state.publicCvMode = true;
    state.publicCvData = {
      ...mergedCv,
      sharedDocs: firestoreUserCv?.sharedDocs || res.cv?.sharedDocs || [],
      userId: mergedCv.userId || hl.userId || '',
    };
  } else {
    state.publicCvMode = true;
    state.publicCvData = {
      userId: hl.userId || '',
      profile: {
        name: hl.author?.name || 'SportSync Athlete',
        handle: handle || 'athlete',
        headline: `${hl.sport || 'Athletics'} Competitor • Verified SportSync Athlete`,
        institution: 'Varsity Sports Hub',
        location: 'Regional Hub',
        avatar: hl.author?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(hl.author?.name || 'Athlete')}&background=2563eb&color=fff&size=150`,
        connectionsCount: 'Verified Member',
        scoutingRoles: [hl.sport || 'Athletics', 'Collegiate Circuits'],
        bio: `Verified SportSync athlete sharing ${hl.sport || 'athletic'} highlights and verified trial performances.`,
        about: `Verified SportSync athlete sharing ${hl.sport || 'athletic'} highlights and verified trial performances.`,
      },
      experience: [],
      education: [],
      skills: [hl.sport || 'Athletics', 'Verified Highlights'],
      recommendations: [],
      achievements: [],
    };
  }

  switchTab('profile');
}

function syncProfileCvToBackend() {
  if (!state.athleteProfile) return Promise.resolve();
  const uid = fbAuth?.currentUser?.uid || '';
  if (uid && fbDb) {
    setDoc(
      doc(fbDb, 'users', uid),
      {
        uid,
        role: 'athlete',
        name: state.athleteProfile.profile?.name || '',
        profile: state.athleteProfile.profile,
        skills: state.athleteProfile.skills || [],
        achievements: state.athleteProfile.achievements || [],
        sharedDocs: state.athleteProfile.sharedDocs || [],
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
  }
  return SportSphereAPI.saveAthleteCv({
    userId: uid,
    email: state.athleteProfile.profile?.email || fbAuth?.currentUser?.email || '',
    profile: state.athleteProfile.profile,
    experience: state.athleteProfile.experience || [],
    education: state.athleteProfile.education || [],
    skills: state.athleteProfile.skills || [],
    recommendations: state.athleteProfile.recommendations || [],
    achievements: state.athleteProfile.achievements || [],
    sharedDocs: state.athleteProfile.sharedDocs || [],
  });
}

export function openShareDocumentModal() {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;
  modalContainer.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
      <form onsubmit="window.SportSphere.submitSharedDocument(event)" class="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 class="text-base font-black text-slate-900">Share Sports CV, Resume or Certificate</h2>
          <button type="button" onclick="window.SportSphere.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer">
            <span class="material-symbols-outlined text-lg">close</span>
          </button>
        </div>
        <div class="text-xs space-y-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Competition Level *</label>
            <select id="share-doc-level" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold">
              <option value="Local Sports">Local Sports</option>
              <option value="College">College Level</option>
              <option value="University">University Level</option>
              <option value="State">State Level</option>
              <option value="National">National Level</option>
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Document Type *</label>
            <select id="share-doc-type" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold">
              <option value="Sports CV">Sports CV</option>
              <option value="Resume">Resume / Bio-Data</option>
              <option value="Certificate">Merit / Participation Certificate</option>
            </select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Document Title *</label>
            <input type="text" id="share-doc-title" required placeholder="e.g., Official 2026 Athletics Resume" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Upload File from Device (PDF, JPG, PNG) *</label>
            <input type="file" id="share-doc-file" accept=".pdf,application/pdf,image/jpeg,image/png,image/webp" required class="w-full px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-bold cursor-pointer" />
            <p id="share-doc-status" class="text-[11px] text-slate-500 mt-1">Uploaded securely via Cloudinary (max 10MB).</p>
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer">Cancel</button>
          <button type="submit" id="share-doc-submit" class="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer">Upload & Publish</button>
        </div>
      </form>
    </div>
  `;
}

export async function submitSharedDocument(e) {
  e.preventDefault();
  const docType = document.getElementById('share-doc-type')?.value || 'Sports CV';
  const docLevel = document.getElementById('share-doc-level')?.value || 'College';
  const title = document.getElementById('share-doc-title')?.value?.trim() || '';
  const file = document.getElementById('share-doc-file')?.files?.[0];
  const statusEl = document.getElementById('share-doc-status');
  const submitBtn = document.getElementById('share-doc-submit');
  if (!title || !file) return;

  if (file.size > 10 * 1024 * 1024) {
    if (statusEl) statusEl.textContent = 'File exceeds 10MB limit.';
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Uploading...';
  }
  if (statusEl) statusEl.textContent = `Uploading ${file.name}...`;

  try {
    const cfg = getCloudinaryConfig();
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', cfg.uploadPreset || 'sportsync_highlights');
    formData.append('folder', 'sportsync/athlete_docs');

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName || 'ksh8nmnu'}/auto/upload`, {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    if (!res.ok || !data.secure_url) {
      throw new Error(data?.error?.message || 'Upload failed');
    }

    if (!Array.isArray(state.athleteProfile.sharedDocs)) state.athleteProfile.sharedDocs = [];
    state.athleteProfile.sharedDocs.unshift({
      id: `doc-${Date.now()}`,
      docType,
      level: docLevel,
      title,
      url: data.secure_url,
      fileName: file.name,
      uploadedAt: new Date().toLocaleDateString(),
    });
    await syncProfileCvToBackend();
    closeModal();
    renderActiveTab();
    showToast('Document uploaded & published on your public profile!', 'info');
  } catch (err) {
    if (statusEl) statusEl.textContent = err?.message || 'Upload failed. Please try again.';
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Upload & Publish';
    }
  }
}

export async function removeSharedDoc(docId) {
  if (!Array.isArray(state.athleteProfile?.sharedDocs)) return;
  state.athleteProfile.sharedDocs = state.athleteProfile.sharedDocs.filter((d) => d.id !== docId);
  await syncProfileCvToBackend();
  renderActiveTab();
  showToast('Document removed from profile.', 'info');
}

// Highlight interactions
export function likeHighlight(hlId) {
  const hl = state.highlights.find(h => h.id === hlId);
  if (!hl) return;

  if (hl.hasLiked) {
    hl.likes -= 1;
    hl.hasLiked = false;
  } else {
    hl.likes += 1;
    hl.hasLiked = true;
    showToast('Highlight liked! Added to your sports favorites.', 'info');
  }
  renderActiveTab();
}

export function shareHighlight(hlId) {
  const hl = state.highlights.find(h => h.id === hlId);
  if (hl) {
    hl.shares += 1;
    showToast(`Highlight clip "${hl.title}" link copied to clipboard!`, 'info');
    renderActiveTab();
  }
}

export function playHighlightMedia(hlId) {
  const hl = (state.highlights || []).find(h => h.id === hlId) || state.highlights?.[0];
  if (!hl) return;

  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  const isVideo =
    hl.mediaType === 'video' ||
    (hl.mediaType !== 'image' &&
      (/\.(mp4|webm)(\?|$)/i.test(hl.mediaUrl || '') || (hl.mediaUrl || '').includes('/video/upload/')));

  modalContainer.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
      <div class="relative w-full max-w-3xl bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-700/80 text-white flex flex-col max-h-[92vh]">
        {/* Top Video Header */}
        <div class="flex items-center justify-between px-5 py-3.5 bg-slate-950/90 border-b border-slate-800">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white">
              Cloudinary Video Reel
            </span>
            <span class="text-sm font-bold truncate text-slate-100">
              ${hl.title}
            </span>
          </div>
          <button onclick="window.SportSphere.closeModal()" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer">
            <span class="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Video Canvas */}
        <div class="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
          ${isVideo ? `
            <video src="${hl.mediaUrl}" controls autoplay playsinline class="w-full h-full object-contain" poster="${hl.mediaUrl.replace(/\\.[^/.]+$/, '.jpg')}">
              Your browser does not support HTML5 video playback.
            </video>
          ` : `
            <img src="${hl.mediaUrl}" alt="${hl.title}" class="w-full h-full object-cover" />
            <div class="absolute bottom-4 left-4 flex items-center gap-2">
              <span class="px-3 py-1 rounded-xl bg-slate-900/90 backdrop-blur-md text-white text-xs font-bold border border-white/20">
                ⚡ ${hl.stats?.timing || '46.82s'}
              </span>
              <span class="px-3 py-1 rounded-xl bg-slate-900/90 backdrop-blur-md text-slate-300 text-xs font-medium border border-white/20">
                ${hl.stats?.splitTime || 'Split 4: 12.60s'}
              </span>
            </div>
          `}
        </div>

        {/* Video Metadata & Actions */}
        <div class="p-5 bg-slate-900 space-y-3 overflow-y-auto">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-3">
              <img src="${hl.author.avatar}" alt="${hl.author.name}" class="w-10 h-10 rounded-xl object-cover border border-emerald-500" />
              <div>
                <div class="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>${hl.author.name}</span>
                  <span class="text-[10px] text-emerald-400 font-semibold">• ${hl.sport}</span>
                </div>
                <div class="text-[11px] text-slate-400">${hl.author.role} • ${hl.timestamp}</div>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button onclick="window.SportSphere.likeHighlight('${hl.id}')" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer transition-colors ${hl.hasLiked ? 'text-red-400' : 'text-slate-300'}">
                <span class="material-symbols-outlined text-base ${hl.hasLiked ? 'material-symbols-fill text-red-500' : ''}">favorite</span>
                <span>${hl.likes}</span>
              </button>
            </div>
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">${hl.caption}</p>
        </div>
      </div>
    </div>
  `;
}

export function openHighlightComments(hlId) {
  showToast('Comments thread loaded (34 varsity sprinters discussing pacing)', 'info');
}

// ==========================================
// VIEW: DISCOVER
// ==========================================
function matchesCompetitionTier(comp, selectedTier) {
  if (!selectedTier || selectedTier === 'all') return true;
  const tier = String(comp?.circuitTier || '').trim().toLowerCase();
  const target = selectedTier.toLowerCase();
  if (tier === target) return true;

  const text = `${comp?.title || ''} ${comp?.organizer || ''} ${comp?.description || ''} ${(comp?.tags || []).join(' ')}`.toLowerCase();
  if (target === 'local sports') {
    return tier === 'local' || tier === 'district' || /\b(local|community|club|neighborhood|city open|ward)\b/.test(text);
  }
  if (target === 'college') {
    return /\b(college|inter-college|collegiate|intercollegiate)\b/.test(text);
  }
  return false;
}

function getDiscoverHTML() {
  const categories = ['all', 'Athletics', 'Football', 'Badminton', 'Swimming', 'Volleyball', 'Basketball'];
  const tiers = ['all', 'Local Sports', 'College', 'University', 'State', 'National', 'District'];

  // Filter competitions
  let filtered = state.competitions.filter(comp => {
    const matchesCat = state.selectedCategory === 'all' || comp.category === state.selectedCategory;
    const matchesTier = matchesCompetitionTier(comp, state.selectedTier);
    const matchesSearch = !state.searchQuery ||
      comp.title.toLowerCase().includes(state.searchQuery) ||
      comp.city.toLowerCase().includes(state.searchQuery) ||
      comp.venue.toLowerCase().includes(state.searchQuery) ||
      comp.category.toLowerCase().includes(state.searchQuery);
    return matchesCat && matchesTier && matchesSearch;
  });

  // Sort
  if (state.sortBy === 'distance') {
    filtered.sort((a, b) => a.distanceKm - b.distanceKm);
  } else if (state.sortBy === 'match') {
    filtered.sort((a, b) => b.matchScore - a.matchScore);
  } else if (state.sortBy === 'slots') {
    filtered.sort((a, b) => (b.maxSlots - b.registeredCount) - (a.maxSlots - a.registeredCount));
  }

  return `
    <div class="space-y-6 animate-fade-in">
      <!-- Top Filter Bar -->
      <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div class="flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-black text-slate-900">Explore Sports Tournaments</h1>
            <p class="text-xs text-slate-500">Discover verified championships, AIU varsity meets, and district trials.</p>
          </div>

          <div class="flex items-center gap-3 w-full md:w-auto">
            <span class="text-xs font-bold text-slate-500">Sort by:</span>
            <select id="sort-select" class="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="match" ${state.sortBy === 'match' ? 'selected' : ''}>Match Score (High to Low)</option>
              <option value="distance" ${state.sortBy === 'distance' ? 'selected' : ''}>Distance (Nearest First)</option>
              <option value="slots" ${state.sortBy === 'slots' ? 'selected' : ''}>Available Slots</option>
            </select>
          </div>
        </div>

        <!-- Category Filter Pills -->
        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <span class="text-xs font-bold text-slate-400 mr-1">Discipline:</span>
          ${categories.map(cat => `
            <button onclick="window.SportSphere.setFilterCategory('${cat}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${state.selectedCategory === cat ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">
              ${cat === 'all' ? 'All Disciplines' : cat}
            </button>
          `).join('')}
        </div>

        <!-- Circuit Tier Filter Pills -->
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold text-slate-400 mr-1">Circuit Tier:</span>
          ${tiers.map(tier => `
            <button onclick="window.SportSphere.setFilterTier('${tier}')" class="px-3 py-1 rounded-full text-xs font-medium transition-all ${state.selectedTier === tier ? 'bg-slate-900 text-white font-bold' : 'bg-slate-50 text-slate-500 hover:bg-slate-100 border border-slate-200'}">
              ${tier === 'all' ? 'All Tiers' : tier}
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Matching Athletes (from Search) -->
      ${state.searchQuery ? (() => {
        const q = state.searchQuery;
        const dir = Array.isArray(state.athletesDirectory) ? state.athletesDirectory : [];
        const seen = new Set(dir.map((a) => (a.uid || a.name).toLowerCase()));
        const fromHighlights = (state.highlights || [])
          .filter((h) => h.author?.name && !seen.has((h.userId || h.author.name).toLowerCase()))
          .map((h) => ({
            uid: h.userId || '',
            name: h.author.name,
            sport: h.sport || 'Athletics',
            institution: 'Verified Athlete',
            location: '',
            avatar: h.author.avatar || '',
          }));
        const allAthletes = [...dir, ...fromHighlights];
        const matchedAthletes = allAthletes.filter(
          (a) =>
            (a.name || '').toLowerCase().includes(q) ||
            (a.sport || '').toLowerCase().includes(q) ||
            (a.institution || '').toLowerCase().includes(q) ||
            (a.location || '').toLowerCase().includes(q)
        ).slice(0, 6);
        if (matchedAthletes.length === 0) return '';
        return `
          <div class="bg-white rounded-3xl border border-blue-200 p-4 shadow-xs">
            <div class="flex items-center justify-between mb-3">
              <span class="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <span class="material-symbols-outlined text-blue-600 text-base">person_search</span>
                Matching Athletes (${matchedAthletes.length})
              </span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              ${matchedAthletes.map((a) => `
                <button onclick="window.SportSphere.openAthleteFromSearch('${String(a.uid || a.name).replace(/'/g, "\\'")}')" class="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-left transition-all cursor-pointer">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <img src="${a.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(a.name)}&background=2563eb&color=fff&size=96`}" alt="${a.name}" class="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200" />
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-slate-900 truncate">${a.name}</div>
                      <div class="text-[11px] text-slate-500 truncate">${a.sport || 'Athletics'} • ${a.institution || 'SportSync'}</div>
                    </div>
                  </div>
                  <span class="text-[11px] font-bold text-blue-600 shrink-0">View →</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      })() : ''}

      <!-- Results Grid -->
      <div>
        <div class="flex items-center justify-between mb-4">
          <span class="text-xs font-bold text-slate-500">Showing ${filtered.length} competitions</span>
          ${state.searchQuery ? `<span class="text-xs text-blue-600 font-semibold">Search query: "${state.searchQuery}"</span>` : ''}
        </div>

        ${filtered.length === 0 ? `
          <div class="p-12 text-center bg-white rounded-3xl border border-slate-200">
            <span class="material-symbols-outlined text-4xl text-slate-300 mb-2">search_off</span>
            <h3 class="text-base font-bold text-slate-700">No competitions found</h3>
            <p class="text-xs text-slate-400 mt-1">Try resetting the category filter or searching for another term.</p>
            <button onclick="window.SportSphere.setFilterCategory('all'); window.SportSphere.setFilterTier('all');" class="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
              Reset Filters
            </button>
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            ${filtered.map(comp => renderCompetitionCard(comp)).join('')}
          </div>
        `}
      </div>
    </div>
  `;
}

function setupDiscoverEvents() {
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderDiscoverView();
    });
  }
}

function renderDiscoverView() {
  const main = document.getElementById('main-content-view');
  if (main && state.activeTab === 'discover') {
    main.innerHTML = getDiscoverHTML();
    setupDiscoverEvents();
  }
}

// Render reusable competition card
function renderCompetitionCard(comp) {
  const isSaved = state.savedCompetitions.has(comp.id);
  const slotsPercent = Math.round((comp.registeredCount / comp.maxSlots) * 100);

  return `
    <div class="group flex flex-col justify-between bg-white rounded-3xl border border-slate-200 shadow-xs hover-card-elevate overflow-hidden transition-all duration-300">
      <div>
        <!-- Card Image & Badges -->
        <div class="relative h-44 overflow-hidden bg-slate-100">
          <img src="${comp.image}" alt="${comp.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
          <div class="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent"></div>

          <!-- Top row tags -->
          <div class="absolute top-3 left-3 flex items-center gap-1.5">
            <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-600 text-white shadow-sm">
              ${comp.category}
            </span>
            <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/90 text-slate-800 backdrop-blur-md">
              ${comp.circuitTier}
            </span>
          </div>

          <!-- Bookmark toggle -->
          <button onclick="window.SportSphere.toggleBookmark('${comp.id}', event)" class="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-700 flex items-center justify-center shadow-md backdrop-blur-md transition-transform active:scale-90">
            <span class="material-symbols-outlined text-base ${isSaved ? 'text-amber-500 material-symbols-fill' : 'text-slate-500'}">
              ${isSaved ? 'bookmark' : 'bookmark_border'}
            </span>
          </button>

          <!-- Match Score & Distance bottom bar -->
          <div class="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs font-semibold">
            <span class="flex items-center gap-1 text-[11px] bg-slate-900/70 px-2 py-0.5 rounded-md backdrop-blur-sm">
              <span class="material-symbols-outlined text-xs text-blue-400">location_on</span>
              ${comp.distanceKm} km away
            </span>
            <span class="flex items-center gap-1 text-[11px] bg-emerald-600/90 px-2 py-0.5 rounded-md font-bold">
              ${comp.matchScore}% Match
            </span>
          </div>
        </div>

        <!-- Card Content -->
        <div class="p-5 space-y-3">
          <div class="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
            <span>${comp.organizer}</span>
            <span class="text-amber-600 font-bold">${comp.deadline}</span>
          </div>

          <h3 class="text-sm font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors">
            ${comp.title}
          </h3>

          <p class="text-xs text-slate-500 line-clamp-2 leading-relaxed">
            ${comp.description}
          </p>

          <!-- Slots progress -->
          <div class="space-y-1 pt-1">
            <div class="flex justify-between text-[10px] font-bold text-slate-500">
              <span>Slots: ${comp.registeredCount} / ${comp.maxSlots}</span>
              <span>${slotsPercent}%</span>
            </div>
            <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full bg-blue-600 rounded-full" style="width: ${slotsPercent}%"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Card Footer -->
      <div class="p-5 pt-0 border-t border-slate-100 flex items-center justify-between gap-2 mt-2">
        <div>
          <span class="text-[10px] text-slate-400 uppercase font-bold">Entry Fee</span>
          <div class="text-xs font-black text-slate-900">${comp.entryFee}</div>
        </div>

        <div class="flex items-center gap-2">
          <button onclick="window.SportSphere.openEventDetailsModal('${comp.id}')" class="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer">
            View Details
          </button>
          <button onclick="window.SportSphere.openRegistrationModal('${comp.id}')" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all hover:shadow-md cursor-pointer">
            Register Now
          </button>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// VIEW: NEARBY MAP
// ==========================================
function getMapHTML() {
  const selectedVenue = state.venues.find(v => v.id === state.selectedVenueId) || state.venues[0];
  const userLat = Number(state.userLocation?.latitude ?? state.userLocation?.lat ?? 12.9716);
  const userLng = Number(state.userLocation?.longitude ?? state.userLocation?.lng ?? 77.5946);

  return `
    <div class="space-y-6 animate-fade-in">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-black text-slate-900">Nearby Stadiums & Live Events (Leaflet Map)</h1>
          <p class="text-xs text-slate-500">Interactive OpenStreetMap view centered on ${state.userLocation?.cityName || 'Live GPS'} (${userLat.toFixed(3)}, ${userLng.toFixed(3)}).</p>
        </div>

        <button onclick="window.SportSphere.handleGPSDetection()" class="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm hover:bg-blue-700 cursor-pointer">
          <span class="material-symbols-outlined text-base">my_location</span>
          Refresh Live GPS
        </button>
      </div>

      <!-- Nearby Events within 10-15 km Radius -->
      <div class="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-black text-slate-900">Nearby Events (${state.nearbyRadiusKm ? `Within ${state.nearbyRadiusKm} km` : 'All Distances'})</h2>
            <p class="text-[11px] text-slate-500">Live tournaments near ${state.userLocation?.cityName || 'your GPS location'}</p>
          </div>
          <div class="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button onclick="window.SportSphere.setNearbyRadius(10)" class="px-3 py-1 rounded-lg cursor-pointer ${(state.nearbyRadiusKm ?? 15) === 10 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">10 km</button>
            <button onclick="window.SportSphere.setNearbyRadius(15)" class="px-3 py-1 rounded-lg cursor-pointer ${(state.nearbyRadiusKm ?? 15) === 15 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">15 km</button>
            <button onclick="window.SportSphere.setNearbyRadius(0)" class="px-3 py-1 rounded-lg cursor-pointer ${state.nearbyRadiusKm === 0 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">All</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${(state.competitions || [])
            .filter((c) => !(state.nearbyRadiusKm ?? 15) || (Number(c.distanceKm) || 0) <= (state.nearbyRadiusKm ?? 15))
            .slice(0, 6)
            .map((c) => `
              <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2">
                <div>
                  <div class="flex items-center justify-between gap-1 text-[10px] font-bold">
                    <span class="text-blue-700 uppercase">${c.category}</span>
                    <span class="text-emerald-700">${c.distanceKm} km away</span>
                  </div>
                  <div class="font-bold text-slate-900 text-xs mt-1">${c.title}</div>
                  <div class="text-[11px] text-slate-500 truncate">${c.venue}${c.city ? `, ${c.city}` : ''}</div>
                </div>
                <div class="flex gap-1.5 pt-1">
                  <button onclick="window.SportSphere.openEventDetailsModal('${c.id}')" class="flex-1 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer">View Map & Details</button>
                  <button onclick="window.SportSphere.openRegistrationModal('${c.id}')" class="flex-1 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer">Register</button>
                </div>
              </div>
            `).join('') || '<p class="text-xs text-slate-400 col-span-full py-3">No events found within this radius. Switch to All to inspect farther tournaments.</p>'}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Real Interactive Leaflet Map -->
        <div class="${selectedVenue ? 'lg:col-span-2' : 'lg:col-span-3'} bg-white rounded-3xl p-2 border border-slate-200 shadow-sm relative">
          <div id="leaflet-nearby-map" class="w-full h-[460px] rounded-2xl z-0"></div>
        </div>

        <!-- Selected Stadium Card (only when venues exist) -->
        ${selectedVenue ? `
        <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div class="space-y-4">
            <div class="relative h-44 rounded-2xl overflow-hidden bg-slate-100">
              <img src="${selectedVenue.image}" alt="${selectedVenue.name}" class="w-full h-full object-cover" />
              <div class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[10px] font-bold backdrop-blur-md">
                ${selectedVenue.category}
              </div>
              <div class="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                ${selectedVenue.distance}
              </div>
            </div>

            <div>
              <h2 class="text-lg font-bold text-slate-900">${selectedVenue.name}</h2>
              <p class="text-xs text-slate-500 mt-1">${selectedVenue.address}</p>
            </div>

            <div>
              <h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Facility Highlights</h3>
              <div class="flex flex-wrap gap-1.5">
                ${(selectedVenue.features || []).map(f => `
                  <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200">
                    ${f}
                  </span>
                `).join('')}
              </div>
            </div>

            <div class="space-y-1.5 pt-2 border-t border-slate-100">
              <div class="text-[10px] font-bold uppercase text-slate-400">Quick Jump to Venue</div>
              <div class="flex flex-wrap gap-1.5">
                ${state.venues.map(v => `
                  <button onclick="window.SportSphere.selectVenue('${v.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${v.id === selectedVenue.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">
                    ${v.name.split(' ')[0]} (${v.distanceNum}km)
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <button onclick="window.SportSphere.switchTab('discover')" class="mt-5 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer">
            View ${selectedVenue.eventsCount} Competitions at this Venue
          </button>
        </div>
        ` : ''}
      </div>
    </div>
  `;
}

let leafletMapInstance = null;
function setupMapEvents() {
  const mapEl = document.getElementById('leaflet-nearby-map');
  if (!mapEl) return;

  if (leafletMapInstance) {
    leafletMapInstance.remove();
    leafletMapInstance = null;
  }

  const centerLat = Number(state.userLocation?.latitude ?? state.userLocation?.lat ?? 12.9716);
  const centerLng = Number(state.userLocation?.longitude ?? state.userLocation?.lng ?? 77.5946);

  leafletMapInstance = L.map(mapEl).setView([centerLat, centerLng], 12);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(leafletMapInstance);

  // User live GPS marker & 15km radius ring
  L.circleMarker([centerLat, centerLng], {
    radius: 9,
    color: '#ffffff',
    weight: 3,
    fillColor: '#2563eb',
    fillOpacity: 1,
  })
    .addTo(leafletMapInstance)
    .bindPopup(`<strong>Your Location</strong><br/>${state.userLocation?.cityName || 'Live GPS'}`);

  const radiusMeters = ((state.nearbyRadiusKm ?? 15) || 30) * 1000;
  L.circle([centerLat, centerLng], {
    radius: radiusMeters,
    color: '#3b82f6',
    weight: 1,
    fillColor: '#3b82f6',
    fillOpacity: 0.06,
  }).addTo(leafletMapInstance);

  // Plot nearby stadiums / venues
  (state.venues || []).forEach((v, idx) => {
    const lat = Number(v.lat) || centerLat + ((idx % 2 === 0 ? 1 : -1) * 0.025 * (idx + 1));
    const lng = Number(v.lng) || centerLng + ((idx % 3 === 0 ? 1 : -1) * 0.03 * (idx + 1));
    const isSelected = v.id === state.selectedVenueId;

    const marker = L.circleMarker([lat, lng], {
      radius: isSelected ? 10 : 7,
      color: '#ffffff',
      weight: 2,
      fillColor: isSelected ? '#dc2626' : '#059669',
      fillOpacity: 0.95,
    }).addTo(leafletMapInstance);

    marker.bindPopup(
      `<div style="font-size:12px;">
        <strong>${v.name}</strong><br/>
        <span>${v.category} • ${v.distance || ''}</span><br/>
        <span style="color:#64748b;">${v.address || ''}</span>
      </div>`
    );

    if (isSelected) {
      leafletMapInstance.setView([lat, lng], 13);
      marker.openPopup();
    }
  });

  // Plot live published competitions (respecting 10-15 km radius filter)
  const activeRadius = state.nearbyRadiusKm ?? 15;
  (state.competitions || [])
    .filter((c) => !activeRadius || (Number(c.distanceKm) || 0) <= activeRadius)
    .forEach((c, idx) => {
    const lat = Number(c.lat ?? c.latitude) || centerLat + ((idx % 2 === 0 ? -1 : 1) * 0.018 * (idx + 1));
    const lng = Number(c.lng ?? c.longitude) || centerLng + ((idx % 2 === 0 ? 1 : -1) * 0.022 * (idx + 1));

    const compMarker = L.circleMarker([lat, lng], {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: '#f59e0b',
      fillOpacity: 0.95,
    }).addTo(leafletMapInstance);

    compMarker.bindPopup(
      `<div style="font-size:12px;min-width:170px;">
        <strong>${c.title}</strong><br/>
        <span>${c.category} • ${c.entryFee || 'Open'}</span><br/>
        <span style="color:#64748b;">${c.venue || c.city || ''}</span><br/>
        <button onclick="window.SportSphere.openEventDetailsModal('${c.id}')" style="margin-top:6px;padding:4px 8px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;">View Details</button>
      </div>`
    );
  });

  setTimeout(() => {
    leafletMapInstance?.invalidateSize();
  }, 150);
}

// ==========================================
// VIEW: REGISTRATIONS
// ==========================================
function getRegistrationsHTML() {
  const regs = state.athleteProfile?.registrations || [];

  return `
    <div class="space-y-6 animate-fade-in">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-black text-slate-900">My Competition Registrations & Bib Passes</h1>
          <p class="text-xs text-slate-500">Official tournament entry records, verification statuses, and digital race credentials.</p>
        </div>

        <button onclick="window.SportSphere.switchTab('discover')" class="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm hover:bg-blue-700">
          <span class="material-symbols-outlined text-base">add</span>
          New Entry
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        ${regs.map(reg => {
          const paySt = String(reg.paymentStatus || reg.feeStatus || '').toLowerCase();
          const isFree = Number(reg.feeAmount || 0) === 0 && (paySt === 'waived' || String(reg.fee || '').toLowerCase() === 'free');
          const isPaymentPending = !isFree && (paySt === 'pending' || String(reg.fee || '').toLowerCase().includes('pending'));
          const feeDisplay = isPaymentPending
            ? `${reg.feeAmount ? `₹${reg.feeAmount}` : (reg.fee || 'Fee')} • Payment Pending`
            : reg.fee;
          return `
          <div class="bg-white rounded-3xl p-6 border ${isPaymentPending ? 'border-amber-200' : 'border-slate-200'} shadow-xs hover-card-elevate flex flex-col justify-between">
            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-3 py-1 rounded-full text-xs font-bold ${reg.status === 'Confirmed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                    ${reg.status}
                  </span>
                  ${isPaymentPending ? `
                    <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      Payment Pending
                    </span>
                  ` : ''}
                </div>
                <span class="text-xs font-mono text-slate-400">Ref: ${reg.id}</span>
              </div>

              <h2 class="text-base font-bold text-slate-900 leading-snug">${reg.competitionTitle}</h2>
              <p class="text-xs font-semibold text-blue-600">${reg.category}</p>

              <div class="grid grid-cols-2 gap-2 text-xs py-2 border-y border-slate-100 text-slate-600">
                <div>
                  <span class="text-[10px] text-slate-400 block">Race Date</span>
                  <span class="font-bold text-slate-800">${reg.eventDate}</span>
                </div>
                <div>
                  <span class="text-[10px] text-slate-400 block">Registration Fee</span>
                  <span class="font-bold ${isPaymentPending ? 'text-amber-700' : 'text-slate-800'}">${feeDisplay}</span>
                </div>
                <div>
                  <span class="text-[10px] text-slate-400 block">Assigned Bib</span>
                  <span class="font-bold text-blue-600 font-mono">${reg.bibNumber || 'Pending'}</span>
                </div>
                <div>
                  <span class="text-[10px] text-slate-400 block">Lane / Heat</span>
                  <span class="font-bold text-slate-800">${reg.laneInfo || 'Heat 1'}</span>
                </div>
              </div>

              <p class="text-xs text-slate-500">📍 ${reg.venue}</p>
            </div>

            <div class="pt-4 flex items-center justify-between gap-3 border-t border-slate-100 mt-4">
              <button onclick="window.SportSphere.showToast('Digital Bib Pass downloaded for ${reg.bibNumber || 'entry'}')" class="flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700">
                <span class="material-symbols-outlined text-base">download</span>
                Download Bib Ticket
              </button>
              <button onclick="window.SportSphere.switchTab('profile')" class="text-xs text-slate-500 hover:text-slate-900 font-semibold">
                Verify Credentials
              </button>
            </div>
          </div>
        `;
        }).join('')}
      </div>

      <!-- Real-Time Organizer Announcements & Notifications -->
      <div class="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4 mt-6">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-lg font-black text-slate-900">Organizer Announcements</h2>
            <p class="text-xs text-slate-500">Event-specific updates sent only for competitions you registered in.</p>
          </div>
          <span class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
            ${(state.organizerNotifications || []).filter((n) => !n.read).length} Unread
          </span>
        </div>
        ${(state.organizerNotifications || []).length === 0
          ? '<p class="text-xs text-slate-400 py-4 text-center">No organizer announcements for your registered events yet.</p>'
          : `<div class="space-y-3">
              ${(state.organizerNotifications || []).map((n) => `
                <div class="p-4 rounded-2xl border ${n.read ? 'bg-slate-50 border-slate-200' : 'bg-blue-50/60 border-blue-200'} flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div class="space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="font-bold text-slate-900 text-sm">${n.title}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${n.read ? 'bg-slate-200 text-slate-600' : 'bg-blue-600 text-white'}">
                        ${n.read ? 'Read' : 'Unread'}
                      </span>
                    </div>
                    <div class="text-[11px] font-semibold text-blue-700">${n.eventTitle} • By ${n.organizerName}</div>
                    <p class="text-xs text-slate-600 leading-relaxed">${n.message}</p>
                    <div class="text-[10px] text-slate-400">${n.createdAtStr}</div>
                  </div>
                  ${!n.read ? `
                    <button onclick="window.SportSphere.markOrganizerNotificationRead('${n.id}')" class="px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-50 shrink-0 cursor-pointer">
                      Mark as Read
                    </button>
                  ` : ''}
                </div>
              `).join('')}
            </div>`
        }
      </div>
    </div>
  `;
}

function setupRegistrationsEvents() { }



// ==========================================
// VIEW: CALENDAR
// ==========================================
function getCalendarHTML() {
  const events = state.athleteProfile?.upcomingEvents || [];
  const year = state.calendarYear;
  const month = state.calendarMonth;
  const monthLabel = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const monthShort = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'short' }).toLowerCase();

  // Map upcomingEvents onto calendar days for the currently viewed month
  const eventsByDay = {};
  events.forEach((ev) => {
    const str = String(ev.dateStr || '');
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() === year && parsed.getMonth() === month) {
      const d = parsed.getDate();
      if (!eventsByDay[d]) eventsByDay[d] = [];
      eventsByDay[d].push(ev);
      return;
    }
    if (str.toLowerCase().includes(monthShort)) {
      const m = str.match(/\b(\d{1,2})\b/);
      if (m) {
        const d = Number(m[1]);
        if (d >= 1 && d <= daysInMonth) {
          if (!eventsByDay[d]) eventsByDay[d] = [];
          eventsByDay[d].push(ev);
        }
      }
    }
  });

  const leadingCells = Array.from({ length: firstDayOfWeek }, () => `<div class="h-16 rounded-xl bg-slate-50/40"></div>`).join('');
  const dayCells = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;
    const dayEvents = eventsByDay[day] || [];
    const hasEvent = dayEvents.length > 0;
    return `
      <div class="h-16 p-1.5 rounded-xl border ${hasEvent ? 'border-blue-500 bg-blue-50/60' : isToday ? 'border-emerald-500 bg-emerald-50/40' : 'border-slate-100 bg-slate-50'} flex flex-col justify-between text-left overflow-hidden">
        <div class="flex items-center justify-between">
          <span class="font-bold ${hasEvent ? 'text-blue-600' : isToday ? 'text-emerald-700' : 'text-slate-700'}">${day}</span>
          ${isToday ? `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Today"></span>` : ''}
        </div>
        ${hasEvent ? `<span class="text-[9px] bg-blue-600 text-white rounded px-1 py-0.5 font-bold truncate" title="${dayEvents[0].title}">${dayEvents[0].title}</span>` : ''}
      </div>
    `;
  }).join('');

  return `
    <div class="space-y-6 animate-fade-in">
      <div>
        <h1 class="text-2xl font-black text-slate-900">Sprint &amp; Tournament Calendar</h1>
        <p class="text-xs text-slate-500">Interactive schedule synced with your registered meets and upcoming trials.</p>
      </div>

      <!-- Nearby Events within 10-15 km Radius -->
      <div class="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-black text-slate-900">Nearby Events (${state.nearbyRadiusKm ? `Within ${state.nearbyRadiusKm} km` : 'All Distances'})</h2>
            <p class="text-[11px] text-slate-500">Live tournaments near ${state.userLocation?.cityName || 'your GPS location'}</p>
          </div>
          <div class="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button onclick="window.SportSphere.setNearbyRadius(10)" class="px-3 py-1 rounded-lg cursor-pointer ${(state.nearbyRadiusKm ?? 15) === 10 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">10 km</button>
            <button onclick="window.SportSphere.setNearbyRadius(15)" class="px-3 py-1 rounded-lg cursor-pointer ${(state.nearbyRadiusKm ?? 15) === 15 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">15 km</button>
            <button onclick="window.SportSphere.setNearbyRadius(0)" class="px-3 py-1 rounded-lg cursor-pointer ${state.nearbyRadiusKm === 0 ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'}">All</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${(state.competitions || [])
            .filter((c) => !(state.nearbyRadiusKm ?? 15) || (Number(c.distanceKm) || 0) <= (state.nearbyRadiusKm ?? 15))
            .slice(0, 6)
            .map((c) => `
              <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2">
                <div>
                  <div class="flex items-center justify-between gap-1 text-[10px] font-bold">
                    <span class="text-blue-700 uppercase">${c.category}</span>
                    <span class="text-emerald-700">${c.distanceKm} km away</span>
                  </div>
                  <div class="font-bold text-slate-900 text-xs mt-1">${c.title}</div>
                  <div class="text-[11px] text-slate-500 truncate">${c.venue}${c.city ? `, ${c.city}` : ''}</div>
                </div>
                <div class="flex gap-1.5 pt-1">
                  <button onclick="window.SportSphere.openEventDetailsModal('${c.id}')" class="flex-1 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer">View Map & Details</button>
                  <button onclick="window.SportSphere.openRegistrationModal('${c.id}')" class="flex-1 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer">Register</button>
                </div>
              </div>
            `).join('') || '<p class="text-xs text-slate-400 col-span-full py-3">No events found within this radius. Switch to All to inspect farther tournaments.</p>'}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Calendar Grid -->
        <div class="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
          <div class="flex items-center justify-between mb-6">
            <h2 class="text-base font-bold text-slate-900">${monthLabel}</h2>
            <div class="flex items-center gap-2">
              <button type="button" id="cal-prev-btn" class="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer" title="Previous Month">
                <span class="material-symbols-outlined text-sm">chevron_left</span>
              </button>
              <button type="button" id="cal-today-btn" class="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer">
                Today
              </button>
              <button type="button" id="cal-next-btn" class="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer" title="Next Month">
                <span class="material-symbols-outlined text-sm">chevron_right</span>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-400 mb-2">
            <div>S</div><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div>
          </div>

          <div class="grid grid-cols-7 gap-2 text-xs">
            ${leadingCells}
            ${dayCells}
          </div>
        </div>

        <!-- Event Details List -->
        <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
          <h2 class="text-base font-bold text-slate-900">Upcoming Timeline (${events.length})</h2>
          <div class="space-y-3 max-h-[430px] overflow-y-auto">
            ${events.map(ev => `
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold">${ev.dateStr}</span>
                <h3 class="text-sm font-bold text-slate-900">${ev.title}</h3>
                <p class="text-xs text-slate-500">${ev.venue}</p>
                <p class="text-xs text-emerald-600 font-semibold">${ev.callTime}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function setupCalendarEvents() {
  document.getElementById('cal-prev-btn')?.addEventListener('click', () => {
    if (state.calendarMonth === 0) {
      state.calendarMonth = 11;
      state.calendarYear -= 1;
    } else {
      state.calendarMonth -= 1;
    }
    renderActiveTab();
  });
  document.getElementById('cal-next-btn')?.addEventListener('click', () => {
    if (state.calendarMonth === 11) {
      state.calendarMonth = 0;
      state.calendarYear += 1;
    } else {
      state.calendarMonth += 1;
    }
    renderActiveTab();
  });
  document.getElementById('cal-today-btn')?.addEventListener('click', () => {
    const now = new Date();
    state.calendarYear = now.getFullYear();
    state.calendarMonth = now.getMonth();
    renderActiveTab();
  });
}

// ==========================================
// VIEW: ACHIEVEMENTS
// ==========================================
function getAchievementsHTML() {
  const achievements = state.athleteProfile?.achievements || [];

  return `
    <div class="space-y-6 animate-fade-in">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-black text-slate-900">Verified Medals & Accreditations</h1>
          <p class="text-xs text-slate-500">Official certificates sanctioned by AIU, AFI, and Karnataka Athletics Association.</p>
        </div>

        <button onclick="window.SportSphere.switchTab('profile')" class="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm hover:bg-blue-700">
          <span class="material-symbols-outlined text-base">download</span>
          Export Athlete Dossier
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        ${achievements.map(ach => `
          <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs hover-card-elevate flex flex-col justify-between">
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <span class="material-symbols-outlined text-2xl">${ach.icon}</span>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">${ach.tier}</span>
              </div>

              <h2 class="text-base font-bold text-slate-900 leading-snug">${ach.title}</h2>
              <p class="text-xs text-slate-500 leading-relaxed">${ach.description}</p>

              <div class="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                <span class="text-slate-400 text-[10px] uppercase font-bold block">Certified Stat</span>
                <span class="font-mono font-bold text-blue-600 text-sm">${ach.recordStat}</span>
              </div>
            </div>

            <div class="pt-4 border-t border-slate-100 text-[11px] text-slate-400 font-semibold flex items-center justify-between mt-4">
              <span>Verified: ${ach.verifiedBy}</span>
              <span>${ach.year}</span>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function setupAchievementsEvents() { }

// ==========================================
// VIEW: ANALYTICS
// ==========================================
function getAnalyticsHTML() {
  const splits = state.athleteProfile?.splits || [];
  const progression = state.athleteProfile?.progression || [];

  return `
    <div class="space-y-6 animate-fade-in">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-black text-slate-900">Sprint Biometrics & Velocity Curves</h1>
          <p class="text-xs text-slate-500">Biomechanical photofinish velocity, cadence, and split execution indices.</p>
        </div>

        <button onclick="window.SportSphere.openModal('uploadSprint')" class="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm hover:bg-blue-700">
          <span class="material-symbols-outlined text-base">upload_file</span>
          Upload Split Run
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        ${splits.map((s, idx) => `
          <div class="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs hover-card-elevate">
            <span class="text-[10px] font-mono uppercase font-bold text-slate-400">Split ${idx + 1}</span>
            <div class="text-2xl font-black text-blue-600 my-1">${s.time}</div>
            <p class="text-xs font-semibold text-slate-700">${s.segment}</p>
            <div class="mt-4 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Speed: ${s.speed}</span>
              <span class="font-bold text-emerald-600">${s.effort} Output</span>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Progression Timeline -->
      <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
        <h2 class="text-base font-bold text-slate-900 mb-4">Season Pacing Progression</h2>
        <div class="divide-y divide-slate-100">
          ${progression.map((p, idx) => `
            <div class="py-3 flex items-center justify-between text-xs">
              <span class="font-semibold text-slate-800">${p.meet}</span>
              <div class="flex items-center gap-4">
                <span class="font-mono font-bold text-blue-600 text-sm">${p.time}</span>
                <span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">${p.rank}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function setupAnalyticsEvents() { }

// ==========================================
// VIEW: SCHOLARSHIPS
// ==========================================
function getScholarshipsHTML() {
  const schs = state.scholarships || [];

  return `
    <div class="space-y-6 animate-fade-in">
      <div>
        <h1 class="text-2xl font-black text-slate-900">National Sports Scholarships & Grants</h1>
        <p class="text-xs text-slate-500">Fellowships and training grants verified for high-performing collegiate athletes.</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        ${schs.map(sch => `
          <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs hover-card-elevate flex flex-col justify-between">
            <div class="space-y-4">
              <span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">${sch.status}</span>
              <h2 class="text-base font-bold text-slate-900">${sch.title}</h2>
              <p class="text-xs text-blue-600 font-semibold">${sch.provider}</p>

              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                <span class="text-slate-400 text-[10px] font-bold uppercase">Grant Award</span>
                <div class="text-sm font-black text-slate-900">${sch.grant}</div>
              </div>

              <div class="text-xs text-slate-600 space-y-1">
                <span class="text-slate-400 font-bold">Eligibility:</span>
                <p class="text-slate-700">${sch.eligibility}</p>
                ${sch.schemeCode ? `<p class="text-[11px] text-indigo-700 font-bold pt-1">Scheme Code: ${sch.schemeCode} • ${sch.authorityType || 'Govt Grant'}</p>` : ''}
                ${sch.ageLimit || sch.incomeLimit ? `<p class="text-[11px] text-slate-500">Age: ${sch.ageLimit || 'Open'} • Income Cap: ${sch.incomeLimit || 'N/A'}</p>` : ''}
                ${Array.isArray(sch.requiredDocuments) && sch.requiredDocuments.length > 0
                  ? `<div class="pt-2">
                      <span class="text-[10px] font-bold uppercase text-slate-400">Required Govt Documents (${sch.requiredDocuments.length}):</span>
                      <ul class="list-disc pl-4 text-[11px] text-slate-600 mt-1 space-y-0.5">
                        ${sch.requiredDocuments.slice(0, 4).map((d) => `<li>${d}</li>`).join('')}
                        ${sch.requiredDocuments.length > 4 ? `<li class="text-blue-600 font-semibold">+ ${sch.requiredDocuments.length - 4} more required...</li>` : ''}
                      </ul>
                    </div>`
                  : ''}
              </div>
            </div>

            <button onclick="window.SportSphere.openScholarshipApplyModal('${sch.id}')" class="mt-6 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer">
              Apply & Upload Govt Docs
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function setupScholarshipsEvents() { }

// ==========================================
// VIEW: SAVED
// ==========================================
function getSavedHTML() {
  const savedComps = state.competitions.filter(c => state.savedCompetitions.has(c.id));

  return `
    <div class="space-y-6 animate-fade-in">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-black text-slate-900">Saved Competitions (${savedComps.length})</h1>
          <p class="text-xs text-slate-500">Bookmarked tournaments to track before deadlines expire.</p>
        </div>
      </div>

      ${savedComps.length === 0 ? `
        <div class="p-12 text-center bg-white rounded-3xl border border-slate-200">
          <span class="material-symbols-outlined text-4xl text-slate-300 mb-2">bookmark_border</span>
          <h3 class="text-base font-bold text-slate-700">No saved competitions yet</h3>
          <p class="text-xs text-slate-400 mt-1">Click the bookmark icon on any tournament card to save it here.</p>
          <button onclick="window.SportSphere.switchTab('discover')" class="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
            Explore Tournaments
          </button>
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          ${savedComps.map(comp => renderCompetitionCard(comp)).join('')}
        </div>
      `}
    </div>
  `;
}

function setupSavedEvents() { }

// ==========================================
// MODAL CONTROLLERS & ACTIONS
// ==========================================

// Open Full Event Details Modal (shows all 21 organizer event details + phone/contact)
export function openEventDetailsModal(compId) {
  const comp = state.competitions.find(c => c.id === compId);
  if (!comp) return;

  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  const isVideo = comp.posterMediaType === 'video' && comp.posterUrl;
  const posterHtml = comp.posterUrl
    ? (isVideo
        ? `<video src="${comp.posterUrl}" controls class="w-full max-h-64 rounded-2xl bg-slate-900 object-contain"></video>`
        : `<img src="${comp.posterUrl}" alt="${comp.title}" class="w-full max-h-64 rounded-2xl object-cover" />`)
    : `<img src="${comp.image}" alt="${comp.title}" class="w-full max-h-64 rounded-2xl object-cover" />`;

  modalContainer.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
      <div class="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 relative animate-slide-up space-y-5 max-h-[90vh] overflow-y-auto">
        <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer">
          <span class="material-symbols-outlined text-lg">close</span>
        </button>

        <div class="space-y-2 pr-8">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-blue-600 text-white">${comp.category}</span>
            <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">${comp.circuitTier} Level</span>
            <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">${comp.participationType || 'Team'}</span>
          </div>
          <h2 class="text-xl font-black text-slate-900">${comp.title}</h2>
          <p class="text-xs text-slate-500">Organized by <strong class="text-slate-800">${comp.organizerName || comp.organizer}</strong>${comp.organizationId ? ` (${comp.organizationId})` : ''}</p>
        </div>

        ${posterHtml}

        <div class="space-y-1">
          <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-400">About This Event</h3>
          <p class="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">${comp.description || 'No description provided.'}</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs">
          <div><span class="text-slate-400 block text-[10px] font-bold uppercase">Event Date & Time</span><strong class="text-slate-900">${comp.dateRange} ${comp.startTime ? `(${comp.startTime}${comp.endTime ? ` – ${comp.endTime}` : ''})` : ''}</strong></div>
          <div><span class="text-slate-400 block text-[10px] font-bold uppercase">Registration Window</span><strong class="text-slate-900">${comp.registrationStartDate || 'Open'} to ${comp.registrationDeadline || comp.deadline || 'TBD'}</strong></div>
          <div><span class="text-slate-400 block text-[10px] font-bold uppercase">Venue & Address</span><strong class="text-slate-900">${comp.venue}${comp.city ? `, ${comp.city}` : ''}${comp.district ? `, ${comp.district}` : ''}${comp.state ? `, ${comp.state}` : ''}</strong></div>
          <div><span class="text-slate-400 block text-[10px] font-bold uppercase">Entry Fee & Capacity</span><strong class="text-blue-700">${comp.entryFee} • ${comp.registeredCount} / ${comp.maxSlots} Slots</strong></div>
          <div><span class="text-slate-400 block text-[10px] font-bold uppercase">Age Group & Gender</span><strong class="text-slate-900">${comp.ageGroup || 'Open'} • ${comp.genderCategory || 'Open'}</strong></div>
          <div><span class="text-slate-400 block text-[10px] font-bold uppercase">Organizer Phone / Contact</span><strong class="text-emerald-700">${comp.contactInfo || 'Contact via dashboard'}</strong></div>
          <div class="sm:col-span-2"><span class="text-slate-400 block text-[10px] font-bold uppercase">Eligibility Criteria</span><strong class="text-slate-900">${comp.eligibility || 'Valid Athlete / College ID required'}</strong></div>
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-400">Marked Event Location on Map</h3>
            <span class="text-[11px] font-mono text-slate-500">${Number(comp.lat ?? comp.latitude ?? 15.8497).toFixed(4)}, ${Number(comp.lng ?? comp.longitude ?? 74.4977).toFixed(4)}</span>
          </div>
          <div id="event-detail-leaflet-map" class="w-full h-44 rounded-2xl overflow-hidden border border-slate-200 z-0"></div>
        </div>

        <div class="flex items-center justify-between gap-3 pt-2">
          <button type="button" onclick="window.SportSphere.openReportModal('${comp.id}', '${String(comp.title || '').replace(/'/g, "\\'")}')" class="px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <span class="material-symbols-outlined text-sm">flag</span> Report Fairness
          </button>
          <div class="flex items-center gap-2">
            <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer">
              Close
            </button>
            <button type="button" onclick="window.SportSphere.openRegistrationModal('${comp.id}')" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md cursor-pointer">
              Register Now
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  setTimeout(() => {
    const detailMapEl = document.getElementById('event-detail-leaflet-map');
    if (!detailMapEl) return;
    const evLat = Number(comp.lat ?? comp.latitude ?? state.userLocation?.latitude ?? 15.8497);
    const evLng = Number(comp.lng ?? comp.longitude ?? state.userLocation?.longitude ?? 74.4977);
    const dMap = L.map(detailMapEl).setView([evLat, evLng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(dMap);
    L.circleMarker([evLat, evLng], {
      radius: 9,
      color: '#ffffff',
      weight: 3,
      fillColor: '#dc2626',
      fillOpacity: 1,
    })
      .addTo(dMap)
      .bindPopup(`<strong>${comp.title}</strong><br/>${comp.venue || ''}`)
      .openPopup();
    dMap.invalidateSize();
  }, 120);
}

export function setNearbyRadius(km) {
  state.nearbyRadiusKm = km;
  renderActiveTab();
}

// Open Competition Registration Modal
export function openRegistrationModal(compId) {
  const comp = state.competitions.find(c => c.id === compId);
  if (!comp) return;

  const feeNum = Number(
    comp.feeAmount ??
      (String(comp.entryFee || '').toLowerCase().includes('free')
        ? 0
        : parseFloat(String(comp.entryFee || '0').replace(/[^0-9.]/g, '')) || 0)
  );
  const isPaid = feeNum > 0;
  const collectionMethod = comp.paymentCollectionMethod || 'both';
  const allowRazorpay = collectionMethod === 'razorpay' || collectionMethod === 'both';
  const allowUpiQr = collectionMethod === 'upi_qr' || collectionMethod === 'both';
  const defaultMethod = allowRazorpay ? 'razorpay' : 'upi_qr';
  const payeeName = comp.paymentAccountName || comp.organizerName || comp.organizer || 'Verified Tournament Organizer';

  state.activeModalComp = { ...comp, feeAmount: feeNum };
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  modalContainer.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in">
      <div class="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-5 max-h-[92vh] overflow-y-auto">
        <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700 cursor-pointer">
          <span class="material-symbols-outlined">close</span>
        </button>

        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <span class="material-symbols-outlined text-2xl">app_registration</span>
          </div>
          <div>
            <span class="text-xs font-bold uppercase tracking-wider text-emerald-700">${comp.category} Circuit</span>
            <h2 class="text-lg font-black text-slate-900">${comp.title}</h2>
          </div>
        </div>

        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1">
          <div class="flex justify-between">
            <span class="text-slate-500">Date Range:</span>
            <span class="font-bold text-slate-800">${comp.dateRange}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">Venue:</span>
            <span class="font-bold text-slate-800">${comp.venue}${comp.city ? `, ${comp.city}` : ''}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">Organizer Contact:</span>
            <span class="font-bold text-emerald-700">${comp.contactInfo || comp.organizerName || 'Verified Organizer'}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">Registration Fee:</span>
            <span class="font-bold ${isPaid ? 'text-emerald-700' : 'text-emerald-600'}">${isPaid ? `₹${feeNum}` : 'Free Entry'}</span>
          </div>
        </div>

        <form id="registration-form" onsubmit="window.SportSphere.handleRegistrationSubmit(event)" class="space-y-4 text-xs">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Athlete / Squad Representative Name</label>
            <input type="text" id="reg-athlete-name" value="${state.athleteProfile?.profile?.name || 'Student Athlete'}" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Varsity ID / AFI UID</label>
              <input type="text" id="reg-athlete-uid" value="BCU-ATH-0941" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Event Category / Division</label>
              <select id="reg-category" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                <option value="${comp.category || 'Open'} Division">${comp.category || 'Open'} Division</option>
                <option value="400m Varsity Men (Individual)">400m Varsity Men (Individual)</option>
                <option value="100m Dash (Individual)">100m Dash (Individual)</option>
                <option value="200m Open Sprint">200m Open Sprint</option>
              </select>
            </div>
          </div>

          ${isPaid ? `
            <!-- SECURED PAYMENT GATEWAY (RAZORPAY + UPI QR) -->
            <div class="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-3">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-emerald-700 text-lg">verified_user</span>
                  <span class="font-extrabold text-slate-900">Secured Payment Gateway</span>
                </div>
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  <span class="material-symbols-outlined text-[12px]">lock</span>
                  256-Bit SSL • PCI-DSS
                </span>
              </div>

              <!-- Payment Method Selector -->
              <input type="hidden" id="reg-payment-method" value="${defaultMethod}" />
              ${allowRazorpay && allowUpiQr ? `
                <div class="grid grid-cols-2 gap-2">
                  <button type="button" id="pm-btn-razorpay" onclick="window.SportSphere.selectRegPaymentMethod('razorpay')" class="p-2.5 rounded-xl border-2 border-emerald-600 bg-white text-left transition-all cursor-pointer shadow-xs">
                    <div class="flex items-center justify-between gap-1">
                      <span class="font-extrabold text-slate-900 text-xs">Razorpay</span>
                      <span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold uppercase">Instant</span>
                    </div>
                    <div class="text-[10px] text-slate-500 mt-0.5">Cards, UPI, NetBanking</div>
                  </button>
                  <button type="button" id="pm-btn-upi" onclick="window.SportSphere.selectRegPaymentMethod('upi_qr')" class="p-2.5 rounded-xl border border-slate-200 bg-white/70 text-left transition-all cursor-pointer hover:border-emerald-300">
                    <div class="flex items-center justify-between gap-1">
                      <span class="font-extrabold text-slate-900 text-xs">UPI QR Scanner</span>
                      <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase">UTR</span>
                    </div>
                    <div class="text-[10px] text-slate-500 mt-0.5">Scan Organizer QR</div>
                  </button>
                </div>
              ` : ''}

              <!-- Panel A: Razorpay Checkout -->
              <div id="reg-panel-razorpay" class="${defaultMethod === 'razorpay' ? '' : 'hidden'} bg-white rounded-2xl border border-emerald-200/80 p-4 space-y-2.5">
                <div class="flex items-center justify-between">
                  <div>
                    <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Payable via Razorpay</div>
                    <div class="text-sm font-black text-slate-900">${payeeName}</div>
                  </div>
                  <div class="text-right">
                    <div class="text-lg font-black text-emerald-700">₹${feeNum}</div>
                    <div class="text-[10px] font-semibold text-slate-500">INR • No Hidden Fees</div>
                  </div>
                </div>
                <p class="text-[11px] text-slate-600 leading-relaxed">
                  Click <strong>Pay ₹${feeNum} with Razorpay</strong> below to complete payment via UPI, Debit/Credit Card, or NetBanking with automatic signature verification and instant Organizer notification.
                </p>
              </div>

              <!-- Panel B: Organizer UPI QR Scanner -->
              <div id="reg-panel-upi" class="${defaultMethod === 'upi_qr' ? '' : 'hidden'} space-y-3">
                <div class="bg-white rounded-2xl border border-emerald-200/80 p-3.5 flex flex-col sm:flex-row items-center gap-4">
                  ${comp.paymentQrUrl ? `
                    <div class="shrink-0 p-2 rounded-xl bg-white border border-slate-200 shadow-xs text-center">
                      <img src="${comp.paymentQrUrl}" alt="Organizer Payment QR Scanner" class="w-32 h-32 object-contain mx-auto rounded-lg" />
                      <span class="block text-[10px] font-bold text-emerald-700 mt-1">Scan with any UPI App</span>
                    </div>
                  ` : `
                    <div class="w-32 h-32 shrink-0 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex flex-col items-center justify-center text-center p-2 text-slate-500">
                      <span class="material-symbols-outlined text-2xl text-slate-400">qr_code_2</span>
                      <span class="text-[10px] font-semibold mt-1">Pay via Official UPI / Desk</span>
                    </div>
                  `}

                  <div class="flex-1 min-w-0 space-y-1.5 text-center sm:text-left">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Payee Account</div>
                    <div class="text-sm font-black text-slate-900 truncate">${payeeName}</div>
                    <div class="text-lg font-black text-emerald-700">Amount: ₹${feeNum}</div>
                    ${comp.paymentUpiId ? `
                      <div class="flex items-center justify-center sm:justify-start gap-1.5 pt-0.5">
                        <code class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono text-[11px]">${comp.paymentUpiId}</code>
                        <button type="button" onclick="navigator.clipboard?.writeText('${comp.paymentUpiId}'); window.SportSphere.showToast('UPI ID copied!', 'info')" class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold cursor-pointer">Copy</button>
                      </div>
                    ` : ''}
                    <p class="text-[10px] text-slate-500 leading-relaxed pt-1">
                      Pay via GPay, PhonePe, Paytm, or BHIM. Your organizer is notified immediately upon submission.
                    </p>
                  </div>
                </div>

                <div>
                  <label class="block font-bold text-slate-800 mb-1">UPI Transaction / UTR Reference ID *</label>
                  <input type="text" id="reg-utr-ref" ${defaultMethod === 'upi_qr' ? 'required' : ''} minlength="6" placeholder="e.g. 412895632104 (12-digit UTR)" class="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>

                <div>
                  <label class="block font-bold text-slate-700 mb-1">Payment Screenshot Proof (Optional)</label>
                  <input type="file" id="reg-payment-proof" accept="image/png,image/jpeg,image/webp" class="w-full px-3 py-2 rounded-xl border border-dashed border-emerald-300 bg-white text-[11px] file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-emerald-600 file:text-white file:font-bold cursor-pointer" />
                </div>
              </div>
            </div>
          ` : `
            <div class="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-emerald-800">
              <span class="material-symbols-outlined text-lg text-emerald-600">check_circle</span>
              <span><strong>Free Registration:</strong> No payment or scanner required for this event.</span>
            </div>
          `}

          <div class="flex items-center gap-2 pt-1">
            <input type="checkbox" id="reg-waiver" required checked class="rounded text-emerald-600 focus:ring-emerald-500" />
            <label for="reg-waiver" class="text-slate-600">I confirm adherence to AIU medical eligibility and anti-doping regulations.</label>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3">
            <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer">
              Cancel
            </button>
            <button type="submit" id="reg-submit-btn" class="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-md cursor-pointer">
              ${isPaid ? (defaultMethod === 'razorpay' ? `Pay ₹${feeNum} with Razorpay` : `Verify Payment (₹${feeNum}) & Submit`) : 'Confirm & Submit Registration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

export function subscribeFirestorePublishedEvents() {
  if (!fbDb) return;
  try {
    const q = query(
      collection(fbDb, 'events'),
      where('publicationStatus', '==', 'published')
    );
    onSnapshot(q, (snap) => {
      const firestoreComps = snap.docs.map((docSnap) => {
        const ev = docSnap.data();
        return {
          id: docSnap.id,
          title: ev.title || 'Untitled Event',
          sport: ev.sport || 'Football',
          category: ev.sport || 'Football',
          level: ev.circuitTier || 'District',
          circuitTier: ev.circuitTier || 'District',
          venue: ev.venue || 'Sanctioned Arena',
          city: ev.city || ev.district || 'Belagavi',
          district: ev.district || '',
          state: ev.state || '',
          lat: Number(ev.latitude || ev.lat) || undefined,
          lng: Number(ev.longitude || ev.lng) || undefined,
          latitude: Number(ev.latitude || ev.lat) || undefined,
          longitude: Number(ev.longitude || ev.lng) || undefined,
          location: [ev.city, ev.state].filter(Boolean).join(', ') || ev.venue || 'India',
          dateRange: ev.date || 'Upcoming',
          registrationStartDate: ev.registrationStartDate || ev.date || '',
          registrationDeadline: ev.registrationDeadline || ev.date || '',
          deadline: ev.registrationDeadline || ev.date || 'Open',
          startTime: ev.startTime || '',
          endTime: ev.endTime || '',
          entryFee: ev.fee || (Number(ev.feeAmount || 0) === 0 ? 'Free' : `₹${Number(ev.feeAmount || 0)}`),
          feeAmount: Number(ev.feeAmount || 0),
          paymentCollectionMethod: ev.paymentCollectionMethod || 'both',
          paymentQrUrl: ev.paymentQrUrl || '',
          paymentUpiId: ev.paymentUpiId || '',
          paymentAccountName: ev.paymentAccountName || ev.organizerName || 'Verified Organizer',
          organizer: ev.organizerName || ev.organizationId || 'Verified Organizer',
          organizerName: ev.organizerName || ev.organizationId || 'Verified Organizer',
          organizationId: ev.organizationId || '',
          organizerId: ev.organizerId || '',
          participationType: ev.participationType || 'Team',
          ageGroup: ev.ageGroup || 'Open',
          genderCategory: ev.genderCategory || 'Open',
          contactInfo: ev.contactInfo || '',
          registeredCount: Number(ev.registeredCount || 0),
          totalCapacity: Number(ev.totalCapacity || 32),
          maxSlots: Number(ev.totalCapacity || 32),
          matchScore: 95,
          distanceKm: 12,
          verified: true,
          image: (ev.posterMediaType !== 'video' && ev.posterUrl)
            ? ev.posterUrl
            : 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80',
          description: ev.description || '',
          posterUrl: ev.posterUrl || '',
          posterMediaType: ev.posterMediaType || 'image',
          eligibility: ev.eligibility || '',
          status: 'published',
        };
      });

      if (!Array.isArray(state.competitions)) state.competitions = [];
      const fsIds = new Set(firestoreComps.map((c) => c.id));
      const nonFs = state.competitions.filter((c) => !fsIds.has(c.id));
      state.competitions = [...firestoreComps, ...nonFs];
      updateAllDistances();
      if (state.activeTab === 'discover' || state.activeTab === 'overview' || state.activeTab === 'registrations') {
        renderActiveTab();
      }
    });
  } catch (err) {
    console.warn('Firestore published events listener error:', err);
  }
}

let followsUnsub = null;
export function subscribeFirestoreFollows() {
  if (!fbDb) return;
  try {
    onSnapshot(collection(fbDb, 'users'), (snap) => {
      const list = [];
      snap.forEach((docSnap) => {
        const u = docSnap.data();
        const roles = Array.isArray(u.roles) ? u.roles : [u.role || 'athlete'];
        if (roles.some((r) => String(r).toLowerCase() === 'athlete')) {
          const p = u.profile || {};
          list.push({
            uid: docSnap.id,
            name: p.name || u.displayName || u.name || 'Athlete',
            handle: p.handle || '',
            headline: p.headline || '',
            sport: (Array.isArray(p.scoutingRoles) && p.scoutingRoles[0]) || u.sport || 'Athletics',
            institution: p.institution || u.college || 'Varsity Sports Hub',
            location: p.location || '',
            avatar: p.avatar || u.photoURL || '',
          });
        }
      });
      state.athletesDirectory = list;
      if (state.activeTab === 'discover' && state.searchQuery) {
        renderDiscoverView();
      }
    });
  } catch {}
  if (followsUnsub) followsUnsub();
  try {
    followsUnsub = onSnapshot(collection(fbDb, 'follows'), (snap) => {
      state.follows = snap.docs.map((d) => ({
        id: d.id,
        followerUid: d.data().followerUid || '',
        targetUid: d.data().targetUid || '',
        targetName: d.data().targetName || '',
        targetRole: d.data().targetRole || 'athlete',
      }));
      if (state.activeTab === 'profile') {
        renderActiveTab();
      }
    });
  } catch (err) {
    console.warn('Firestore follows listener error:', err);
  }
}

export async function toggleFollowUser(targetUid, targetName, targetRole = 'athlete') {
  if (!fbDb || !fbAuth?.currentUser) {
    showToast('Please sign in with Firebase Auth to follow users.', 'error');
    return;
  }
  const myUid = fbAuth.currentUser.uid;
  const safeTarget = String(targetUid || targetName || 'user').replace(/[^a-zA-Z0-9_-]/g, '_');
  const docId = `${myUid}_${safeTarget}`;
  const already = (state.follows || []).some(
    (f) => f.followerUid === myUid && f.targetUid === targetUid
  );
  try {
    if (already) {
      await deleteDoc(doc(fbDb, 'follows', docId));
      showToast(`Unfollowed ${targetName}`, 'info');
    } else {
      await setDoc(doc(fbDb, 'follows', docId), {
        followerUid: myUid,
        followerName: fbAuth.currentUser.displayName || state.athleteProfile?.profile?.name || 'Athlete',
        followerRole: 'athlete',
        targetUid,
        targetName,
        targetRole,
        createdAt: serverTimestamp(),
      });
      showToast(`Following ${targetName}!`, 'info');
    }
  } catch (err) {
    showToast(err?.message || 'Could not update follow status.', 'error');
  }
}

let notifUnsub = null;
let globalNotifUnsub = null;
export function subscribeFirestoreScholarships() {
  if (!fbDb) return;
  try {
    onSnapshot(collection(fbDb, 'scholarships'), (snap) => {
      const fsSchs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (!Array.isArray(state.scholarships)) state.scholarships = [];
      const fsIds = new Set(fsSchs.map((s) => s.id));
      const nonFs = state.scholarships.filter((s) => !fsIds.has(s.id));
      state.scholarships = [...fsSchs, ...nonFs];
      if (state.activeTab === 'scholarships') {
        renderActiveTab();
      }
    });
  } catch (err) {
    console.warn('Firestore scholarships listener error:', err);
  }
}

export function subscribeFirestoreAthleteNotifications() {
  if (!fbDb) return;
  const uid = fbAuth?.currentUser?.uid;
  if (!uid) {
    state.organizerNotifications = [];
    return;
  }
  if (notifUnsub) notifUnsub();
  if (globalNotifUnsub) globalNotifUnsub();

  let personalList = [];
  let globalList = [];
  const mergeAndRender = () => {
    const map = new Map();
    [...personalList, ...globalList].forEach((item) => map.set(item.id, item));
    state.organizerNotifications = Array.from(map.values()).sort((a, b) => b.ms - a.ms);
    updateNotificationBadge();
    if (state.activeTab === 'registrations' || state.activeTab === 'overview' || state.activeTab === 'scholarships') {
      renderActiveTab();
    }
  };

  const mapDoc = (d) => {
    const data = d.data();
    const ms = data.createdAt?.toDate ? data.createdAt.toDate().getTime() : Date.now();
    return {
      id: d.id,
      ms,
      title: data.title || 'Update',
      message: data.message || '',
      eventTitle: data.eventTitle || 'SportSync Update',
      organizerName: data.organizerName || 'SportSync Admin',
      read: Boolean(data.read),
      createdAtStr: data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : 'Just now',
    };
  };

  try {
    notifUnsub = onSnapshot(
      query(collection(fbDb, 'notifications'), where('recipientId', '==', uid)),
      (snap) => {
        personalList = snap.docs.map(mapDoc);
        mergeAndRender();
      }
    );
    globalNotifUnsub = onSnapshot(
      query(collection(fbDb, 'notifications'), where('recipientId', '==', 'ALL_ATHLETES')),
      (snap) => {
        globalList = snap.docs.map(mapDoc);
        mergeAndRender();
      }
    );
  } catch (err) {
    console.warn('Firestore notifications listener error:', err);
  }
}

export function openScholarshipApplyModal(schId) {
  const sch = (state.scholarships || []).find((s) => s.id === schId);
  if (!sch) return;
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  const reqDocs = Array.isArray(sch.requiredDocuments) && sch.requiredDocuments.length > 0
    ? sch.requiredDocuments
    : [
        'Aadhaar Card / Govt Photo ID',
        'Domicile / Residence Certificate',
        'Family Income Certificate',
        'Bonafide Student / College ID & Marksheet',
        'Verified Sports Merit Certificate',
        'Aadhaar-Seeded Bank Passbook (DBT)',
      ];

  modalContainer.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
      <form onsubmit="window.SportSphere.submitScholarshipApplication(event, '${sch.id}')" class="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4 max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <span class="text-[10px] font-black uppercase text-blue-600">${sch.authorityType || 'Govt Scholarship'} • ${sch.schemeCode || 'OFFICIAL'}</span>
            <h2 class="text-lg font-black text-slate-900">${sch.title}</h2>
            <p class="text-xs text-slate-500">${sch.provider} • ${sch.grant}</p>
          </div>
          <button type="button" onclick="window.SportSphere.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer">
            <span class="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
          <div><span class="text-slate-400 block">Age Limit</span><strong class="text-slate-800">${sch.ageLimit || 'Open'}</strong></div>
          <div><span class="text-slate-400 block">Family Income Cap</span><strong class="text-slate-800">${sch.incomeLimit || 'As per Govt norms'}</strong></div>
          <div class="sm:col-span-2"><span class="text-slate-400 block">Eligibility</span><strong class="text-slate-800">${sch.eligibility}</strong></div>
        </div>

        <div class="space-y-3 text-xs">
          <h3 class="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">Mandatory Government Documents Verification (Direct Upload)</h3>
          ${reqDocs.map((docLabel, idx) => `
            <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
              <label class="block font-bold text-slate-800">${idx + 1}. ${docLabel} *</label>
              <input type="file" required accept=".pdf,image/png,image/jpeg,image/webp" data-doc-label="${docLabel}" class="sch-doc-file w-full px-3 py-2 rounded-lg border border-dashed border-blue-300 bg-white text-[11px] file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-bold cursor-pointer" />
              <p class="text-[10px] text-slate-400">Upload PDF, JPG, PNG, or WEBP directly from your device (no link needed).</p>
            </div>
          `).join('')}
        </div>

        <div class="text-xs">
          <label class="block font-bold text-slate-700 mb-1">Sports Achievements & Bank DBT Confirmation *</label>
          <textarea id="sch-achievements-summary" rows="2" required placeholder="Mention State/National medals and confirm Aadhaar-linked DBT bank account..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"></textarea>
        </div>

        <div class="flex items-center justify-end gap-2 pt-2">
          <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer">Cancel</button>
          <button type="submit" id="sch-submit-btn" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm cursor-pointer">Upload & Submit Application</button>
        </div>
      </form>
    </div>
  `;
}

export async function submitScholarshipApplication(e, schId) {
  e.preventDefault();
  if (!fbDb || !fbAuth?.currentUser) {
    showToast('Please sign in with Firebase Auth to apply.', 'error');
    return;
  }
  const sch = (state.scholarships || []).find((s) => s.id === schId);
  const fileInputs = Array.from(document.querySelectorAll('.sch-doc-file'));
  const summary = document.getElementById('sch-achievements-summary')?.value?.trim() || '';
  const submitBtn = document.getElementById('sch-submit-btn');

  for (const inp of fileInputs) {
    if (!inp.files?.[0]) {
      showToast(`Please choose a file for ${inp.dataset.docLabel}.`, 'error');
      return;
    }
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Uploading Documents...';
  }

  try {
    const cfg = getCloudinaryConfig();
    const proofUrls = [];
    for (const inp of fileInputs) {
      const file = inp.files[0];
      const fd = new FormData();
      fd.append('file', file);
      fd.append('upload_preset', cfg.uploadPreset || 'sportsync_highlights');
      fd.append('folder', 'sportsync/scholarship_docs');
      const upRes = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName || 'ksh8nmnu'}/auto/upload`, {
        method: 'POST',
        body: fd,
      });
      const upData = await upRes.json();
      if (!upRes.ok || !upData.secure_url) {
        throw new Error(upData?.error?.message || `Failed to upload ${inp.dataset.docLabel}`);
      }
      proofUrls.push(`${inp.dataset.docLabel}: ${upData.secure_url}`);
    }

    await addDoc(collection(fbDb, 'scholarshipApplications'), {
      scholarshipId: schId,
      scholarshipTitle: sch?.title || 'Scholarship Grant',
      athleteId: fbAuth.currentUser.uid,
      athleteUid: fbAuth.currentUser.uid,
      athleteName: fbAuth.currentUser.displayName || state.athleteProfile?.profile?.name || 'Athlete',
      athleteEmail: fbAuth.currentUser.email || '',
      sport: sch?.sport || state.athleteProfile?.profile?.sport || 'All Sports',
      institution: state.athleteProfile?.profile?.institution || 'Collegiate Varsity',
      achievementsSummary: summary,
      proofUrls,
      status: 'pending',
      appliedAt: new Date().toISOString(),
    });
    closeModal();
    showToast('Scholarship application & Govt documents submitted to Admin for verification!', 'info');
  } catch (err) {
    showToast(err?.message || 'Failed to submit scholarship application.', 'error');
  }
}

function updateNotificationBadge() {
  const badge = document.getElementById('header-notif-badge');
  if (!badge) return;
  const unread = (state.organizerNotifications || []).filter((n) => !n.read).length;
  if (unread > 0) {
    badge.textContent = unread > 99 ? '99+' : String(unread);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

export function openReportModal(targetId = 'general', targetName = '', defaultRole = 'athlete') {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  modalContainer.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
      <form onsubmit="window.SportSphere.submitFairnessReport(event)" class="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4 max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <span class="material-symbols-outlined">flag</span>
            </div>
            <div>
              <h2 class="text-base font-black text-slate-900">Report Fairness / Integrity Issue</h2>
              <p class="text-[11px] text-slate-500">Sent directly to Admin Console for verification</p>
            </div>
          </div>
          <button type="button" onclick="window.SportSphere.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer">
            <span class="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <input type="hidden" id="report-target-id" value="${targetId}" />

        <div class="text-xs">
          <label class="block font-bold text-slate-700 mb-1">Who / What are you reporting? *</label>
          <select id="report-target-role" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500">
            <option value="athlete" ${defaultRole === 'athlete' ? 'selected' : ''}>Athlete (Athlete-to-Athlete Report)</option>
            <option value="coach" ${defaultRole === 'coach' ? 'selected' : ''}>Coach</option>
            <option value="organizer" ${defaultRole === 'organizer' ? 'selected' : ''}>Organizer / Event</option>
            <option value="match" ${defaultRole === 'match' ? 'selected' : ''}>Match / Scoring Result</option>
          </select>
        </div>

        <div class="space-y-2 text-xs">
          <label class="block font-bold text-slate-700">Select Reason for Fairness Review *</label>
          <div class="space-y-2">
            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input type="radio" name="reportCategory" value="misleading_record" checked class="text-amber-600" />
              <div>
                <div class="font-bold text-slate-900">Unfair Match / Scoring Bias</div>
                <div class="text-[11px] text-slate-500">Manipulated results, biased officiating, or altered leaderboard</div>
              </div>
            </label>
            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input type="radio" name="reportCategory" value="fake_tournament" class="text-amber-600" />
              <div>
                <div class="font-bold text-slate-900">Fake or Fraudulent Tournament</div>
                <div class="text-[11px] text-slate-500">Misleading event details, fake organizer, or fee scam</div>
              </div>
            </label>
            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input type="radio" name="reportCategory" value="fake_profile" class="text-amber-600" />
              <div>
                <div class="font-bold text-slate-900">Eligibility / Age / Identity Fraud</div>
                <div class="text-[11px] text-slate-500">Impersonation or ineligible participant competing</div>
              </div>
            </label>
            <label class="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input type="radio" name="reportCategory" value="harassment" class="text-amber-600" />
              <div>
                <div class="font-bold text-slate-900">Harassment / Unsportsmanlike Conduct</div>
                <div class="text-[11px] text-slate-500">Abuse, threats, or rule violations</div>
              </div>
            </label>
          </div>
        </div>

        <div class="text-xs">
          <label class="block font-bold text-slate-700 mb-1">Event / User / Match Name *</label>
          <input type="text" id="report-target-name" required value="${targetName}" placeholder="e.g., Inter-Collegiate Football Cup or Player Name" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500" />
        </div>

        <div class="text-xs">
          <label class="block font-bold text-slate-700 mb-1">Details & Evidence Notes *</label>
          <textarea id="report-description" rows="3" required placeholder="Describe what happened so Admin can verify..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"></textarea>
        </div>

        <div class="flex items-center justify-end gap-2 pt-2">
          <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer">Cancel</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm cursor-pointer">Submit to Admin</button>
        </div>
      </form>
    </div>
  `;
}

export async function submitFairnessReport(e) {
  e.preventDefault();
  if (!fbDb || !fbAuth?.currentUser) {
    showToast('Please sign in with Firebase Auth to submit a report.', 'error');
    return;
  }
  const category = document.querySelector('input[name="reportCategory"]:checked')?.value || 'misleading_record';
  const targetRole = document.getElementById('report-target-role')?.value || 'athlete';
  const targetId = document.getElementById('report-target-id')?.value || 'general';
  const targetName = document.getElementById('report-target-name')?.value?.trim() || 'SportSync Entity';
  const description = document.getElementById('report-description')?.value?.trim() || '';
  if (!description) return;

  try {
    await addDoc(collection(fbDb, 'reports'), {
      reporterId: fbAuth.currentUser.uid,
      reporterRole: state.currentRole || 'athlete',
      reporterName: fbAuth.currentUser.displayName || state.athleteProfile?.profile?.name || 'Athlete',
      reporterEmail: fbAuth.currentUser.email || '',
      targetRole,
      category,
      priority: category === 'fake_tournament' || category === 'harassment' ? 'urgent' : 'high',
      targetEntityId: targetId,
      targetEntityName: `${targetName} (${targetRole})`,
      description,
      status: 'open',
      createdAt: serverTimestamp(),
    });
    closeModal();
    showToast('Fairness report submitted to Admin for verification.', 'info');
  } catch (err) {
    showToast(err?.message || 'Failed to submit report.', 'error');
  }
}

export function openNotificationsModal() {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;
  const items = state.organizerNotifications || [];
  const unreadCount = items.filter((n) => !n.read).length;

  modalContainer.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
      <div class="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4 max-h-[85vh] flex flex-col">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <span class="material-symbols-outlined">notifications</span>
            </div>
            <div>
              <h2 class="text-base font-black text-slate-900">Organizer Announcements</h2>
              <p class="text-[11px] text-slate-500">${unreadCount} unread notification(s)</p>
            </div>
          </div>
          <button onclick="window.SportSphere.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer">
            <span class="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <div class="space-y-3 overflow-y-auto flex-1 pr-1">
          ${items.length === 0
            ? `<div class="text-center py-10 text-xs text-slate-400">No announcements for your registered events yet.</div>`
            : items.map((n) => `
                <div class="p-4 rounded-2xl border ${n.read ? 'bg-slate-50 border-slate-200' : 'bg-blue-50/70 border-blue-200'} space-y-1.5">
                  <div class="flex items-start justify-between gap-2">
                    <div class="font-bold text-slate-900 text-sm">${n.title}</div>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${n.read ? 'bg-slate-200 text-slate-600' : 'bg-blue-600 text-white'}">${n.read ? 'Read' : 'Unread'}</span>
                  </div>
                  <div class="text-[11px] font-semibold text-blue-700">${n.eventTitle} • By ${n.organizerName}</div>
                  <p class="text-xs text-slate-600 leading-relaxed">${n.message}</p>
                  <div class="flex items-center justify-between pt-1">
                    <span class="text-[10px] text-slate-400">${n.createdAtStr}</span>
                    ${!n.read ? `
                      <button onclick="window.SportSphere.markOrganizerNotificationRead('${n.id}'); window.SportSphere.openNotificationsModal();" class="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-700 text-[11px] font-bold hover:bg-blue-50 cursor-pointer">
                        Mark as Read
                      </button>
                    ` : ''}
                  </div>
                </div>
              `).join('')
          }
        </div>
      </div>
    </div>
  `;
}

export async function markOrganizerNotificationRead(notifId) {
  if (!fbDb || !notifId) return;
  try {
    await updateDoc(doc(fbDb, 'notifications', notifId), { read: true });
  } catch {}
}

// Handle Registration Submit using native Fetch API + Firestore
export function selectRegPaymentMethod(method) {
  const hidden = document.getElementById('reg-payment-method');
  const rzpPanel = document.getElementById('reg-panel-razorpay');
  const upiPanel = document.getElementById('reg-panel-upi');
  const rzpBtn = document.getElementById('pm-btn-razorpay');
  const upiBtn = document.getElementById('pm-btn-upi');
  const utrInput = document.getElementById('reg-utr-ref');
  const submitBtn = document.getElementById('reg-submit-btn');
  const feeNum = Number(state.activeModalComp?.feeAmount || 0);

  if (hidden) hidden.value = method;
  if (method === 'razorpay') {
    rzpPanel?.classList.remove('hidden');
    upiPanel?.classList.add('hidden');
    if (rzpBtn) rzpBtn.className = 'p-2.5 rounded-xl border-2 border-emerald-600 bg-white text-left transition-all cursor-pointer shadow-xs';
    if (upiBtn) upiBtn.className = 'p-2.5 rounded-xl border border-slate-200 bg-white/70 text-left transition-all cursor-pointer hover:border-emerald-300';
    if (utrInput) utrInput.required = false;
    if (submitBtn && feeNum > 0) submitBtn.textContent = `Pay ₹${feeNum} with Razorpay`;
  } else {
    rzpPanel?.classList.add('hidden');
    upiPanel?.classList.remove('hidden');
    if (upiBtn) upiBtn.className = 'p-2.5 rounded-xl border-2 border-emerald-600 bg-white text-left transition-all cursor-pointer shadow-xs';
    if (rzpBtn) rzpBtn.className = 'p-2.5 rounded-xl border border-slate-200 bg-white/70 text-left transition-all cursor-pointer hover:border-emerald-300';
    if (utrInput) utrInput.required = true;
    if (submitBtn && feeNum > 0) submitBtn.textContent = `Verify Payment (₹${feeNum}) & Submit`;
  }
}

async function processRazorpayPayment({ amount, comp, athleteName, athleteEmail }) {
  let orderResp = null;
  try {
    const res = await fetch('http://localhost:5000/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount,
        eventId: comp.id,
        eventTitle: comp.title,
        athleteName,
        athleteEmail,
      }),
    });
    if (res.ok) {
      orderResp = await res.json();
    }
  } catch {
    // Fallback to sandbox if backend is offline
  }

  if (orderResp?.mode === 'live' && orderResp?.keyId && orderResp?.order?.id && typeof window.Razorpay === 'function') {
    return new Promise((resolve, reject) => {
      const rzp = new window.Razorpay({
        key: orderResp.keyId,
        amount: orderResp.order.amount,
        currency: orderResp.order.currency || 'INR',
        name: 'SportSync Athletics',
        description: comp.title || 'Tournament Entry Fee',
        order_id: orderResp.order.id,
        prefill: {
          name: athleteName,
          email: athleteEmail,
        },
        theme: { color: '#059669' },
        handler: async (response) => {
          try {
            const verifyRes = await fetch('http://localhost:5000/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                mode: 'live',
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.verified) {
              reject(new Error(verifyData.error || 'Razorpay signature verification failed.'));
              return;
            }
            resolve({
              paymentId: response.razorpay_payment_id,
              paymentMethod: 'Razorpay',
            });
          } catch (err) {
            reject(err);
          }
        },
        modal: {
          ondismiss: () => reject(new Error('Razorpay checkout was cancelled.')),
        },
      });
      rzp.on('payment.failed', (resp) => {
        reject(new Error(resp?.error?.description || 'Razorpay payment failed.'));
      });
      rzp.open();
    });
  }

  // Sandbox Checkout Modal when RAZORPAY_KEY_ID/SECRET are not yet set in backend/.env
  const sandboxOrderId = orderResp?.order?.id || `order_sandbox_${Date.now()}`;
  return new Promise((resolve, reject) => {
    const overlay = document.createElement('div');
    overlay.id = 'rzp-sandbox-overlay';
    overlay.className = 'fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in';

    const qrData = encodeURIComponent(`upi://pay?pa=sportsync@razorpay&pn=SportSync%20Athletics&am=${amount}&cu=INR&tn=${encodeURIComponent(comp.title || 'Tournament Fee')}`);
    const qrImgUrl = comp.paymentQrUrl || `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${qrData}`;

    overlay.innerHTML = `
      <div class="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-slide-up">
        <!-- Razorpay-style Header -->
        <div class="bg-gradient-to-r from-[#072654] to-[#0B3B82] text-white p-5 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center font-black text-lg">R</div>
            <div>
              <div class="text-sm font-extrabold tracking-tight">SportSync Athletics</div>
              <div class="text-[11px] text-sky-200 truncate max-w-[210px]">${comp.title || 'Tournament Entry'}</div>
            </div>
          </div>
          <div class="text-right">
            <div class="text-lg font-black">₹${amount}</div>
            <span class="inline-block px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[9px] font-bold uppercase tracking-wider">Test Sandbox</span>
          </div>
        </div>

        <div class="p-5 space-y-4 text-xs">
          <!-- Method Tabs -->
          <div class="grid grid-cols-3 gap-2">
            <button type="button" data-rzp-tab="upi" class="rzp-tab-btn py-2 px-2 rounded-xl border-2 border-[#0B3B82] bg-blue-50 text-[#0B3B82] font-bold cursor-pointer">UPI / QR</button>
            <button type="button" data-rzp-tab="card" class="rzp-tab-btn py-2 px-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-semibold cursor-pointer">Card</button>
            <button type="button" data-rzp-tab="netbanking" class="rzp-tab-btn py-2 px-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-semibold cursor-pointer">NetBanking</button>
          </div>

          <!-- Tab: UPI / QR -->
          <div id="rzp-tab-upi" class="space-y-3">
            <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-4">
              <div class="p-1.5 rounded-xl bg-white border border-slate-200 shrink-0">
                <img src="${qrImgUrl}" alt="Razorpay UPI QR" class="w-28 h-28 object-contain rounded-lg" />
              </div>
              <div class="space-y-1 min-w-0">
                <div class="font-bold text-slate-900">Scan QR with any UPI App</div>
                <div class="text-[11px] text-slate-500">GPay, PhonePe, Paytm, BHIM</div>
                <div class="text-[10px] font-mono text-slate-600 bg-white px-2 py-1 rounded border border-slate-200 truncate">Order: ${sandboxOrderId}</div>
              </div>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Or enter UPI ID / VPA</label>
              <input type="text" id="rzp-sandbox-vpa" value="athlete@okicici" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-xs" />
            </div>
          </div>

          <!-- Tab: Card -->
          <div id="rzp-tab-card" class="hidden space-y-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Card Number</label>
              <input type="text" id="rzp-sandbox-card" value="4111 •••• •••• 1111" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-xs" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Expiry</label>
                <input type="text" value="12/28" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-xs" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">CVV</label>
                <input type="password" value="123" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-xs" />
              </div>
            </div>
          </div>

          <!-- Tab: NetBanking -->
          <div id="rzp-tab-netbanking" class="hidden space-y-2">
            <label class="block font-bold text-slate-700 mb-1">Select Bank</label>
            <select id="rzp-sandbox-bank" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-xs">
              <option>State Bank of India (SBI)</option>
              <option>HDFC Bank</option>
              <option>ICICI Bank</option>
              <option>Axis Bank</option>
            </select>
          </div>

          <div class="flex items-center gap-2 pt-1">
            <button type="button" id="rzp-sandbox-cancel" class="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer">
              Cancel
            </button>
            <button type="button" id="rzp-sandbox-pay" class="flex-1 py-2.5 rounded-xl bg-[#0B3B82] hover:bg-[#072654] text-white font-bold shadow-md cursor-pointer">
              Authorize &amp; Pay ₹${amount}
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    let activeSubMethod = 'UPI / QR';
    overlay.querySelectorAll('.rzp-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-rzp-tab');
        activeSubMethod = tab === 'card' ? 'Card' : tab === 'netbanking' ? 'NetBanking' : 'UPI / QR';
        overlay.querySelectorAll('.rzp-tab-btn').forEach((b) => {
          b.className = 'rzp-tab-btn py-2 px-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 font-semibold cursor-pointer';
        });
        btn.className = 'rzp-tab-btn py-2 px-2 rounded-xl border-2 border-[#0B3B82] bg-blue-50 text-[#0B3B82] font-bold cursor-pointer';
        overlay.querySelector('#rzp-tab-upi')?.classList.toggle('hidden', tab !== 'upi');
        overlay.querySelector('#rzp-tab-card')?.classList.toggle('hidden', tab !== 'card');
        overlay.querySelector('#rzp-tab-netbanking')?.classList.toggle('hidden', tab !== 'netbanking');
      });
    });

    overlay.querySelector('#rzp-sandbox-cancel')?.addEventListener('click', () => {
      overlay.remove();
      reject(new Error('Razorpay checkout was cancelled.'));
    });

    overlay.querySelector('#rzp-sandbox-pay')?.addEventListener('click', async () => {
      const payBtn = overlay.querySelector('#rzp-sandbox-pay');
      if (payBtn) {
        payBtn.disabled = true;
        payBtn.textContent = 'Verifying Payment...';
      }
      const sandboxPaymentId = `pay_rzp_test_${Math.floor(100000 + Math.random() * 900000)}`;
      try {
        await fetch('http://localhost:5000/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_order_id: sandboxOrderId,
            razorpay_payment_id: sandboxPaymentId,
            mode: 'sandbox',
          }),
        });
      } catch {
        // Non-blocking
      }
      overlay.remove();
      resolve({
        paymentId: sandboxPaymentId,
        paymentMethod: `Razorpay (${activeSubMethod} • Sandbox)`,
      });
    });
  });
}

export async function handleRegistrationSubmit(e) {
  e.preventDefault();
  const submitBtn = document.getElementById('reg-submit-btn');
  const feeNum = Number(state.activeModalComp?.feeAmount || 0);
  const isPaid = feeNum > 0;
  const selectedMethod = document.getElementById('reg-payment-method')?.value || 'razorpay';
  const utrRef = (document.getElementById('reg-utr-ref')?.value || '').trim();
  const proofFile = document.getElementById('reg-payment-proof')?.files?.[0];
  const athleteName = document.getElementById('reg-athlete-name')?.value || state.athleteProfile?.profile?.name || 'Student Athlete';
  const athleteEmail = state.athleteProfile?.profile?.email || fbAuth?.currentUser?.email || '';

  if (isPaid && selectedMethod === 'upi_qr' && utrRef.length < 6) {
    showToast('Please enter a valid UPI Transaction / UTR Reference ID (min 6 characters).', 'error');
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = isPaid
      ? selectedMethod === 'razorpay'
        ? 'Opening Razorpay Checkout...'
        : 'Verifying Payment & Submitting...'
      : 'Submitting Registration...';
  }

  let finalPaymentId = isPaid ? utrRef : 'FREE-ENTRY';
  let finalPaymentMethod = isPaid ? 'UPI QR Scanner' : 'Free';

  if (isPaid && selectedMethod === 'razorpay') {
    try {
      const rzpResult = await processRazorpayPayment({
        amount: feeNum,
        comp: state.activeModalComp,
        athleteName,
        athleteEmail,
      });
      finalPaymentId = rzpResult.paymentId;
      finalPaymentMethod = rzpResult.paymentMethod;
    } catch (rzpErr) {
      showToast(rzpErr?.message || 'Razorpay payment was not completed.', 'error');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = `Pay ₹${feeNum} with Razorpay`;
      }
      return;
    }
  }

  let paymentProofUrl = '';
  if (isPaid && selectedMethod === 'upi_qr' && proofFile) {
    try {
      const cfg = getCloudinaryConfig();
      const fd = new FormData();
      fd.append('file', proofFile);
      fd.append('upload_preset', cfg.uploadPreset || 'sportsync_highlights');
      fd.append('folder', 'sportsync/payment_proofs');
      const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName || 'ksh8nmnu'}/image/upload`, {
        method: 'POST',
        body: fd,
      });
      const uploadData = await uploadRes.json();
      if (uploadRes.ok && uploadData.secure_url) {
        paymentProofUrl = uploadData.secure_url;
      }
    } catch {
      // Non-blocking receipt upload fallback
    }
  }

  const payload = {
    competitionId: state.activeModalComp.id,
    competitionTitle: state.activeModalComp.title,
    venue: state.activeModalComp.venue,
    eventDate: state.activeModalComp.dateRange,
    category: document.getElementById('reg-category')?.value || state.activeModalComp.category,
    athleteName,
    athleteEmail,
    athleteUid: document.getElementById('reg-athlete-uid')?.value || fbAuth?.currentUser?.uid || '',
    teamOrCollege: state.athleteProfile?.profile?.institution || state.athleteProfile?.profile?.location || 'Varsity Squad',
    fee: isPaid ? `₹${feeNum} (Paid)` : 'Free',
    feeAmount: feeNum,
    feeStatus: isPaid ? 'Paid' : 'Waived',
    paymentId: finalPaymentId,
    paymentProofUrl,
    paymentMethod: finalPaymentMethod,
  };

  try {
    // Save to Firestore registrations collection scoped to eventId
    let firestoreRegId = `REG-${Date.now()}`;
    if (fbDb) {
      try {
        let resolvedOrganizerId = state.activeModalComp?.organizerId || '';
        if (!resolvedOrganizerId && payload.competitionId) {
          const evSnap = await getDoc(doc(fbDb, 'events', String(payload.competitionId))).catch(() => null);
          if (evSnap && evSnap.exists()) {
            resolvedOrganizerId = evSnap.data()?.organizerId || '';
          }
        }
        const regPayload = {
          registrationId: firestoreRegId,
          eventId: String(payload.competitionId || ''),
          eventTitle: payload.competitionTitle || '',
          organizerId: resolvedOrganizerId,
          athleteId: fbAuth?.currentUser?.uid || payload.athleteUid || 'guest_athlete',
          athleteName: payload.athleteName,
          email: payload.athleteEmail || '',
          phone: state.athleteProfile?.profile?.phone || '',
          sport: payload.category || 'Football',
          teamName: payload.teamOrCollege || 'Individual Entry',
          participationType: state.activeModalComp?.participationType || 'Team',
          feeAmount: feeNum,
          registeredAt: serverTimestamp(),
          registrationStatus: 'Pending',
          status: 'Pending',
          paymentStatus: 'Pending',
          feeStatus: isPaid ? 'Pending' : 'Waived',
          paymentId: payload.paymentId,
          paymentProofUrl,
          paymentMethod: payload.paymentMethod,
          checkedIn: false,
        };
        const regRef = await addDoc(collection(fbDb, 'registrations'), regPayload);
        firestoreRegId = regRef.id;
        await updateDoc(regRef, { registrationId: regRef.id }).catch(() => {});
        if (payload.competitionId) {
          await updateDoc(doc(fbDb, 'events', String(payload.competitionId)), {
            registeredCount: increment(1),
          }).catch(() => {});
        }
        // Notify Organizer in Firestore notifications collection
        await addDoc(collection(fbDb, 'notifications'), {
          target: 'organizers',
          organizerId: resolvedOrganizerId,
          eventId: String(payload.competitionId || ''),
          type: isPaid ? 'payment' : 'registration',
          title: isPaid
            ? `Payment Received: ₹${feeNum} from ${payload.athleteName}`
            : `New Free Registration: ${payload.athleteName}`,
          message: isPaid
            ? `${payload.competitionTitle} • UTR/Ref: ${payload.paymentId}`
            : `${payload.competitionTitle} • Free Entry`,
          paymentId: payload.paymentId,
          amount: feeNum,
          createdAt: serverTimestamp(),
          read: false,
        }).catch(() => {});
      } catch (fsErr) {
        console.warn('Firestore registration write skipped:', fsErr?.message || fsErr);
        showToast(`Saved locally, but Firestore sync failed: ${fsErr?.message || 'Sign in required'}`, 'error');
      }
    }

    const result = await SportSphereAPI.submitRegistration({ ...payload, registrationId: firestoreRegId });
    if (result.success) {
      state.athleteProfile.registrations.unshift(result.data);
      if (!Array.isArray(state.athleteProfile.upcomingEvents)) {
        state.athleteProfile.upcomingEvents = [];
      }
      state.athleteProfile.upcomingEvents.unshift({
        id: result.data.id,
        title: result.data.competitionTitle,
        dateStr: result.data.eventDate || result.data.appliedDate,
        venue: result.data.venue || 'Sanctioned Arena',
        callTime: `Bib ${result.data.bibNumber} • ${result.data.laneInfo}`,
      });
      closeModal();
      showToast(`🎉 Registration saved & synced! Bib assigned: ${result.data.bibNumber}`, 'info');
      switchTab('registrations');
    } else {
      showToast(result.message || 'Registration failed.', 'error');
    }
  } catch (err) {
    showToast('Failed to submit registration. Please try again.', 'error');
  }
}

// Open General Modals
export function openModal(type, targetId = null) {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  if (type === 'editAbout') {
    const currentBio = state.athleteProfile?.profile?.bio || '';
    modalContainer.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
        <div class="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4 max-h-[90vh] overflow-y-auto">
          <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors">
            <span class="material-symbols-outlined">close</span>
          </button>

          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-xs">
              <span class="material-symbols-outlined text-2xl">description</span>
            </div>
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-blue-600">Profile Overview</span>
              <h2 class="text-lg font-black text-slate-900">Edit About &amp; Athletic Summary</h2>
            </div>
          </div>

          <form onsubmit="window.SportSphere.handleAboutSubmit(event)" class="space-y-4 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">About &amp; Athletic Journey</label>
              <textarea id="edit-about-bio" rows="6" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-normal leading-relaxed" placeholder="Describe your athletic background, training routines, championships, and athletic goals..." required>${currentBio}</textarea>
            </div>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md flex items-center gap-1.5 transition-transform hover:scale-102">
                <span class="material-symbols-outlined text-sm">save</span>
                Save Summary
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  } else if (type === 'addExperience' || type === 'editExperience') {
    const exps = state.athleteProfile?.experience || [];
    let existing = null;
    if (type === 'editExperience' && targetId !== null) {
      existing = exps.find(e => (e.id === targetId || String(e.id) === String(targetId))) || exps[Number(targetId)] || null;
    }
    const isEdit = !!existing;

    modalContainer.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
        <div class="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4 max-h-[92vh] overflow-y-auto">
          <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors">
            <span class="material-symbols-outlined">close</span>
          </button>

          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-xs">
              <span class="material-symbols-outlined text-2xl">sports_score</span>
            </div>
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-blue-600">Career &amp; Leadership</span>
              <h2 class="text-lg font-black text-slate-900">${isEdit ? 'Edit Athletic Position' : 'Add Athletic Position'}</h2>
            </div>
          </div>

          <form onsubmit="window.SportSphere.handleExperienceSubmit(event, '${targetId !== null ? targetId : ''}')" class="space-y-3.5 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Role / Position Title</label>
              <input type="text" id="exp-role" value="${existing?.role || ''}" placeholder="e.g. Team Captain &amp; Anchor Leg (4x400m)" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Sports Organization / Club / Varsity</label>
              <input type="text" id="exp-org" value="${existing?.organization || ''}" placeholder="e.g. University Track Squad / State Athletics Association" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Competition Level *</label>
              <select id="exp-level" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold">
                <option value="Local Sports" ${(existing?.level || inferRecordLevel(existing || {})) === 'Local Sports' ? 'selected' : ''}>Local Sports</option>
                <option value="College" ${(existing?.level || inferRecordLevel(existing || {})) === 'College' ? 'selected' : ''}>College Level</option>
                <option value="University" ${(existing?.level || inferRecordLevel(existing || {})) === 'University' ? 'selected' : ''}>University Level</option>
                <option value="State" ${(existing?.level || inferRecordLevel(existing || {})) === 'State' ? 'selected' : ''}>State Level</option>
                <option value="National" ${(existing?.level || inferRecordLevel(existing || {})) === 'National' ? 'selected' : ''}>National Level</option>
              </select>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Duration / Time Period</label>
                <input type="text" id="exp-dur" value="${existing?.duration || ''}" placeholder="e.g. Jul 2023 – Present • 2 yrs" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Location / Stadium</label>
                <input type="text" id="exp-loc" value="${existing?.location || ''}" placeholder="e.g. Bengaluru, India" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Description / Key Achievements</label>
              <textarea id="exp-desc" rows="3" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-normal leading-relaxed" placeholder="Describe your duties, team leadership, tournament medals, and split velocities...">${existing?.description || ''}</textarea>
            </div>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md flex items-center gap-1.5 transition-transform hover:scale-102">
                <span class="material-symbols-outlined text-sm">save</span>
                ${isEdit ? 'Save Changes' : 'Add Position'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  } else if (type === 'addEducation' || type === 'editEducation') {
    const edus = state.athleteProfile?.education || [];
    let existing = null;
    if (type === 'editEducation' && targetId !== null) {
      existing = edus.find(e => (e.id === targetId || String(e.id) === String(targetId))) || edus[Number(targetId)] || null;
    }
    const isEdit = !!existing;

    modalContainer.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
        <div class="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4 max-h-[92vh] overflow-y-auto">
          <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors">
            <span class="material-symbols-outlined">close</span>
          </button>

          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shadow-xs">
              <span class="material-symbols-outlined text-2xl">school</span>
            </div>
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-indigo-600">Academic History</span>
              <h2 class="text-lg font-black text-slate-900">${isEdit ? 'Edit Academic Record' : 'Add Academic Degree'}</h2>
            </div>
          </div>

          <form onsubmit="window.SportSphere.handleEducationSubmit(event, '${targetId !== null ? targetId : ''}')" class="space-y-3.5 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Degree / Course</label>
              <input type="text" id="edu-degree" value="${existing?.degree || ''}" placeholder="e.g. Bachelor of Physical Education (B.P.Ed)" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">College / University / School</label>
              <input type="text" id="edu-inst" value="${existing?.institution || ''}" placeholder="e.g. National Sports University" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Duration / Years</label>
                <input type="text" id="edu-dur" value="${existing?.duration || ''}" placeholder="e.g. 2021 – 2024" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Grade / CGPA</label>
                <input type="text" id="edu-grade" value="${existing?.grade || ''}" placeholder="e.g. CGPA: 8.8 / 10.0" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Activities &amp; Societies</label>
              <textarea id="edu-desc" rows="3" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-normal leading-relaxed" placeholder="Varsity Athletic Captain, Intra-collegiate Sports Representative...">${existing?.activities || existing?.description || ''}</textarea>
            </div>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md flex items-center gap-1.5 transition-transform hover:scale-102">
                <span class="material-symbols-outlined text-sm">save</span>
                ${isEdit ? 'Save Changes' : 'Add Degree'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  } else if (type === 'postHighlight') {
    const cldConfig = getCloudinaryConfig();
    modalContainer.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
        <div class="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4 max-h-[90vh] overflow-y-auto">
          <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer">
            <span class="material-symbols-outlined">close</span>
          </button>

          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <span class="material-symbols-outlined text-2xl">video_call</span>
            </div>
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-emerald-600">Cloudinary Media Storage</span>
              <h2 class="text-lg font-black text-slate-900">Post New Athletic Highlight</h2>
            </div>
          </div>

          <form onsubmit="window.SportSphere.handleHighlightPostSubmit(event)" class="space-y-4 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Highlight Title</label>
              <input type="text" id="hl-title" placeholder="e.g. Sub-47s 400m Finish or Winning Spike" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Sport Category</label>
              <select id="hl-sport" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                <option value="Track & Field">Track & Field / Athletics</option>
                <option value="Football">Football / Soccer</option>
                <option value="Badminton">Badminton</option>
                <option value="Aquatics">Aquatics / Swimming</option>
                <option value="Volleyball">Volleyball</option>
                <option value="Basketball">Basketball</option>
              </select>
            </div>

            <!-- Direct Cloudinary Image & Video Uploader Dropzone -->
            <div class="p-3.5 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-2.5">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <span class="material-symbols-outlined text-blue-600 text-base">cloud_upload</span>
                  <span>Cloudinary Image &amp; Video Upload</span>
                </div>
                <button type="button" onclick="window.SportSphere.openModal('cloudinarySettings')" class="text-[11px] font-semibold text-blue-600 hover:text-blue-800 underline cursor-pointer">
                  Cloud: ${cldConfig.cloudName} ⚙️
                </button>
              </div>

              ${isFirebaseReady && fbAuth && !fbAuth.currentUser ? `
                <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-amber-900">Sign in with Firebase Auth to publish</span>
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <input type="email" id="hl-fb-email" placeholder="Email" class="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-[11px]" />
                    <input type="password" id="hl-fb-pass" placeholder="Password" class="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-[11px]" />
                  </div>
                  <div class="flex items-center gap-2">
                    <button type="button" onclick="window.SportSphere.handleInlineFirebaseLogin()" class="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer">Sign In</button>
                    <button type="button" onclick="window.SportSphere.handleInlineGoogleLogin()" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[11px] font-semibold cursor-pointer">Google Sign-In</button>
                  </div>
                </div>
              ` : isFirebaseReady && fbAuth?.currentUser ? `
                <div class="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-semibold flex items-center justify-between">
                  <span>✓ Firebase Auth: ${fbAuth.currentUser.displayName || fbAuth.currentUser.email}</span>
                </div>
              ` : ''}

              <div class="p-4 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl text-center cursor-pointer bg-white transition-all group" onclick="document.getElementById('hl-video-file-input').click()">
                <span class="material-symbols-outlined text-2xl text-slate-400 group-hover:text-blue-600 group-hover:scale-110 transition-transform">perm_media</span>
                <p class="text-xs font-bold text-slate-700 mt-1">Select Photo or Video Highlight</p>
                <p class="text-[10px] text-slate-400">Images: .jpg, .jpeg, .png (max ${cldConfig.maxImageSizeMB}MB) • Videos: .mp4, .webm (max ${cldConfig.maxVideoDurationSec}s, ${cldConfig.maxVideoSizeMB}MB)</p>
                <input type="file" id="hl-video-file-input" accept=".jpg,.jpeg,.png,.mp4,.webm,image/jpeg,image/png,video/mp4,video/webm" class="hidden" onchange="window.SportSphere.handleCloudinaryVideoUpload(event)" />
              </div>

              <!-- Upload Progress -->
              <div id="cloudinary-progress-box" class="hidden space-y-1">
                <div class="flex items-center justify-between text-[11px] font-bold text-slate-600">
                  <span id="cloudinary-progress-label">Uploading to Cloudinary...</span>
                  <span id="cloudinary-progress-pct" class="text-blue-600">0%</span>
                </div>
                <div class="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div id="cloudinary-progress-bar" class="h-full bg-blue-600 transition-all duration-200 rounded-full" style="width: 0%"></div>
                </div>
              </div>

              <div id="hl-media-preview-box"></div>
              <input type="hidden" id="hl-media-type" value="" />
              <input type="hidden" id="hl-public-id" value="" />
              <input type="hidden" id="hl-duration" value="0" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Caption & Training Context</label>
              <textarea id="hl-caption" rows="2" placeholder="Share workout details, split velocities, or tournament match context..." required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"></textarea>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Media URL (Auto-filled by Cloudinary)</label>
              <input type="text" id="hl-media-url" value="" placeholder="Upload an image or video above to auto-fill Cloudinary secure URL" required readonly class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600" />
            </div>

            <div class="flex items-center justify-end gap-3 pt-2">
              <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer">
                Cancel
              </button>
              <button type="submit" id="hl-submit-btn" class="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-md cursor-pointer flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm">publish</span>
                Publish Reel
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  } else if (type === 'cloudinarySettings') {
    const config = getCloudinaryConfig();
    modalContainer.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
        <div class="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4">
          <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer">
            <span class="material-symbols-outlined">close</span>
          </button>

          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <span class="material-symbols-outlined text-2xl">cloud_sync</span>
            </div>
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-blue-600">Video Storage Config</span>
              <h2 class="text-lg font-black text-slate-900">Cloudinary Credentials</h2>
            </div>
          </div>

          <p class="text-xs text-slate-500 leading-relaxed">
            Configure your Cloudinary account for instant video storage. Uses client-side unsigned upload presets so no secret API key is exposed.
          </p>

          <form onsubmit="window.SportSphere.handleCloudinarySettingsSubmit(event)" class="space-y-3.5 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Cloud Name</label>
              <input type="text" id="cld-cloud-name" value="${config.cloudName || ''}" placeholder="e.g. my-sports-app" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Upload Preset (Unsigned)</label>
              <input type="text" id="cld-upload-preset" value="${config.uploadPreset || ''}" placeholder="e.g. sportsphere_reels" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <p class="text-[10px] text-slate-400 mt-1">Found under Cloudinary Settings ➔ Upload ➔ Upload Presets (Mode: Unsigned)</p>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Upload Folder (Optional)</label>
              <input type="text" id="cld-folder" value="${config.folder || 'sportsphere/highlights'}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>

            <div class="flex items-center justify-end gap-3 pt-3">
              <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer">
                Cancel
              </button>
              <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md cursor-pointer flex items-center gap-1.5">
                <span class="material-symbols-outlined text-sm">save</span>
                Save Config
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  } else if (type === 'athleteCv') {
    switchTab('profile');
  } else if (type === 'editProfile') {
    const prof = state.athleteProfile?.profile || {};
    modalContainer.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in" onclick="if(event.target === this) window.SportSphere.closeModal()">
        <div class="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4 max-h-[92vh] overflow-y-auto">
          <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors">
            <span class="material-symbols-outlined">close</span>
          </button>

          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-xs">
              <span class="material-symbols-outlined text-2xl">manage_accounts</span>
            </div>
            <div>
              <span class="text-xs font-bold uppercase tracking-wider text-emerald-600">Profile Management</span>
              <h2 class="text-lg font-black text-slate-900">Edit Athlete Profile</h2>
            </div>
          </div>

          <form onsubmit="window.SportSphere.handleProfileEditSubmit(event)" class="space-y-3.5 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Full Name</label>
                <input type="text" id="edit-name" value="${prof.name || ''}" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Athlete Handle</label>
                <input type="text" id="edit-handle" value="${prof.handle ? ('@' + prof.handle.replace(/^@/, '')) : '@athlete'}" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Headline / Specialization</label>
              <input type="text" id="edit-headline" value="${prof.headline || ''}" placeholder="e.g. 400m Sprinter • Varsity Athlete • All-India Medallist" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">University / Academy</label>
                <input type="text" id="edit-institution" value="${prof.institution || ''}" placeholder="e.g. Jain College of Engineering" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Location / City</label>
                <input type="text" id="edit-location" value="${prof.location || ''}" placeholder="e.g. Bengaluru, Karnataka, India" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Bio / Athletic Journey</label>
              <textarea id="edit-bio" rows="3" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500">${prof.about || prof.bio || ''}</textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Email Address</label>
                <input type="email" id="edit-email" value="${prof.email || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Phone / WhatsApp</label>
                <input type="text" id="edit-phone" value="${prof.phone || ''}" placeholder="+91 98765 43210" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
            </div>

            <!-- Avatar & Banner Options -->
            <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2.5">
              <span class="block font-bold text-slate-800 text-[11px] uppercase tracking-wider">Profile Images (Avatar & Banner)</span>
              
              <div>
                <label class="block font-semibold text-slate-600 text-[11px] mb-1">Avatar Photo (URL or Upload from Device)</label>
                <div class="flex items-center gap-2">
                  <input type="text" id="edit-avatar" value="${prof.avatar || ''}" placeholder="Image URL or browse file" class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
                  <label class="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold cursor-pointer shrink-0">
                    Browse
                    <input type="file" accept="image/*" class="hidden" onchange="window.SportSphere.handleAvatarFileSelect(event)" />
                  </label>
                </div>
              </div>

              <div>
                <label class="block font-semibold text-slate-600 text-[11px] mb-1">Cover Banner (URL or Upload from Device)</label>
                <div class="flex items-center gap-2">
                  <input type="text" id="edit-banner" value="${prof.banner || ''}" placeholder="Banner Image URL" class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
                  <label class="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold cursor-pointer shrink-0">
                    Browse
                    <input type="file" accept="image/*" class="hidden" onchange="window.SportSphere.handleBannerFileSelect(event)" />
                  </label>
                </div>
                <div class="mt-2">
                  <span class="text-[10px] font-semibold text-slate-500 block mb-1">Preset Athlete Banners:</span>
                  <div class="grid grid-cols-4 gap-1.5">
                    <button type="button" onclick="document.getElementById('edit-banner').value='https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1600&q=80'" class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700">Track Run</button>
                    <button type="button" onclick="document.getElementById('edit-banner').value='https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1600&q=80'" class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700">Football</button>
                    <button type="button" onclick="document.getElementById('edit-banner').value='https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1600&q=80'" class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700">Stadium</button>
                    <button type="button" onclick="document.getElementById('edit-banner').value='https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1600&q=80'" class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700">Night Match</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" onclick="window.SportSphere.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md flex items-center gap-1.5 transition-transform hover:scale-102">
                <span class="material-symbols-outlined text-sm">save</span>
                Save Profile Changes
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  } else if (type === 'trialTime') {
    modalContainer.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in">
        <div class="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4">
          <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>

          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <span class="material-symbols-outlined text-xl">timer</span>
            </div>
            <h2 class="text-base font-black text-slate-900">Log Official Trial Time</h2>
          </div>

          <form onsubmit="window.SportSphere.handleTrialTimeSubmit(event)" class="space-y-3 text-xs">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Track Event</label>
              <select id="trial-event" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="400m Flat">400m Flat</option>
                <option value="200m Flat">200m Flat</option>
                <option value="100m Dash">100m Dash</option>
                <option value="4x400m Relay Leg">4x400m Relay Leg</option>
              </select>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Logged Time (Seconds)</label>
              <input type="text" id="trial-time" placeholder="e.g. 46.95s" required class="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Timing Mechanism</label>
              <select id="trial-type" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="Omega Electronic Gates (FAT)">Omega Electronic Gates (FAT)</option>
                <option value="Hand-Timed (Certified Official)">Hand-Timed (Certified Official)</option>
              </select>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Coach / Official Sign-off ID</label>
              <input type="text" id="trial-coach" value="COACH-AFI-7721" required class="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>

            <button type="submit" class="mt-2 w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-sm">
              Submit via Fetch API
            </button>
          </form>
        </div>
      </div>
    `;
  } else if (type === 'uploadSprint') {
    modalContainer.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in">
        <div class="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-slide-up space-y-4">
          <button onclick="window.SportSphere.closeModal()" class="absolute top-5 right-5 text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>

          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <span class="material-symbols-outlined text-xl">cloud_upload</span>
            </div>
            <h2 class="text-base font-black text-slate-900">Upload Sprint Biometrics & Video</h2>
          </div>

          <div class="p-8 border-2 border-dashed border-slate-300 rounded-2xl text-center cursor-pointer hover:border-blue-500 hover:bg-blue-50/50 transition-all" onclick="document.getElementById('sprint-file-input').click()">
            <span class="material-symbols-outlined text-3xl text-slate-400">video_file</span>
            <p class="text-xs font-bold text-slate-700 mt-2">Click to select 400m photofinish video or telemetry</p>
            <p class="text-[10px] text-slate-400">Supports .mp4, .fit, .csv split files</p>
            <input type="file" id="sprint-file-input" class="hidden" onchange="window.SportSphere.handleFileSelect(event)" />
          </div>

          <button onclick="window.SportSphere.handleBiometricUploadSubmit()" class="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shadow-sm">
            Process Biometrics (Fetch API)
          </button>
        </div>
      </div>
    `;
  }
}

export function closeModal() {
  const modalContainer = document.getElementById('modal-container');
  if (modalContainer) modalContainer.innerHTML = '';
}

// Subscribe to real-time Firestore highlights
let highlightsUnsub = null;
function subscribeFirestoreHighlights() {
  if (!fbDb) return;
  if (highlightsUnsub) {
    highlightsUnsub();
    highlightsUnsub = null;
  }
  try {
    const q = query(
      collection(fbDb, 'highlights'),
      where('status', '==', 'published'),
      orderBy('createdAt', 'desc')
    );
    highlightsUnsub = onSnapshot(
      q,
      (snapshot) => {
        state.highlights = snapshot.docs.map((docSnap) => mapFirestoreHighlight(docSnap));
        if (state.activeTab === 'highlights' || state.activeTab === 'overview') {
          renderActiveTab();
        }
      },
      (err) => {
        if (err.code === 'failed-precondition') {
          // Composite index not created yet: query by status only (satisfies firestore.rules) and sort client-side
          const fallbackQ = query(collection(fbDb, 'highlights'), where('status', '==', 'published'));
          highlightsUnsub = onSnapshot(
            fallbackQ,
            (snap) => {
              state.highlights = snap.docs
                .map((docSnap) => mapFirestoreHighlight(docSnap))
                .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
              if (state.activeTab === 'highlights' || state.activeTab === 'overview') {
                renderActiveTab();
              }
            },
            (fallbackErr) => {
              console.warn('Firestore highlights fallback error:', fallbackErr);
              showToast(fallbackErr?.message || 'Unable to load highlights from Firestore.', 'error');
            }
          );
        } else {
          console.warn('Firestore highlights listener error:', err);
          showToast(err?.message || 'Unable to load highlights from Firestore.', 'error');
        }
      }
    );
  } catch (e) {
    console.warn('Failed to subscribe to Firestore highlights:', e);
  }
}

if (fbAuth) {
  onAuthStateChanged(fbAuth, () => {
    if (fbDb) {
      subscribeFirestoreHighlights();
      subscribeFirestoreAthleteNotifications();
    }
  });
}

function mapFirestoreHighlight(docSnap) {
  const d = docSnap.data();
  const createdDate = d.createdAt?.toDate ? d.createdAt.toDate() : null;
  const createdStr = createdDate
    ? createdDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : 'Just now';
  return {
    id: docSnap.id,
    userId: d.userId || '',
    createdAtMs: createdDate ? createdDate.getTime() : Date.now(),
    author: {
      name: d.athleteName || 'SportSync Athlete',
      handle: '@' + String(d.authorHandle || d.athleteName || 'athlete').toLowerCase().replace(/^@/, '').replace(/\s+/g, '_'),
      role: 'Verified Athlete',
      avatar: d.authorAvatar && (d.authorAvatar.startsWith('http') || d.authorAvatar.startsWith('data:image'))
        ? d.authorAvatar
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(d.athleteName || 'Athlete')}&background=2563eb&color=fff&size=150`,
      verified: true,
    },
    timestamp: createdStr,
    sport: d.sport || 'Athletics',
    title: d.caption ? String(d.caption).slice(0, 60) : 'Athletic Highlight',
    caption: d.caption || '',
    mediaUrl: d.mediaUrl || '',
    publicId: d.publicId || '',
    mediaType: d.mediaType === 'image' ? 'image' : 'video',
    duration: Number(d.duration || 0),
    status: d.status || 'published',
    stats: {
      timing: d.mediaType === 'video' && d.duration ? `${d.duration}s Clip` : 'Verified Media',
      splitTime: d.sport || 'SportSync',
    },
    likes: 0,
    hasLiked: false,
    commentsCount: 0,
    shares: 0,
    views: 'Live',
  };
}

export async function handleInlineFirebaseLogin() {
  if (!fbAuth) return;
  const email = document.getElementById('hl-fb-email')?.value?.trim();
  const pass = document.getElementById('hl-fb-pass')?.value;
  if (!email || !pass) {
    showToast('Enter email and password to sign in.', 'error');
    return;
  }
  try {
    await signInWithEmailAndPassword(fbAuth, email, pass);
    showToast('Signed in with Firebase Authentication!', 'info');
    openModal('postHighlight');
  } catch (err) {
    showToast(err?.message || 'Firebase login failed.', 'error');
  }
}

export async function handleInlineGoogleLogin() {
  if (!fbAuth || !fbGoogleProvider) return;
  try {
    await signInWithPopup(fbAuth, fbGoogleProvider);
    showToast('Signed in with Google!', 'info');
    openModal('postHighlight');
  } catch (err) {
    showToast(err?.message || 'Google sign-in failed.', 'error');
  }
}

export async function handleCloudinaryVideoUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const progressBox = document.getElementById('cloudinary-progress-box');
  const progressBar = document.getElementById('cloudinary-progress-bar');
  const progressPct = document.getElementById('cloudinary-progress-pct');
  const progressLabel = document.getElementById('cloudinary-progress-label');
  const previewBox = document.getElementById('hl-media-preview-box');
  const mediaUrlInput = document.getElementById('hl-media-url');
  const mediaTypeInput = document.getElementById('hl-media-type');
  const publicIdInput = document.getElementById('hl-public-id');
  const durationInput = document.getElementById('hl-duration');
  const submitBtn = document.getElementById('hl-submit-btn');

  if (previewBox) previewBox.innerHTML = '';

  const validation = await validateMediaFile(file);
  if (!validation.valid || !validation.mediaType) {
    showToast(validation.error || 'Invalid file.', 'error');
    if (previewBox) {
      previewBox.innerHTML = `<div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">${validation.error}</div>`;
    }
    e.target.value = '';
    return;
  }

  // Show local preview before uploading
  const localUrl = URL.createObjectURL(file);
  if (previewBox) {
    previewBox.innerHTML =
      validation.mediaType === 'video'
        ? `<div class="rounded-xl overflow-hidden bg-black border border-slate-200"><video src="${localUrl}" controls class="w-full max-h-48 object-contain mx-auto"></video><div class="px-2.5 py-1 bg-slate-900 text-white text-[10px]">Video Preview • ${validation.duration}s</div></div>`
        : `<div class="rounded-xl overflow-hidden bg-slate-900 border border-slate-200"><img src="${localUrl}" alt="Preview" class="w-full max-h-48 object-contain mx-auto" /><div class="px-2.5 py-1 bg-slate-900 text-white text-[10px]">Image Preview • ${validation.sizeMB.toFixed(2)} MB</div></div>`;
  }

  if (progressBox) progressBox.classList.remove('hidden');
  if (progressLabel) progressLabel.textContent = `Uploading ${validation.mediaType} to Cloudinary...`;
  if (submitBtn) submitBtn.disabled = true;

  const res = await uploadMediaToCloudinary(file, (pct) => {
    if (progressBar) progressBar.style.width = `${pct}%`;
    if (progressPct) progressPct.textContent = `${pct}%`;
  });

  if (submitBtn) submitBtn.disabled = false;

  if (!res.success) {
    if (progressLabel) progressLabel.textContent = 'Upload failed';
    showToast(res.error || 'Cloudinary upload failed.', 'error');
    if (previewBox) {
      previewBox.innerHTML = `<div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">${res.error}</div>`;
    }
    return;
  }

  if (progressLabel) progressLabel.textContent = 'Uploaded to Cloudinary ✓';
  if (mediaUrlInput) mediaUrlInput.value = res.secureUrl || '';
  if (mediaTypeInput) mediaTypeInput.value = res.mediaType || validation.mediaType;
  if (publicIdInput) publicIdInput.value = res.publicId || '';
  if (durationInput) durationInput.value = String(res.duration ?? validation.duration ?? 0);

  showToast(`${validation.mediaType === 'video' ? 'Video' : 'Image'} uploaded to Cloudinary!`, 'info');
}

export function handleCloudinarySettingsSubmit(e) {
  e.preventDefault();
  const cloudName = document.getElementById('cld-cloud-name')?.value?.trim();
  const uploadPreset = document.getElementById('cld-upload-preset')?.value?.trim();
  const folder = document.getElementById('cld-folder')?.value?.trim();
  saveCloudinaryConfig({ cloudName, uploadPreset, folder });
  showToast('Cloudinary settings updated!', 'info');
  openModal('postHighlight');
}

// Handle posting highlight
export async function handleHighlightPostSubmit(e) {
  e.preventDefault();
  const title = document.getElementById('hl-title')?.value?.trim();
  const sport = document.getElementById('hl-sport')?.value;
  const caption = document.getElementById('hl-caption')?.value?.trim();
  const timingStat = document.getElementById('hl-stat-timing')?.value;
  const splitStat = document.getElementById('hl-stat-split')?.value;
  const mediaUrl = document.getElementById('hl-media-url')?.value?.trim();
  const mediaType = document.getElementById('hl-media-type')?.value || 'image';
  const publicId = document.getElementById('hl-public-id')?.value?.trim();
  const duration = Number(document.getElementById('hl-duration')?.value || 0);

  if (!mediaUrl || !publicId) {
    showToast('Please select and upload an image or video to Cloudinary first.', 'error');
    return;
  }

  if (mediaType === 'video' && duration > 30) {
    showToast('Videos longer than 30 seconds cannot be published.', 'error');
    return;
  }

  if (fbDb) {
    if (!fbAuth?.currentUser) {
      showToast('Please sign in with Firebase Auth above before publishing.', 'error');
      return;
    }

    try {
      const profileName = state.athleteProfile?.profile?.name?.trim();
      const athleteName =
        (profileName && profileName !== 'Student Athlete' ? profileName : '') ||
        fbAuth.currentUser.displayName ||
        fbAuth.currentUser.email?.split('@')[0] ||
        'SportSync Athlete';
      const authorHandle =
        (state.athleteProfile?.profile?.handle || athleteName.toLowerCase().replace(/[^a-z0-9]+/g, '_')).replace(/^@/, '');
      const authorAvatar = state.athleteProfile?.profile?.avatar || '';

      await syncProfileCvToBackend();

      await addDoc(collection(fbDb, 'highlights'), {
        userId: fbAuth.currentUser.uid,
        athleteName,
        authorHandle,
        authorAvatar,
        sport,
        caption: title ? `${title} — ${caption}` : caption,
        mediaUrl,
        publicId,
        mediaType,
        duration,
        createdAt: serverTimestamp(),
        status: 'published',
      });

      closeModal();
      showToast('Highlight published to Firestore in real time!', 'info');
      switchTab('highlights');
      return;
    } catch (err) {
      showToast(err?.message || 'Failed to save highlight to Firestore.', 'error');
      return;
    }
  }

  const result = await SportSphereAPI.postHighlight({
    title,
    sport,
    caption,
    timingStat,
    splitStat,
    mediaUrl,
    mediaType,
    publicId,
    duration,
  });

  if (result.success) {
    state.highlights.unshift(result.data);
    closeModal();
    showToast(result.message, 'info');
    renderActiveTab();
  }
}

export async function handleTrialTimeSubmit(e) {
  e.preventDefault();
  const event = document.getElementById('trial-event')?.value;
  const time = document.getElementById('trial-time')?.value;
  const result = await SportSphereAPI.submitTrialTime({ event, time });
  closeModal();
  showToast(result.message, 'info');
}

export function handleFileSelect(e) {
  if (e.target.files.length > 0) {
    showToast(`File selected: ${e.target.files[0].name}`, 'info');
  }
}

export async function handleBiometricUploadSubmit() {
  const result = await SportSphereAPI.uploadSprintBiometrics({ timestamp: Date.now() });
  closeModal();
  showToast(result.message, 'info');
}

export function handleAvatarFileSelect(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    const avatarInput = document.getElementById('edit-avatar');
    if (avatarInput) avatarInput.value = evt.target.result;
    showToast(`Avatar selected: ${file.name}`, 'info');
  };
  reader.readAsDataURL(file);
}

export function handleBannerFileSelect(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    const bannerInput = document.getElementById('edit-banner');
    if (bannerInput) bannerInput.value = evt.target.result;
    showToast(`Banner selected: ${file.name}`, 'info');
  };
  reader.readAsDataURL(file);
}

export function handleProfileEditSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('edit-name')?.value?.trim();
  const handle = document.getElementById('edit-handle')?.value?.trim();
  const headline = document.getElementById('edit-headline')?.value?.trim();
  const institution = document.getElementById('edit-institution')?.value?.trim();
  const location = document.getElementById('edit-location')?.value?.trim();
  const bio = document.getElementById('edit-bio')?.value?.trim();
  const email = document.getElementById('edit-email')?.value?.trim();
  const phone = document.getElementById('edit-phone')?.value?.trim();
  const avatar = document.getElementById('edit-avatar')?.value?.trim();
  const banner = document.getElementById('edit-banner')?.value?.trim();

  if (!name) {
    showToast('Name cannot be empty', 'error');
    return;
  }

  // Update in-memory state
  if (!state.athleteProfile) state.athleteProfile = { profile: {} };
  if (!state.athleteProfile.profile) state.athleteProfile.profile = {};

  const p = state.athleteProfile.profile;
  p.name = name;
  if (handle) p.handle = handle.replace(/^@/, '');
  if (headline) p.headline = headline;
  if (institution) p.institution = institution;
  if (location) p.location = location;
  if (bio) { p.bio = bio; p.about = bio; }
  if (email) p.email = email;
  if (phone) p.phone = phone;
  if (avatar) p.avatar = avatar;
  if (banner) p.banner = banner;

  // Persist to localStorage
  const studentUser = {
    name,
    email: email || '',
    handle: handle || '@' + name.toLowerCase().replace(/\s+/g, '_'),
    sport: headline || 'Athletics',
    city: location || '',
    avatar: avatar || p.avatar || '',
    banner: banner || p.banner || '',
    bio: bio || '',
    title: headline || 'Student Athlete'
  };
  try {
    localStorage.setItem('sportsphere_student_user', JSON.stringify(studentUser));
  } catch {}

  try {
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  } catch {}

  if (fbAuth?.currentUser) {
    updateProfile(fbAuth.currentUser, { displayName: name }).catch(() => {});
  }

  syncProfileCvToBackend();

  // Also update sportsphere_auth_user
  try {
    const authData = localStorage.getItem('sportsphere_auth_user');
    if (authData) {
      const parsed = JSON.parse(authData);
      parsed.name = name;
      if (email) parsed.email = email;
      if (!parsed.profile) parsed.profile = {};
      parsed.profile.fullName = name;
      parsed.profile.institution = institution;
      parsed.profile.city = location;
      parsed.profile.bio = bio;
      if (avatar) parsed.profile.avatar = avatar;
      localStorage.setItem('sportsphere_auth_user', JSON.stringify(parsed));
    }
  } catch {}

  closeModal();
  renderHeaderProfile();
  renderActiveTab();
  showToast('🎉 Athlete profile updated and saved permanently!', 'info');
}

export function handleAboutSubmit(e) {
  e.preventDefault();
  const bio = document.getElementById('edit-about-bio')?.value?.trim();
  if (!bio) {
    showToast('About summary cannot be empty', 'error');
    return;
  }

  if (!state.athleteProfile) state.athleteProfile = { profile: {} };
  if (!state.athleteProfile.profile) state.athleteProfile.profile = {};
  state.athleteProfile.profile.bio = bio;
  state.athleteProfile.profile.about = bio;

  // Persist to localStorage
  try {
    const stored = localStorage.getItem('sportsphere_student_user');
    const userObj = stored ? JSON.parse(stored) : {};
    userObj.bio = bio;
    localStorage.setItem('sportsphere_student_user', JSON.stringify(userObj));
  } catch {}

  try {
    const authStr = localStorage.getItem('sportsphere_auth_user');
    if (authStr) {
      const parsed = JSON.parse(authStr);
      if (!parsed.profile) parsed.profile = {};
      parsed.profile.bio = bio;
      localStorage.setItem('sportsphere_auth_user', JSON.stringify(parsed));
    }
  } catch {}

  closeModal();
  renderActiveTab();
  showToast('🎉 About & athletic summary saved permanently!', 'info');
}

export function handleExperienceSubmit(e, targetId) {
  e.preventDefault();
  const role = document.getElementById('exp-role')?.value?.trim();
  const org = document.getElementById('exp-org')?.value?.trim();
  const level = document.getElementById('exp-level')?.value || 'College';
  const dur = document.getElementById('exp-dur')?.value?.trim();
  const loc = document.getElementById('exp-loc')?.value?.trim();
  const desc = document.getElementById('exp-desc')?.value?.trim();

  if (!role || !org) {
    showToast('Please provide both a Role and Organization', 'error');
    return;
  }

  if (!state.athleteProfile) state.athleteProfile = {};
  if (!Array.isArray(state.athleteProfile.experience)) state.athleteProfile.experience = [];

  const exps = state.athleteProfile.experience;
  const existingIdx = exps.findIndex(item => (item.id === targetId || String(item.id) === String(targetId)));

  if (existingIdx >= 0) {
    exps[existingIdx] = {
      ...exps[existingIdx],
      role,
      organization: org,
      level,
      duration: dur || 'Present',
      location: loc || 'Regional Hub',
      description: desc || ''
    };
    showToast('Position updated successfully!', 'info');
  } else if (targetId && !isNaN(Number(targetId)) && exps[Number(targetId)]) {
    exps[Number(targetId)] = {
      ...exps[Number(targetId)],
      role,
      organization: org,
      level,
      duration: dur || 'Present',
      location: loc || 'Regional Hub',
      description: desc || ''
    };
    showToast('Position updated successfully!', 'info');
  } else {
    exps.unshift({
      id: 'exp-' + Date.now(),
      role,
      organization: org,
      level,
      duration: dur || 'Present',
      location: loc || 'Regional Hub',
      description: desc || ''
    });
    showToast('New athletic career position added!', 'info');
  }

  try {
    localStorage.setItem('sportsphere_student_experience', JSON.stringify(exps));
  } catch {}

  closeModal();
  renderActiveTab();
}

export function deleteExperience(targetId) {
  if (!confirm('Are you sure you want to delete this athletic experience position?')) return;
  if (!state.athleteProfile || !Array.isArray(state.athleteProfile.experience)) return;

  let exps = state.athleteProfile.experience;
  exps = exps.filter((item, idx) => !(item.id === targetId || String(item.id) === String(targetId) || String(idx) === String(targetId)));
  state.athleteProfile.experience = exps;

  try {
    localStorage.setItem('sportsphere_student_experience', JSON.stringify(exps));
  } catch {}

  renderActiveTab();
  showToast('Position removed', 'info');
}

export function handleEducationSubmit(e, targetId) {
  e.preventDefault();
  const degree = document.getElementById('edu-degree')?.value?.trim();
  const inst = document.getElementById('edu-inst')?.value?.trim();
  const dur = document.getElementById('edu-dur')?.value?.trim();
  const grade = document.getElementById('edu-grade')?.value?.trim();
  const desc = document.getElementById('edu-desc')?.value?.trim();

  if (!degree || !inst) {
    showToast('Please provide both Degree and Institution', 'error');
    return;
  }

  if (!state.athleteProfile) state.athleteProfile = {};
  if (!Array.isArray(state.athleteProfile.education)) state.athleteProfile.education = [];

  const edus = state.athleteProfile.education;
  const existingIdx = edus.findIndex(item => (item.id === targetId || String(item.id) === String(targetId)));

  if (existingIdx >= 0) {
    edus[existingIdx] = {
      ...edus[existingIdx],
      degree,
      institution: inst,
      duration: dur || 'Present',
      grade: grade || 'First Class',
      activities: desc || ''
    };
    showToast('Academic record updated!', 'info');
  } else if (targetId && !isNaN(Number(targetId)) && edus[Number(targetId)]) {
    edus[Number(targetId)] = {
      ...edus[Number(targetId)],
      degree,
      institution: inst,
      duration: dur || 'Present',
      grade: grade || 'First Class',
      activities: desc || ''
    };
    showToast('Academic record updated!', 'info');
  } else {
    edus.unshift({
      id: 'edu-' + Date.now(),
      degree,
      institution: inst,
      duration: dur || 'Present',
      grade: grade || 'First Class',
      activities: desc || ''
    });
    showToast('Academic degree record added!', 'info');
  }

  try {
    localStorage.setItem('sportsphere_student_education', JSON.stringify(edus));
  } catch {}

  closeModal();
  renderActiveTab();
}

export function deleteEducation(targetId) {
  if (!confirm('Are you sure you want to delete this education record?')) return;
  if (!state.athleteProfile || !Array.isArray(state.athleteProfile.education)) return;

  let edus = state.athleteProfile.education;
  edus = edus.filter((item, idx) => !(item.id === targetId || String(item.id) === String(targetId) || String(idx) === String(targetId)));
  state.athleteProfile.education = edus;

  try {
    localStorage.setItem('sportsphere_student_education', JSON.stringify(edus));
  } catch {}

  renderActiveTab();
  showToast('Education record removed', 'info');
}

// Bookmark Toggle
export function toggleBookmark(compId, e) {
  if (e) e.stopPropagation();
  if (state.savedCompetitions.has(compId)) {
    state.savedCompetitions.delete(compId);
    showToast('Removed from saved competitions', 'warn');
  } else {
    state.savedCompetitions.add(compId);
    showToast('Added to saved competitions!', 'info');
  }
  renderHeaderProfile();
  renderActiveTab();
}

// Filter setters
export function setFilterCategory(category) {
  state.selectedCategory = category;
  renderDiscoverView();
}

export function setFilterTier(tier) {
  state.selectedTier = tier;
  renderDiscoverView();
}

export function selectVenue(venueId) {
  state.selectedVenueId = venueId;
  renderActiveTab();
}

export function setHeroSlide(idx) {
  state.heroIndex = idx;
  renderHeroSection();
}

function renderHeroSection() {
  const heroContainer = document.getElementById('hero-banner-container');
  if (heroContainer && state.activeTab === 'overview') {
    const hero = HERO_SLIDES[state.heroIndex];
    heroContainer.querySelector('.bg-cover').style.backgroundImage = `url('${hero.image}')`;
    const h1 = heroContainer.querySelector('h1');
    if (h1) h1.textContent = hero.title;
    const p = heroContainer.querySelector('p');
    if (p) p.textContent = hero.focus;
  }
}

// Render Navigation Tabs
function renderNavigation() {
  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'dashboard' },
    { id: 'highlights', label: 'Highlights & Reels', icon: 'play_circle' },
    { id: 'profile', label: 'Sports CV & Profile', icon: 'person' },
    { id: 'categories', label: 'Categories', icon: 'category' },
    { id: 'discover', label: 'Discover Tournaments', icon: 'explore' },
    { id: 'map', label: 'Nearby Map', icon: 'map' },
    { id: 'registrations', label: 'Registrations', icon: 'app_registration' },
    { id: 'calendar', label: 'Calendar', icon: 'calendar_month' },
    { id: 'scholarships', label: 'Grants', icon: 'payments' },
    { id: 'saved', label: 'Saved', icon: 'bookmark' }
  ];

  const desktopNav = document.getElementById('desktop-nav-tabs');
  if (desktopNav) {
    desktopNav.innerHTML = tabs.map(t => `
      <button data-tab="${t.id}" class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold ${t.id === state.activeTab ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm font-bold' : 'bg-white/90 border border-slate-200/80 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700'} transition-all whitespace-nowrap cursor-pointer">
        <span class="material-symbols-outlined text-[17px]">${t.icon}</span>
        <span>${t.label}</span>
        ${t.id === 'saved' ? `<span id="saved-count-badge" class="ml-0.5 px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-800 text-[10px] font-bold">${(state.competitions || []).filter(c => state.savedCompetitions.has(c.id)).length}</span>` : ''}
      </button>
    `).join('');
  }

  const mobileNav = document.getElementById('mobile-bottom-nav');
  if (mobileNav) {
    mobileNav.innerHTML = [
      { id: 'overview', label: 'Overview', icon: 'dashboard' },
      { id: 'highlights', label: 'Reels', icon: 'play_circle' },
      { id: 'categories', label: 'Categories', icon: 'category' },
      { id: 'profile', label: 'Sports CV', icon: 'person' },
      { id: 'discover', label: 'Explore', icon: 'explore' }
    ].map(t => `
      <button data-mobile-tab="${t.id}" onclick="window.SportSphere.switchTab('${t.id}')" class="flex flex-col items-center justify-center gap-0.5 ${t.id === state.activeTab ? 'text-blue-600 font-bold' : 'text-slate-400'}">
        <span class="material-symbols-outlined text-xl">${t.icon}</span>
        <span class="text-[10px]">${t.label}</span>
      </button>
    `).join('');
  }

  // Re-bind desktop tab buttons
  document.querySelectorAll('#desktop-nav-tabs [data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      switchTab(btn.getAttribute('data-tab'));
    });
  });
}

// ==========================================
// SIDEBAR DRAWER CONTROLLER
// ==========================================

export function openSidebar() {
  const drawer = document.getElementById('sidebar-drawer');
  const overlay = document.getElementById('sidebar-overlay');
  renderSidebar();

  if (drawer && overlay) {
    overlay.classList.remove('hidden');
    void overlay.offsetWidth;
    overlay.classList.remove('opacity-0');
    overlay.classList.add('opacity-100');

    drawer.classList.remove('-translate-x-full');
    drawer.classList.add('translate-x-0');
  }
}

export function closeSidebar() {
  const drawer = document.getElementById('sidebar-drawer');
  const overlay = document.getElementById('sidebar-overlay');

  if (drawer && overlay) {
    drawer.classList.remove('translate-x-0');
    drawer.classList.add('-translate-x-full');

    overlay.classList.remove('opacity-100');
    overlay.classList.add('opacity-0');
    setTimeout(() => {
      overlay.classList.add('hidden');
    }, 280);
  }
}

export function toggleSidebar() {
  const drawer = document.getElementById('sidebar-drawer');
  if (drawer && drawer.classList.contains('translate-x-0')) {
    closeSidebar();
  } else {
    openSidebar();
  }
}

// Render Sidebar Drawer Content (All Remaining & Core Features)
export function renderSidebar() {
  const drawer = document.getElementById('sidebar-drawer');
  if (!drawer) return;

  const profile = state.athleteProfile?.profile || {};
  const activeTab = state.activeTab;

  drawer.innerHTML = `
    <!-- Sidebar Header -->
    <div class="p-6 border-b border-slate-100 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
          <span class="material-symbols-outlined text-2xl">sports_score</span>
        </div>
        <div>
          <div class="flex items-center gap-1.5">
            <span class="text-base font-black tracking-tight text-slate-900">SportSphere</span>
            <span class="px-1.5 py-0.2 rounded-md text-[9px] font-black uppercase bg-blue-100 text-blue-700">All Features</span>
          </div>
          <p class="text-[10px] text-slate-400 font-semibold">Universal Sports Platform Hub</p>
        </div>
      </div>

      <button onclick="window.SportSphere.closeSidebar()" class="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors" title="Close Menu">
        <span class="material-symbols-outlined text-xl">close</span>
      </button>
    </div>

    <!-- Quick Profile Card in Sidebar -->
    <div class="p-4 mx-4 mt-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between cursor-pointer hover:bg-blue-50/50 transition-colors" onclick="window.SportSphere.switchTab('profile')">
      <div class="flex items-center gap-3">
        <img src="${profile.avatar}" alt="${profile.name}" class="w-10 h-10 rounded-xl object-cover border border-blue-500 shadow-2xs" />
        <div>
          <div class="flex items-center gap-1">
            <h4 class="text-xs font-bold text-slate-900">${profile.name}</h4>
            <span class="material-symbols-outlined text-blue-600 text-sm">verified</span>
          </div>
          <p class="text-[10px] text-blue-600 font-semibold">${state.currentRole} • Scout Index: ${profile.scoutIndex || 94}/100</p>
        </div>
      </div>
      <span class="material-symbols-outlined text-slate-400 text-sm">chevron_right</span>
    </div>

    <!-- Navigation Groups -->
    <div class="px-4 py-4 space-y-5 flex-1 overflow-y-auto">
      
      <!-- Group 1: Core Platform -->
      <div>
        <span class="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Core Platform</span>
        <div class="mt-1.5 space-y-1">
          <button onclick="window.SportSphere.switchTab('overview')" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'overview' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <span class="material-symbols-outlined text-lg">dashboard</span>
            <span>Overview (Dashboard Home)</span>
          </button>

          <button onclick="window.SportSphere.switchTab('highlights')" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'highlights' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-lg">play_circle</span>
              <span>Highlights & Reels</span>
            </div>
            <span class="px-1.5 py-0.5 rounded-full text-[9px] font-bold ${activeTab === 'highlights' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}">New</span>
          </button>

          <button onclick="window.SportSphere.switchTab('profile')" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'profile' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-lg">person</span>
              <span>Sports CV & Profile</span>
            </div>
            <span class="px-1.5 py-0.5 rounded-full text-[9px] font-bold ${activeTab === 'profile' ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-800'}">LinkedIn Style</span>
          </button>

          <button onclick="window.SportSphere.switchTab('categories')" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'categories' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-lg">category</span>
              <span>Sports Categories</span>
            </div>
            <span class="text-[10px] text-slate-400 font-semibold">${state.categories.length} Sports</span>
          </button>

          <button onclick="window.SportSphere.switchTab('discover')" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'discover' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <span class="material-symbols-outlined text-lg">explore</span>
            <span>Discover Tournaments</span>
          </button>
        </div>
      </div>

      <!-- Group 2: Competitions & Stadiums (Remaining Features) -->
      <div>
        <span class="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Competitions & Stadiums</span>
        <div class="mt-1.5 space-y-1">
          <button onclick="window.SportSphere.switchTab('map')" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'map' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-lg">map</span>
              <span>Nearby Stadiums & Hubs</span>
            </div>
            <span class="text-[10px] text-slate-400 font-semibold">${state.venues.length} Facilities</span>
          </button>

          <button onclick="window.SportSphere.switchTab('registrations')" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'registrations' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-lg">app_registration</span>
              <span>Registrations & Bib Passes</span>
            </div>
            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold ${activeTab === 'registrations' ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-800'}">${state.athleteProfile?.registrations?.length || 4}</span>
          </button>

          <button onclick="window.SportSphere.switchTab('calendar')" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'calendar' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <span class="material-symbols-outlined text-lg">calendar_month</span>
            <span>Sports Calendar & Schedule</span>
          </button>
        </div>
      </div>

      <!-- Group 4: Funding & Bookmarks -->
      <div>
        <span class="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Grants & Saved</span>
        <div class="mt-1.5 space-y-1">
          <button onclick="window.SportSphere.switchTab('scholarships')" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'scholarships' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <span class="material-symbols-outlined text-lg">payments</span>
            <span>Scholarships & Grants</span>
          </button>

          <button onclick="window.SportSphere.switchTab('saved')" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${activeTab === 'saved' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-700 hover:bg-slate-100'}">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-lg">bookmark</span>
              <span>Saved Competitions</span>
            </div>
            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold ${activeTab === 'saved' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'}">${(state.competitions || []).filter(c => state.savedCompetitions.has(c.id)).length}</span>
          </button>
        </div>
      </div>

    </div>

    <!-- Quick Actions in Sidebar Footer -->
    <div class="p-4 border-t border-slate-100 bg-slate-50 space-y-2 shrink-0">
      <div class="flex gap-2">
        <button onclick="window.SportSphere.openModal('trialTime'); window.SportSphere.closeSidebar();" class="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors">
          <span class="material-symbols-outlined text-base">timer</span>
          Submit Trial
        </button>
        <button onclick="window.SportSphere.openModal('uploadSprint'); window.SportSphere.closeSidebar();" class="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors">
          <span class="material-symbols-outlined text-base">cloud_upload</span>
          Upload Video
        </button>
      </div>

      <button onclick="window.SportSphere.handleLogout()" class="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs">
        <span class="material-symbols-outlined text-base">logout</span>
        <span>Log Out of SportSphere</span>
      </button>

      <div class="text-[11px] text-slate-400 text-center font-medium pt-1">
        SportSphere Universal Sports Platform • Fetch API
      </div>
    </div>
  `;
}

// Handle Logout
export function handleLogout() {
  try {
    localStorage.removeItem('sportsphere_student_user');
    localStorage.removeItem('sportsphere_auth_user');
    sessionStorage.clear();
  } catch (e) {
    // ignore
  }
  showToast('Logging out of SportSphere...', 'info');
  setTimeout(() => {
    window.location.href = 'http://localhost:3004';
  }, 350);
}

// Global exposure for inline onclick handlers
window.SportSphere = {
  switchTab,
  openRegistrationModal,
  openEventDetailsModal,
  handleRegistrationSubmit,
  markOrganizerNotificationRead,
  openNotificationsModal,
  openReportModal,
  submitFairnessReport,
  openScholarshipApplyModal,
  submitScholarshipApplication,
  toggleFollowUser,
  openAthleteFromSearch,
  setNearbyRadius,
  setProfileLevel,
  selectRegPaymentMethod,
  openShareDocumentModal,
  submitSharedDocument,
  removeSharedDoc,
  openModal,
  closeModal,
  handleTrialTimeSubmit,
  handleFileSelect,
  handleBiometricUploadSubmit,
  toggleBookmark,
  setFilterCategory,
  setFilterTier,
  selectVenue,
  setHeroSlide,
  handleGPSDetection,
  showToast,
  likeHighlight,
  shareHighlight,
  playHighlightMedia,
  openHighlightComments,
  handleHighlightPostSubmit,
  handleCloudinaryVideoUpload,
  handleCloudinarySettingsSubmit,
  handleInlineFirebaseLogin,
  handleInlineGoogleLogin,
  openCategory,
  endorseSkill,
  shareProfileCV,
  exitPublicCv,
  viewAuthorProfile,
  openSidebar,
  closeSidebar,
  toggleSidebar,
  renderSidebar,
  handleLogout,
  handleProfileEditSubmit,
  handleAboutSubmit,
  handleExperienceSubmit,
  deleteExperience,
  handleEducationSubmit,
  deleteEducation,
  handleAvatarFileSelect,
  handleBannerFileSelect
};

// SportSync Global Alias
window.SportSync = window.SportSphere;

// Start application when DOM is ready
document.addEventListener('DOMContentLoaded', initApp);
