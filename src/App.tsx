import { Fragment, useState, useEffect, useMemo, useRef, useCallback, memo, createContext, useContext } from "react";
import { BrowserRouter as Router, Routes, Route, Link, useParams, useNavigate, useLocation, Navigate } from "react-router-dom";
import { 
  Search, 
  ChefHat, 
  Scale, 
  Thermometer, 
  Clock, 
  ArrowLeft, 
  Wifi, 
  WifiOff, 
  Info,
  Sparkles,
  Loader2,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  ArrowRight,
  ArrowUp,
  LogOut,
  LogIn,
  User as UserIcon,
  Sun,
  Moon,
  ChevronDown,
  Check,
  X,
  Sparkle,
  Zap,
  Smartphone,
  Home,
  Mic,
  MicOff,
  TrendingUp,
  Eye,
  List,
  Shield,
  Flame,
  Camera,
  Timer,
  Play,
  Pause,
  RotateCcw,
  ClipboardList,
  SlidersHorizontal,
  Download,
  Settings,
  Snowflake,
  Package
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import ReactMarkdown from "react-markdown";
import { auth, db, isFirebaseConfigured } from "./firebase";
import { usePwaInstall, IosInstallSheet } from "./components/InstallPrompt";
import { SwUpdateBanner } from "./components/SwUpdateBanner";
import { BriefingJumpSheet } from "./components/BriefingJumpSheet";
import { HomeFilterSheet, HomeFilterContent } from "./components/HomeFilterSheet";
import { VaultLoadingScreen } from "./components/VaultLoadingScreen";
import { IngredientTiles } from "./components/IngredientTiles";
import { 
  onAuthStateChanged, 
  signInWithPopup,
  signInWithRedirect, 
  getRedirectResult,
  GoogleAuthProvider, 
  signOut, 
  User 
} from "firebase/auth";
import { 
  collection, 
  addDoc, 
  getDocs, 
  getDoc, 
  doc, 
  query, 
  where,
  orderBy, 
  onSnapshot, 
  serverTimestamp, 
  Timestamp,
  setDoc,
  deleteDoc,
  updateDoc,
  limit,
  increment,
  runTransaction
} from "firebase/firestore";
import { AdminDashboard } from "./components/AdminDashboard";
import { ChartBatchImporter } from "./components/ChartBatchImporter";
import { ShowAndTellTour } from "./components/ShowAndTellTour";
import { AboutLegalScreen } from "./components/AboutLegalScreen";
import { TermsAcceptanceBanner } from "./components/TermsAcceptanceBanner";
import { PrepListModal } from "./components/PrepListModal";
import { LEGAL_COPY, formatRoleDisplayName } from "./constants/legal";
import { CUP_MEASURE_LEGEND, hasCupMeasureUnits } from "./data/pastaChartImport";

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Firestore Error Handling ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Show-and-Tell Tour Context ---
const TourContext = createContext<{ replayToken: number; triggerReplay: () => void }>({
  replayToken: 0,
  triggerReplay: () => {},
});

const TourHost = () => {
  const { user, loading, isAdmin, userProfile, can } = useAuth();
  const { replayToken } = useContext(TourContext);
  const enabled = Boolean(
    user && !loading && (userProfile?.role === "admin" || userProfile?.status === "approved")
  );
  const canCreateRecipes = isAdmin || can("editRecipes");

  return (
    <ShowAndTellTour
      enabled={enabled}
      canCreateRecipes={canCreateRecipes}
      replayToken={replayToken}
    />
  );
};

const ReplayTourMenuItem = ({ onAfterClick }: { onAfterClick: () => void }) => {
  const { triggerReplay } = useContext(TourContext);
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <button
      type="button"
      className="dropdown-item"
      onClick={() => {
        onAfterClick();
        if (location.pathname !== ROUTES.HOME) {
          navigate(ROUTES.HOME);
        }
        triggerReplay();
      }}
    >
      <span className="dropdown-item-icon" aria-hidden="true">↺</span>
      <span>Replay tour</span>
    </button>
  );
};

// --- Theme Context ---
type Theme = "dark" | "light";
const ThemeContext = createContext<{
  theme: Theme;
  toggleTheme: () => void;
}>({ theme: "light", toggleTheme: () => {} });

const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem("recipe-vault-theme");
    return saved === "light" || saved === "dark" ? saved : "dark";
  });

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      localStorage.setItem("recipe-vault-theme", next);
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#161618" : "#f4f1ea");
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

const useTheme = () => useContext(ThemeContext);

interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'manager' | 'chef' | 'staff' | null;
  status: 'pending' | 'approved' | 'rejected';
  requestedRole: string;
}

const PERMISSIONS = {
  admin: ['editRecipes', 'deleteRecipes', 'manageUsers', 'useAssistant'],
  manager: ['editRecipes', 'useAssistant'],
  chef: ['editRecipes', 'useAssistant'],
  staff: ['useAssistant'],
};

// --- Loading Spinner ---
const LoadingSpinner = () => {
  const { user, userProfile } = useAuth();
  const userName = user ? user.displayName || user.email || "User" : null;
  const userRole = userProfile?.role ? formatRoleDisplayName(userProfile.role) : null;
  return <VaultLoadingScreen userName={userName} userRole={userRole} />;
};

// --- Auth Context ---
interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  userProfile: UserProfile | null;
  pendingUsersCount: number;
  profileSyncError: string | null;
  retryProfileSync: () => Promise<void>;
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isAdmin: false,
  userProfile: null,
  pendingUsersCount: 0,
  profileSyncError: null,
  retryProfileSync: async () => {},
  can: () => false,
});

const OFFLINE_PROFILE_STORAGE_KEY = "rv-offline-profile-v1";

function loadCachedProfile(uid: string): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(OFFLINE_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (parsed && parsed.uid === uid && parsed.email) {
      return parsed;
    }
  } catch {
    // ignore storage parse errors
  }
  return null;
}

function saveCachedProfile(profile: UserProfile): void {
  try {
    window.localStorage.setItem(OFFLINE_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

function clearCachedProfile(): void {
  try {
    window.localStorage.removeItem(OFFLINE_PROFILE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

const APP_AUTH_CACHE_KEYS = [
  OFFLINE_PROFILE_STORAGE_KEY,
  "rv-offline-recipes-v1",
  "rv-prep-list-v1",
  "rv-station-collapse",
];

const APP_AUTH_CACHE_PREFIXES = [
  "rv-checked-steps-",
  "rv-terms-acceptance-v1:",
  "recipe-vault-greeting-idx:",
];

function clearAppAuthCache(): void {
  if (typeof window === "undefined") return;
  try {
    APP_AUTH_CACHE_KEYS.forEach((key) => {
      window.localStorage.removeItem(key);
    });
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && APP_AUTH_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        toRemove.push(key);
      }
    }
    toRemove.forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // ignore storage errors
  }
}

function isOfflineFirestoreError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    code === "unavailable" ||
    message.includes("client is offline") ||
    message.includes("could not reach cloud firestore")
  );
}

const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);
  const [profileSyncError, setProfileSyncError] = useState<string | null>(null);

  const can = (permission: string) => {
    if (!userProfile || !userProfile.role) return false;
    const rolePermissions = PERMISSIONS[userProfile.role as keyof typeof PERMISSIONS] || [];
    return rolePermissions.includes(permission);
  };

  const buildNewUserProfile = (firebaseUser: User): UserProfile => {
    const email = (firebaseUser.email || '').trim();
    const rawName = (firebaseUser.displayName || '').trim() || email.split('@')[0] || 'New User';
    return {
      uid: firebaseUser.uid,
      email,
      displayName: rawName.slice(0, 100),
      role: null,
      status: 'pending',
      requestedRole: 'staff',
    };
  };

  const handlePostLogin = async (firebaseUser: User) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const cached = loadCachedProfile(firebaseUser.uid);
      if (cached) {
        setUserProfile(cached);
        setProfileSyncError(null);
      } else {
        setProfileSyncError("You appear to be offline. Reconnect and tap Retry to send your access request.");
      }
      return;
    }

    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const profile = userSnap.data() as UserProfile;
        setUserProfile(profile);
        setProfileSyncError(null);
        if (profile.status === "rejected") {
          clearAppAuthCache();
        }
        saveCachedProfile(profile);
        // We don't redirect here anymore, AuthorizationGuard will handle it
      } else {
        const newProfile = buildNewUserProfile(firebaseUser);
        await setDoc(userRef, newProfile);
        console.log('[Auth] New user profile created in Firestore:', newProfile);
        setUserProfile(newProfile);
        setProfileSyncError(null);
        saveCachedProfile(newProfile);
      }
    } catch (error) {
      if (isOfflineFirestoreError(error)) {
        const cached = loadCachedProfile(firebaseUser.uid);
        if (cached) {
          setUserProfile(cached);
          setProfileSyncError(null);
        } else {
          setProfileSyncError("Could not reach the database to register your account. Tap Retry once connected.");
        }
        console.warn('[Auth] Firestore temporarily offline during post-login; will sync when online.');
      } else {
        console.error('[Auth] Error handling post-login (Firestore fetch failed):', error);
        const code = (error as { code?: string })?.code;
        setProfileSyncError(
          code === 'permission-denied'
            ? "Could not submit your access request due to database permissions. Please contact your admin."
            : "Could not submit your access request right now. Tap Retry to try again."
        );
      }
      // We don't throw here to avoid blocking the loading state completion
    }
  };

  const retryProfileSync = async () => {
    const current = auth.currentUser;
    if (!current) return;
    setProfileSyncError(null);
    await handlePostLogin(current);
  };

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    // Handle redirect result for mobile optimization
    getRedirectResult(auth).catch((error) => {
      console.error("[Auth] Redirect result error:", error);
    });

    let profileUnsubscribe: (() => void) | null = null;
    let activeUser: User | null = null;
    let syncInFlight = false;
    const adminEmail = "fatsogee8@gmail.com";

    const syncAdminIfNeeded = async (firebaseUser: User) => {
      if (firebaseUser.email !== adminEmail) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      const userRef = doc(db, "users", firebaseUser.uid);
      try {
        await updateDoc(userRef, { role: "admin", status: "approved" });
        const updatedSnap = await getDoc(userRef);
        if (updatedSnap.exists()) {
          const updatedProfile = updatedSnap.data() as UserProfile;
          setUserProfile(updatedProfile);
          saveCachedProfile(updatedProfile);
        }
      } catch (e) {
        if (isOfflineFirestoreError(e)) {
          console.warn("[Auth] Admin sync deferred until Firestore reconnects.");
        } else {
          console.warn("[Auth] Admin sync failed:", e);
        }
      }
    };

    const runProfileSync = async (firebaseUser: User) => {
      if (syncInFlight) return;
      syncInFlight = true;
      try {
        await handlePostLogin(firebaseUser);
        await syncAdminIfNeeded(firebaseUser);
      } finally {
        syncInFlight = false;
      }
    };

    const handleOnlineRetry = () => {
      if (activeUser) {
        void runProfileSync(activeUser);
      }
    };
    window.addEventListener("online", handleOnlineRetry);

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (profileUnsubscribe) {
        profileUnsubscribe();
        profileUnsubscribe = null;
      }
      activeUser = firebaseUser;
      setLoading(true); // Ensure loading is true when state changes
      try {
        setUser(firebaseUser);
        if (firebaseUser) {
          setIsAdmin(firebaseUser.email === adminEmail);

          // Seed from cached profile immediately so approved users aren't blocked during brief offline drops
          const cached = loadCachedProfile(firebaseUser.uid);
          if (cached) {
            setUserProfile(cached);
            setIsAdmin(firebaseUser.email === adminEmail || cached.role === "admin");
          }

          // Attach live listener right away so Firestore reconnects hydrate automatically
          const profileRef = doc(db, "users", firebaseUser.uid);
          profileUnsubscribe = onSnapshot(profileRef, (snap) => {
            const fromCache = snap.metadata.fromCache;
            if (snap.exists()) {
              const latestProfile = snap.data() as UserProfile;
              setUserProfile(latestProfile);
              setIsAdmin(firebaseUser.email === adminEmail || latestProfile.role === "admin");
              if (latestProfile.status === "rejected") {
                clearAppAuthCache();
              }
              saveCachedProfile(latestProfile);
            } else if (!fromCache) {
              void runProfileSync(firebaseUser);
            }
          }, (err) => {
            console.warn("[Auth] Profile listener warning:", err);
          });

          // Fetch or create profile without blocking the live listener
          await runProfileSync(firebaseUser);
        } else {
          clearAppAuthCache();
          setIsAdmin(false);
          setUserProfile(null);
        }
      } catch (error) {
        console.error("[Auth] onAuthStateChanged error:", error);
      } finally {
        setLoading(false);
      }
    });
    return () => {
      window.removeEventListener("online", handleOnlineRetry);
      unsubscribe();
      if (profileUnsubscribe) profileUnsubscribe();
    };
  }, []);

  // Live pending-approval badge count for admins across the entire app
  useEffect(() => {
    if (!isFirebaseConfigured || !user || !isAdmin) {
      setPendingUsersCount(0);
      return;
    }

    let cancelled = false;
    const usersRef = collection(db, "users");
    const unsubscribe = onSnapshot(usersRef, (snapshot) => {
      if (cancelled) return;
      const count = snapshot.docs.reduce((acc, d) => {
        const status = String((d.data() as { status?: string }).status || "").toLowerCase();
        return acc + (status === "pending" ? 1 : 0);
      }, 0);
      setPendingUsersCount(count);
    }, (err) => {
      if (cancelled) return;
      console.warn("[Auth] Pending users listener warning:", err);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [user, isAdmin]);

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin, userProfile, pendingUsersCount, profileSyncError, retryProfileSync, can }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => useContext(AuthContext);

// --- Types ---
interface Ingredient {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  type?: 'raw' | 'batch_recipe';
  batchFraction?: number;
}

interface FoodSafety {
  min_temp: number;
  hold_time: number;
  hold_time_minutes: number;
  temp_unit?: "C" | "F";
}

const DEFAULT_MIN_TEMP_C = 74;

const toCelsiusTemp = (safety?: FoodSafety | null): number | null => {
  if (!safety || typeof safety.min_temp !== "number" || !Number.isFinite(safety.min_temp)) {
    return null;
  }
  if (safety.temp_unit === "C") {
    return Math.round(safety.min_temp);
  }
  if (safety.temp_unit === "F" || safety.min_temp >= 100) {
    return Math.round(((safety.min_temp - 32) * 5) / 9);
  }
  return Math.round(safety.min_temp);
};

const formatMinTempC = (safety?: FoodSafety | null): string => {
  const value = toCelsiusTemp(safety);
  return value === null ? "N/A" : `${value}°C`;
};

const convertFahrenheitInText = (text: string): string =>
  text.replace(/\b(\d{2,3}(?:\.\d+)?)\s*(?:°\s*F|degrees?\s+F(?:ahrenheit)?|F)\b/gi, (match, numStr) => {
    const f = Number(numStr);
    if (!Number.isFinite(f) || f < 32 || f > 600) return match;
    const rawC = ((f - 32) * 5) / 9;
    const c = f >= 250 ? Math.round(rawC / 5) * 5 : Math.round(rawC);
    return `${c}°C`;
  });

const formatRecipeSteps = (steps?: string[] | null): string[] => {
  if (!Array.isArray(steps) || steps.length === 0) return [];
  const result: string[] = [];
  for (const raw of steps) {
    if (typeof raw !== "string") continue;
    const normalized = raw
      .split(/\r?\n+|\s*(?:↔|⇄|→|➜|▸|›|=>|->|\|)\s*|\s+[•·]\s+/g)
      .flatMap((chunk) =>
        chunk.split(/(?:^|(?<=[\s.!;]))(?:step\s+\d{1,2}[.):]?|\d{1,2}[.)])\s+(?=[A-Za-z])/i)
      );
    for (const piece of normalized) {
      const cleaned = piece
        .replace(/^(?:[-–—•·]\s+|step\s+\d{1,2}[.):]?\s+|\d{1,2}[.)]\s+)/i, "")
        .trim();
      if (!cleaned) continue;
      const converted = convertFahrenheitInText(cleaned);
      const formatted = /^[a-z]/.test(converted)
        ? converted.charAt(0).toUpperCase() + converted.slice(1)
        : converted;
      result.push(formatted);
    }
  }
  return result;
};

const formatHoldTime = (hours: number, minutes: number) => {
  if (hours === 0 && minutes === 15) return "15-17m";
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
};

interface Recipe {
  id: string;
  name: string;
  description?: string;
  base_yield_quantity: number;
  base_yield_unit: string;
  station_assignment: string;
  food_safety_metadata: FoodSafety;
  ingredients: Ingredient[];
  steps: string[];
  tags: string[];
  allergens?: string[];
  platingPhotoUrl?: string;
  private_notes?: string;
  authorUid: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
  type: 'menu' | 'batch';
  batchYield?: number;
  batchYieldUnit?: 'g' | 'kg' | 'ml' | 'L' | 'count';
  storage?: 'fridge' | 'ambient' | 'freezer';
}

interface PopularSearchStat {
  id: string;
  query: string;
  normalized: string;
  count: number;
  lastSearchedAt?: Timestamp;
}

interface RecipeOpenStat {
  id: string;
  recipeId: string;
  name: string;
  station: string;
  openCount: number;
  lastOpenedAt?: Timestamp;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const ROUTES = {
  HOME: "/",
  VOICE: "/voice",
  BRIEFING: "/briefing",
  BRIEFING_STATION: "/briefing/:station",
  RECIPE: "/recipe/:id",
  ADD: "/add",
  EDIT: "/edit/:id",
  ADMIN: "/admin",
  SEARCH: "/search",
  LOGIN: "/login",
  ABOUT: "/about",
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

function getTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === "object") {
    const maybe = value as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof maybe.toMillis === "function") {
      try {
        return maybe.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof maybe.seconds === "number") {
      return maybe.seconds * 1000 + Math.floor((maybe.nanoseconds || 0) / 1e6);
    }
  }
  return 0;
}

function formatRelativeAge(ms: number): string {
  const diffMs = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const OFFLINE_RECIPES_STORAGE_KEY = "rv-offline-recipes-v1";

const VOICE_STOP_WORDS = new Set([
  "a", "an", "and", "are", "about", "can", "cook", "do", "does", "for", "get",
  "give", "hold", "how", "i", "in", "ingredient", "ingredients", "is", "it",
  "long", "make", "me", "my", "of", "on", "or", "our", "prep", "recipe",
  "recipes", "should", "step", "steps", "tell", "temp", "temperature", "the",
  "this", "time", "times", "to", "what", "when", "where", "which", "who",
  "why", "with", "you", "your", "allergen", "allergens"
]);

function saveOfflineRecipesCache(recipes: Recipe[]): void {
  if (typeof window === "undefined" || !recipes.length) return;
  try {
    localStorage.setItem(OFFLINE_RECIPES_STORAGE_KEY, JSON.stringify(recipes));
  } catch {
    try {
      const compact = recipes.map((r) =>
        r.platingPhotoUrl?.startsWith("data:") ? { ...r, platingPhotoUrl: undefined } : r
      );
      localStorage.setItem(OFFLINE_RECIPES_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors
    }
  }
}

function loadOfflineRecipesCache(): Recipe[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(OFFLINE_RECIPES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Recipe[]) : [];
  } catch {
    return [];
  }
}

function resizePlatingPhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        const maxDim = 720;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not available."));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function extractStepTimerSeconds(stepText: string): { seconds: number; label: string } | null {
  const match = stepText.match(
    /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|hr|minutes?|mins?|min|seconds?|secs?|sec)\b/i
  );
  if (!match) return null;
  const val = parseFloat(match[2] || match[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = match[3].toLowerCase();
  let seconds = Math.round(val * 60);
  if (unit.startsWith("s")) {
    seconds = Math.round(val);
  } else if (unit.startsWith("h")) {
    seconds = Math.round(val * 3600);
  }
  if (seconds <= 0) return null;
  const mins = Math.floor(seconds / 60);
  const remSec = seconds % 60;
  const label = mins > 0
    ? remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`
    : `${remSec}s`;
  return { seconds, label };
}

function formatTimerClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function playTimerChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [0, 0.22, 0.44].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(idx === 2 ? 1046 : 880, ctx.currentTime + offset);
      gain.gain.setValueAtTime(0.14, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.19);
    });
  } catch {
    // Audio playback blocked or unavailable
  }
}

function answerSpecOffline(question: string, recipes: Recipe[]): { text: string; matchedCount: number } {
  if (!recipes.length) {
    return {
      text: "No cached recipes are available offline yet. Open Recipe Vault once with Wi-Fi to store station specs on this device.",
      matchedCount: 0,
    };
  }

  const normalized = question.toLowerCase().trim();
  const rawTokens = normalized.replace(/[^\w\s-]/g, " ").split(/\s+/).filter(Boolean);
  const meaningful = rawTokens.filter((t) => !VOICE_STOP_WORDS.has(t));
  const tokens = meaningful.length > 0 ? meaningful : rawTokens;

  const asksAllergen = /\b(allergen|allergens|allergy|allergies|gluten|dairy|nut|nuts|soy|shellfish|egg|eggs|fish|free)\b/i.test(normalized);
  const asksTemp = /\b(temp|temperature|degrees|internal|safe|cook)\b/i.test(normalized);
  const asksHold = /\b(hold|holding|shelf|expire|long)\b/i.test(normalized);
  const asksSteps = /\b(step|steps|prep|how|make|method|instructions)\b/i.test(normalized);
  const asksIngredients = /\b(ingredient|ingredients|yield|batch|portion|storage)\b/i.test(normalized);

  const scored = recipes
    .map((recipe) => {
      const nameLower = (recipe.name || "").toLowerCase();
      const stationLower = (recipe.station_assignment || "").toLowerCase();
      const tagsText = (recipe.tags || []).join(" ").toLowerCase();
      const allergensText = (recipe.allergens || []).join(" ").toLowerCase();
      const ingText = (recipe.ingredients || []).map((i) => i.name).join(" ").toLowerCase();
      const stepsText = (recipe.steps || []).join(" ").toLowerCase();
      const descText = (recipe.description || "").toLowerCase();

      let score = 0;
      if (normalized.includes(nameLower) && nameLower.length > 2) {
        score += 24;
      }
      tokens.forEach((tok) => {
        if (tok.length < 2) return;
        if (nameLower.includes(tok)) score += 10;
        if (stationLower.includes(tok)) score += 6;
        if (tagsText.includes(tok)) score += 4;
        if (allergensText.includes(tok)) score += 5;
        if (ingText.includes(tok)) score += 4;
        if (stepsText.includes(tok) || descText.includes(tok)) score += 2;
      });
      return { recipe, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    const stations = Array.from(new Set(recipes.map((r) => r.station_assignment))).slice(0, 6).join(", ");
    return {
      text: `No exact offline match for "${question.trim()}".\n\n- **Saved recipes:** ${recipes.length} across ${stations}\n- **Tip:** Search by recipe name, station (e.g. Grill, Fryer, Bar), allergen, or ingredient.`,
      matchedCount: 0,
    };
  }

  const top = scored.slice(0, 3).map((entry) => entry.recipe);
  const blocks = top.map((r) => {
    const holdHours = r.food_safety_metadata?.hold_time ?? 0;
    const holdMins = r.food_safety_metadata?.hold_time_minutes ?? 0;
    const holdStr = formatHoldTime(holdHours, holdMins);
    const allergensStr = r.allergens && r.allergens.length > 0 ? r.allergens.join(", ") : "None listed";
    const lines = [`**${r.name}** (${r.station_assignment})`];

    if (asksTemp || asksHold || (!asksSteps && !asksIngredients && !asksAllergen)) {
      lines.push(`- **Safety:** Min ${formatMinTempC(r.food_safety_metadata)} · Hold ${holdStr}`);
    }
    if (asksAllergen || (!asksTemp && !asksHold)) {
      lines.push(`- **Allergens:** ${allergensStr}`);
    }
    if (asksIngredients && r.ingredients?.length) {
      const ingSummary = r.ingredients.slice(0, 6).map((i) => `${i.name} (${i.quantity} ${i.unit})`).join(", ");
      lines.push(`- **Ingredients:** ${ingSummary}`);
    }
    if (asksSteps || (!asksTemp && !asksHold && !asksAllergen)) {
      const stepList = formatRecipeSteps(r.steps).slice(0, 6).map((s, idx) => `${idx + 1}. ${s}`).join("\n");
      if (stepList) {
        lines.push(`**Prep Steps:**\n${stepList}`);
      }
    }
    if (r.type === "batch" && r.batchYield) {
      lines.push(`- **Batch Yield:** ${r.batchYield} ${r.batchYieldUnit || ""} (${r.storage || "fridge"})`);
    }
    return lines.join("\n");
  });

  const extra = scored.length > 3 ? `\n\n_Showing top 3 of ${scored.length} saved matches._` : "";
  return {
    text: `${blocks.join("\n\n---\n\n")}${extra}`,
    matchedCount: scored.length,
  };
}

function buildAiRecipeContext(recipes: Recipe[]): string {
  return recipes
    .map((r) => {
      const formattedSteps = formatRecipeSteps(r.steps);
      const stepBlock = formattedSteps.length
        ? formattedSteps.map((s, idx) => `${idx + 1}. ${s}`).join("\n")
        : "None listed";
      const ingredientsBlock = (r.ingredients || []).length
        ? r.ingredients.map((i) => `- ${i.name}: ${i.quantity} ${i.unit}`).join("\n")
        : "- None listed";
      return [
        `Recipe: ${r.name}`,
        `Origin/Notes: ${r.description || "N/A"}`,
        `Station: ${r.station_assignment}`,
        `Tags: ${r.tags?.join(", ") || "None"}`,
        `Allergens: ${r.allergens?.join(", ") || "None listed"}`,
        `Base Yield: ${r.base_yield_quantity} ${r.base_yield_unit}`,
        `Ingredients:\n${ingredientsBlock}`,
        `Steps:\n${stepBlock}`,
        `Food Safety: Min Temp ${formatMinTempC(r.food_safety_metadata)}, Hold Time ${formatHoldTime(r.food_safety_metadata.hold_time, r.food_safety_metadata.hold_time_minutes)}`,
      ].join("\n");
    })
    .join("\n\n---\n\n");
}

async function recordRecipeOpen(recipe: Recipe): Promise<void> {
  if (!recipe.id || !recipe.name || !auth.currentUser) return;
  const openRef = doc(db, "recipe_opens", recipe.id);
  const safeName = recipe.name.trim().slice(0, 200) || "Untitled Recipe";
  const safeStation = (recipe.station_assignment || "OTHER").trim().slice(0, 50) || "OTHER";
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(openRef);
      if (!snap.exists()) {
        tx.set(openRef, {
          recipeId: recipe.id,
          name: safeName,
          station: safeStation,
          openCount: 1,
          lastOpenedAt: serverTimestamp(),
        });
      } else {
        const currentCount = Number(snap.data()?.openCount) || 0;
        tx.update(openRef, {
          recipeId: recipe.id,
          name: safeName,
          station: safeStation,
          openCount: currentCount + 1,
          lastOpenedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    console.warn("[RecipeOpens] Failed to record open:", err);
  }
}

async function recordSearchQuery(rawQuery: string): Promise<void> {
  if (!auth.currentUser) return;
  const cleanQuery = rawQuery.trim().replace(/\s+/g, " ").slice(0, 120);
  const normalized = cleanQuery.toLowerCase();
  if (normalized.length < 2) return;

  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = ((hash << 5) - hash + normalized.charCodeAt(i)) | 0;
  }
  const slugBase = normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "q";
  const docId = `${slugBase}_${Math.abs(hash).toString(36)}`;
  const searchRef = doc(db, "search_analytics", docId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(searchRef);
      if (!snap.exists()) {
        tx.set(searchRef, {
          query: cleanQuery,
          normalized,
          count: 1,
          lastSearchedAt: serverTimestamp(),
        });
      } else {
        const currentCount = Number(snap.data()?.count) || 0;
        tx.update(searchRef, {
          query: cleanQuery,
          normalized,
          count: currentCount + 1,
          lastSearchedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    console.warn("[SearchAnalytics] Failed to record query:", err);
  }
}

// --- Components ---

const Header = () => {
  const { pathname } = useLocation();
  const isHomeRoute = pathname === ROUTES.HOME;
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [justReconnected, setJustReconnected] = useState(false);
  const [cachedRecipeCount, setCachedRecipeCount] = useState(() => loadOfflineRecipesCache().length);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [showIosInstallSheet, setShowIosInstallSheet] = useState(false);
  const { user, isAdmin, userProfile, pendingUsersCount } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    canInstallAndroid,
    canShowIosGuide,
    canShowInstallMenuItem,
    promptAndroidInstall,
  } = usePwaInstall();

  useEffect(() => {
    let reconnectTimer: number | null = null;
    const refreshCacheCount = () => setCachedRecipeCount(loadOfflineRecipesCache().length);

    const handleOnline = () => {
      setIsOnline(true);
      refreshCacheCount();
      setJustReconnected(true);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      reconnectTimer = window.setTimeout(() => setJustReconnected(false), 3500);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setJustReconnected(false);
      refreshCacheCount();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const handleOutsideClick = () => {
      setIsDropdownOpen(false);
    };
    window.addEventListener('click', handleOutsideClick);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener('click', handleOutsideClick);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    };
  }, []);

  useEffect(() => {
    if (isDropdownOpen) {
      setCachedRecipeCount(loadOfflineRecipesCache().length);
    }
  }, [isDropdownOpen]);

  const handleLogout = () => {
    clearAppAuthCache();
    sessionGreetingIndexByUid.clear();
    return signOut(auth);
  };

  if (!user) return null;

  const fullName = user.displayName || user.email || "User";
  const userRole = userProfile?.role || null;
  const roleDisplay = userRole ? formatRoleDisplayName(userRole) : null;
  const userTriggerLabel = roleDisplay ? `${fullName} — ${roleDisplay}` : fullName;
  const userInitials = (() => {
    const source = (user.displayName || user.email || "U").trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  })();

  return (
    <>
    <header className="app-header bg-[#161618] border-b border-white/[0.06] dark:border-white/[0.10] shadow-[0_4px_14px_rgba(27,26,24,0.06)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.55)] pt-[env(safe-area-inset-top)]">
      <div className="header-bar-inner !max-w-[640px] lg:!max-w-[1200px] !px-4 sm:!px-6 lg:!px-8">
        <div className="header-row-1 !h-[68px] !min-h-[68px]">
          <Link to="/" className="header-identity">
            <div className="header-name-block">
              <h1 className="header-title !text-[28px] sm:!text-[30px] !tracking-[0.01em] !normal-case text-[#f7f5f0]">
                Recipe Vault
              </h1>
            </div>
          </Link>

          <div className="flex-1 min-w-0 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="min-w-[48px] min-h-[48px] w-12 h-12 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.15] text-[#f7f5f0] flex items-center justify-center shadow-[0_4px_12px_rgba(27,26,24,0.08),0_1px_3px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_18px_-2px_rgba(0,0,0,0.85),0_2px_6px_rgba(0,0,0,0.68)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] transition-[background-color,box-shadow] duration-200 shrink-0 cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="w-5 h-5 text-[#f2a65a]" aria-hidden="true" />
              ) : (
                <Moon className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            <div className="header-user-anchor" style={{ maxWidth: "100%" }}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsDropdownOpen(!isDropdownOpen);
                }}
                aria-expanded={isDropdownOpen}
                aria-label={isAdmin && pendingUsersCount > 0 ? `${userTriggerLabel}, ${pendingUsersCount} pending approvals` : userTriggerLabel}
                title={userTriggerLabel}
                className="relative min-w-[48px] min-h-[48px] px-3 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.15] text-[#f7f5f0] font-body text-[15px] font-semibold flex items-center justify-center shadow-[0_4px_12px_rgba(27,26,24,0.08),0_1px_3px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_18px_-2px_rgba(0,0,0,0.85),0_2px_6px_rgba(0,0,0,0.68)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] transition-[background-color,box-shadow] duration-200 cursor-pointer"
              >
                <span>{userInitials}</span>
                {isAdmin && pendingUsersCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#f2a65a] border-2 border-[#161618]"
                  />
                )}
              </button>

              {isDropdownOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="user-dropdown absolute right-0 top-full mt-2 z-50 bg-[#242427] border border-white/[0.10] rounded-[16px] shadow-2xl p-2"
                >
                  <div className="dropdown-user-info border-b border-white/[0.08]">
                    <div className="dropdown-user-name whitespace-nowrap">{user.displayName}</div>
                    <div className="dropdown-user-role uppercase whitespace-nowrap">{isAdmin ? "ADMIN" : "OPERATOR"}</div>
                    <div
                      className={cn(
                        "mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold whitespace-nowrap",
                        isOnline ? "text-[#34d399]" : "text-[#f2a65a]"
                      )}
                      role="status"
                    >
                      {isOnline ? (
                        <Wifi className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {isOnline
                          ? `Synced${cachedRecipeCount > 0 ? ` · ${cachedRecipeCount} saved` : ""}`
                          : `Offline${cachedRecipeCount > 0 ? ` · ${cachedRecipeCount} saved` : ""}`}
                      </span>
                    </div>
                  </div>

                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setIsDropdownOpen(false)}
                      className="dropdown-item"
                    >
                      <span className="dropdown-item-icon" aria-hidden="true">
                        <Shield className="w-4 h-4" />
                      </span>
                      <span>Admin Dashboard</span>
                      {pendingUsersCount > 0 && (
                        <span className="ml-auto inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full bg-[var(--kitchen-accent)] text-[var(--kitchen-ink)] font-mono text-[10px] font-bold leading-none">
                          {pendingUsersCount}
                        </span>
                      )}
                    </Link>
                  )}

                  <ReplayTourMenuItem onAfterClick={() => setIsDropdownOpen(false)} />

                  {canShowInstallMenuItem && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        if (canInstallAndroid) {
                          void promptAndroidInstall();
                        } else if (canShowIosGuide) {
                          setShowIosInstallSheet(true);
                        }
                      }}
                      className="dropdown-item"
                    >
                      <span className="dropdown-item-icon" aria-hidden="true">
                        <Download className="w-4 h-4" />
                      </span>
                      <span>Install app</span>
                    </button>
                  )}

                  <Link
                    to={ROUTES.ABOUT}
                    onClick={() => setIsDropdownOpen(false)}
                    className="dropdown-item"
                  >
                    <span className="dropdown-item-icon" aria-hidden="true">
                      <Info className="w-4 h-4" />
                    </span>
                    <span>{LEGAL_COPY.menuLabel}</span>
                  </Link>

                  <div className="h-[1px] bg-white/[0.08] my-1.5 mx-2" />

                  <button
                    type="button"
                    onClick={() => {
                      setIsDropdownOpen(false);
                      handleLogout();
                    }}
                    className="dropdown-item danger"
                  >
                    <span className="dropdown-item-icon">↗</span>
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {!isOnline ? (
        <div className="header-offline-strip" role="status" aria-live="polite">
          <WifiOff className="w-4 h-4 text-[#f2a65a] shrink-0" aria-hidden="true" />
          <span>
            Offline · showing {cachedRecipeCount > 0 ? `${cachedRecipeCount} saved recipes` : "saved recipes"}
          </span>
        </div>
      ) : justReconnected ? (
        <div className="header-offline-strip synced" role="status" aria-live="polite">
          <Wifi className="w-4 h-4 text-[#34d399] shrink-0" aria-hidden="true" />
          <span>Back online · synced</span>
        </div>
      ) : null}
    </header>
    <IosInstallSheet
      open={showIosInstallSheet}
      onClose={() => setShowIosInstallSheet(false)}
    />
    </>
  );
};

const RecipeCard = ({ recipe }: { recipe: Recipe }) => {
  const [showPreview, setShowPreview] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const isBatch = recipe.type === 'batch';

  return (
    <div 
      className={cn("recipe-card group relative", isBatch && "batch-type")}
      onMouseEnter={() => !isDismissed && setShowPreview(true)}
      onMouseLeave={() => {
        setShowPreview(false);
        setIsDismissed(false);
      }}
    >
      <AnimatePresence>
        {showPreview && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="absolute inset-0 z-20 bg-surface/98 backdrop-blur-md border border-green/30 rounded-2xl p-5 overflow-y-auto shadow-2xl scrollbar-hide"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-green animate-pulse" />
                <h4 className="font-display text-[10px] font-bold text-green uppercase tracking-[0.2em]">Quick View</h4>
              </div>
              <button 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowPreview(false);
                  setIsDismissed(true);
                }}
                className="p-1.5 hover:bg-elevated rounded-full transition-colors border border-transparent hover:border-border"
              >
                <X className="w-3.5 h-3.5 text-text-3" />
              </button>
            </div>
            
            <div className="space-y-5">
              <div>
                <p className="text-[11px] text-text-2 leading-relaxed italic font-serif">"{recipe.description}"</p>
              </div>
              
              <div className="space-y-2">
                <p className="text-[9px] font-mono text-text-3 uppercase tracking-widest font-bold flex items-center gap-2">
                  <span className="w-4 h-px bg-border" /> Ingredients
                </p>
                <ul className="text-[10px] text-text-2 space-y-1.5">
                  {recipe.ingredients.slice(0, 4).map((ing, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <div className="w-1 h-1 bg-green/40 rounded-full" />
                      <span className="font-mono text-green/80">{ing.quantity}{ing.unit}</span>
                      <span className="text-text-1">{ing.name}</span>
                    </li>
                  ))}
                  {recipe.ingredients.length > 4 && (
                    <li className="text-green font-mono text-[9px] pl-3">+ {recipe.ingredients.length - 4} more items</li>
                  )}
                </ul>
              </div>
              
              <div className="space-y-2">
                <p className="text-[9px] font-mono text-text-3 uppercase tracking-widest font-bold flex items-center gap-2">
                  <span className="w-4 h-px bg-border" /> Method Preview
                </p>
                <ol className="text-[10px] text-text-2 space-y-2">
                  {formatRecipeSteps(recipe.steps).slice(0, 2).map((step, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-green/50 font-mono">{i + 1}.</span>
                      <span className="line-clamp-2">{step}</span>
                    </li>
                  ))}
                  {formatRecipeSteps(recipe.steps).length > 2 && (
                    <li className="text-green font-mono text-[9px] pl-5">+ {formatRecipeSteps(recipe.steps).length - 2} more steps</li>
                  )}
                </ol>
              </div>
            </div>
            
            <div className="mt-6 pt-4 border-t border-border flex justify-between items-center">
              <span className="text-[8px] font-mono text-text-3 uppercase tracking-widest">Recipe ID: {recipe.id.slice(0, 8)}</span>
              <Link 
                to={`/recipe/${recipe.id}`}
                className="text-[9px] font-mono text-green hover:underline uppercase tracking-widest font-bold flex items-center gap-1.5 group/link"
              >
                Full Vault Entry <ArrowRight className="w-3 h-3 transition-transform group-hover/link:translate-x-1" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="recipe-card-accent absolute left-0 top-0 bottom-0 w-[3px] bg-green" />
      <div className="p-[18px] pl-[22px]">
        <div className="flex justify-between items-start mb-3">
          <div className="flex flex-wrap gap-2">
            <span className="station-tag text-text-2 border border-border-hi rounded bg-elevated">
              {recipe.station_assignment}
            </span>
            {isBatch && (
              <span className="batch-type-badge inline-flex items-center gap-1">
                <Settings className="w-3 h-3 shrink-0" aria-hidden="true" /> BATCH
              </span>
            )}
            {recipe.tags?.map(tag => (
              <span key={tag} className="badge text-green/70 border border-green/20 rounded bg-green/5 px-1.5 py-0.5">
                {tag}
              </span>
            ))}
          </div>
          <div className="flex gap-3 items-center">
            <div className="flex items-center gap-1 font-mono text-[9px]">
              <Thermometer className="w-3 h-3 text-amber" />
              <span className="text-amber">{formatMinTempC(recipe.food_safety_metadata)}</span>
            </div>
            <div className="flex items-center gap-1 font-mono text-[9px] whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-text-2" />
              <span className="text-text-2">
                {formatHoldTime(recipe.food_safety_metadata.hold_time, recipe.food_safety_metadata.hold_time_minutes)}
              </span>
            </div>
          </div>
        </div>
        <h3 className="recipe-card-name font-body text-text-1 mb-2 transition-colors group-hover:text-green">{recipe.name}</h3>
        <div className="flex items-center justify-between">
          <div className="recipe-card-bottom uppercase">
            {isBatch ? (
              <span className="recipe-card-yield">Yield: {recipe.batchYield} {recipe.batchYieldUnit} batch</span>
            ) : (
              <span className="recipe-card-yield">Yield: {recipe.base_yield_quantity} {recipe.base_yield_unit}</span>
            )}
            <span className="recipe-card-ingredients">{recipe.ingredients.length} Ingredients</span>
          </div>
          <div className="opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-2 group-hover:translate-x-0">
            <span className="text-[10px] font-mono text-green uppercase tracking-[0.1em] font-bold flex items-center gap-1.5">
              View Details <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </div>
        <Link to={`/recipe/${recipe.id}`} className="absolute inset-0 z-10" />
      </div>
    </div>
  );
};

interface QuickAISearchProps {
  recipes?: Recipe[];
  externalSearch?: { query: string; id: number } | null;
  cardRef?: React.RefObject<HTMLDivElement | null>;
}

const GREETING_TEMPLATES_NAMED: Array<(name: string) => string> = [
  (name) => `Hi ${name}, what do you want to know today?`,
  (name) => `Hey ${name}, which recipe are we checking?`,
  (name) => `Welcome back, ${name}. Need a spec or hold time?`,
  (name) => `What's on the line today, ${name}?`,
  (name) => `Hi ${name}, ready to look up a recipe?`,
  (name) => `Hey ${name}, what can I pull up for you?`,
  (name) => `Good to see you, ${name}. What are we prepping?`,
  (name) => `Ask away, ${name} — steps, temps, or allergens?`,
  (name) => `Hi ${name}, need a quick kitchen check?`,
  (name) => `Hey ${name}, which dish do you need specs for?`,
  (name) => `Welcome in, ${name}. What do you need to double-check?`,
  (name) => `Hi ${name}, got a recipe question for this shift?`,
];

const GREETING_TEMPLATES_ANON: string[] = [
  "What do you want to know today?",
  "Which recipe are we checking?",
  "Need a spec or hold time?",
  "Ready to look up a recipe?",
  "Ask away — steps, temps, or allergens?",
  "Need a quick kitchen check?",
  "Which dish do you need specs for?",
  "Got a recipe question for this shift?",
];

const sessionGreetingIndexByUid = new Map<string, number>();

function getFirstName(displayName?: string | null, email?: string | null): string {
  const fromDisplay = (displayName || "").trim();
  if (fromDisplay) {
    const first = fromDisplay.split(/\s+/)[0];
    return first ? first.charAt(0).toUpperCase() + first.slice(1) : "";
  }
  const fromEmail = (email || "").split("@")[0]?.trim() || "";
  if (fromEmail) {
    const first = fromEmail.split(/[\s._-]+/)[0];
    return first ? first.charAt(0).toUpperCase() + first.slice(1) : "";
  }
  return "";
}

function pickSessionGreetingIndex(storageKey: string, count: number): number {
  const cached = sessionGreetingIndexByUid.get(storageKey);
  if (typeof cached === "number" && cached >= 0 && cached < count) {
    return cached;
  }
  let lastIndex = -1;
  try {
    const raw = window.localStorage.getItem(`recipe-vault-greeting-idx:${storageKey}`);
    const parsed = raw !== null ? Number.parseInt(raw, 10) : -1;
    if (Number.isInteger(parsed) && parsed >= 0 && parsed < count) {
      lastIndex = parsed;
    }
  } catch {
    // ignore storage errors
  }

  let nextIndex = Math.floor(Math.random() * count);
  if (count > 1 && nextIndex === lastIndex) {
    const offset = 1 + Math.floor(Math.random() * (count - 1));
    nextIndex = (lastIndex + offset) % count;
  }

  sessionGreetingIndexByUid.set(storageKey, nextIndex);
  try {
    window.localStorage.setItem(`recipe-vault-greeting-idx:${storageKey}`, String(nextIndex));
  } catch {
    // ignore storage errors
  }
  return nextIndex;
}

interface QuickAiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: "ai" | "offline";
}

function detectScopedRecipes(text: string, recipes: Recipe[]): Recipe[] {
  const lower = text.toLowerCase();
  if (!lower.trim()) return [];
  const exact = recipes
    .filter((r) => {
      const name = (r.name || "").trim().toLowerCase();
      return name.length >= 3 && lower.includes(name);
    })
    .sort((a, b) => (b.name || "").length - (a.name || "").length);
  if (exact.length > 0) {
    return exact.slice(0, 2);
  }
  return [];
}

const QuickAISearch = ({ recipes = [], externalSearch = null, cardRef }: QuickAISearchProps) => {
  const { user } = useAuth();
  const [queryText, setQueryText] = useState("");
  const [messages, setMessages] = useState<QuickAiMessage[]>([]);
  const [scopedRecipes, setScopedRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voicePrefixRef = useRef<string>("");
  const lastExternalIdRef = useRef<number | null>(null);

  useEffect(() => {
    const el = threadScrollRef.current;
    if (el && (messages.length > 0 || loading)) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, loading]);

  const firstName = useMemo(
    () => getFirstName(user?.displayName, user?.email),
    [user?.displayName, user?.email]
  );

  const greetingText = useMemo(() => {
    const key = user?.uid || "anon";
    if (firstName) {
      const idx = pickSessionGreetingIndex(key, GREETING_TEMPLATES_NAMED.length);
      return GREETING_TEMPLATES_NAMED[idx](firstName);
    }
    const idx = pickSessionGreetingIndex(`${key}-anon`, GREETING_TEMPLATES_ANON.length);
    return GREETING_TEMPLATES_ANON[idx];
  }, [user?.uid, firstName]);

  const quickPrompts = [
    { label: "Alfredo prep steps", icon: <List className="w-4 h-4 text-[var(--amber-gold)] shrink-0" /> },
    { label: "Signature sauce allergens", icon: <Shield className="w-4 h-4 text-[var(--amber-gold)] shrink-0" /> },
    { label: "Fryer hold times", icon: <Flame className="w-4 h-4 text-[var(--amber-gold)] shrink-0" /> },
  ];

  const syncTextareaHeight = () => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.style.height = "auto";
        const nextHeight = Math.min(el.scrollHeight, 140);
        el.style.height = `${nextHeight}px`;
        el.style.overflowY = el.scrollHeight > 140 ? "auto" : "hidden";
      }
    });
  };

  const resetTextareaHeight = () => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.overflowY = "hidden";
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup abort errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const runSearch = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    if (recognitionRef.current && isListening) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      setIsListening(false);
    }

    setVoiceNotice(null);
    setLoading(true);
    void recordSearchQuery(trimmed);

    const priorMessages = messages;
    const userMsg: QuickAiMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);

    let sourceRecipes = recipes;
    if (sourceRecipes.length === 0) {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        sourceRecipes = loadOfflineRecipesCache();
      } else {
        try {
          sourceRecipes = (await getDocs(collection(db, "recipes"))).docs.map(d => ({ id: d.id, ...d.data() }) as Recipe);
          saveOfflineRecipesCache(sourceRecipes);
        } catch {
          sourceRecipes = loadOfflineRecipesCache();
        }
      }
    }

    // Detect if the chef named a new recipe in this turn; otherwise stay scoped to active recipe(s)
    const mentionedInTurn = detectScopedRecipes(trimmed, sourceRecipes);
    const activeScope = mentionedInTurn.length > 0 ? mentionedInTurn : scopedRecipes;
    if (mentionedInTurn.length > 0) {
      setScopedRecipes(mentionedInTurn);
    }

    const pushReply = (content: string, source: "ai" | "offline") => {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "assistant",
          content,
          source,
        },
      ]);
      if (activeScope.length === 0) {
        const mentionedInReply = detectScopedRecipes(content, sourceRecipes);
        if (mentionedInReply.length > 0) {
          setScopedRecipes(mentionedInReply);
        }
      }
    };

    const useOfflineFallback = () => {
      const offlinePool =
        mentionedInTurn.length === 0 && activeScope.length > 0
          ? activeScope
          : sourceRecipes;
      const offline = answerSpecOffline(trimmed, offlinePool);
      pushReply(offline.text, "offline");
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      useOfflineFallback();
      setLoading(false);
      return;
    }

    try {
      const contextRecipes =
        activeScope.length > 0
          ? [
              ...activeScope,
              ...sourceRecipes.filter((r) => !activeScope.some((s) => s.id === r.id)),
            ]
          : sourceRecipes;
      const contextStr = buildAiRecipeContext(contextRecipes);

      const recentTurns = priorMessages.slice(-6);
      let composedQuestion = trimmed;
      if (recentTurns.length > 0 || activeScope.length > 0) {
        const historyBlock = recentTurns
          .map((m) => `${m.role === "user" ? "Chef" : "Vault AI"}: ${m.content}`)
          .join("\n");
        const scopeLine =
          activeScope.length > 0
            ? `Active recipe scope: ${activeScope.map((r) => r.name).join(", ")}. Stay focused on this scope for follow-up questions unless the user clearly switches to a different dish.`
            : "Stay consistent with the conversation thread.";
        composedQuestion = [
          scopeLine,
          historyBlock ? `RECENT CONVERSATION:\n${historyBlock}` : "",
          `FOLLOW-UP QUESTION:\n${trimmed}`,
        ]
          .filter(Boolean)
          .join("\n\n");
      }

      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: composedQuestion,
          context: contextStr,
          concise: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        useOfflineFallback();
        return;
      }
      pushReply(data?.text || "No response generated.", "ai");
    } catch (err) {
      console.warn("[AI] Falling back to offline recipe lookup:", err);
      useOfflineFallback();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!externalSearch || externalSearch.id === lastExternalIdRef.current) return;
    lastExternalIdRef.current = externalSearch.id;
    setQueryText(externalSearch.query);
    syncTextareaHeight();
    void runSearch(externalSearch.query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSearch]);

  const handleToggleVoice = () => {
    if (loading) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceNotice("Voice dictation is not supported in this browser. Type your question instead.");
      return;
    }

    try {
      setVoiceNotice(null);
      const existing = queryText.trim();
      voicePrefixRef.current = existing ? `${existing} ` : "";

      const recognition = new Ctor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US";

      let receivedResult = false;
      let receivedError = false;
      let capturedTranscript = "";

      recognition.onresult = (event) => {
        receivedResult = true;
        let finalPart = "";
        let interimPart = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript ?? "";
          if (event.results[i]?.isFinal) {
            finalPart += piece;
          } else {
            interimPart += piece;
          }
        }
        const combined = `${voicePrefixRef.current}${finalPart}${interimPart}`.trimStart();
        capturedTranscript = combined;
        setQueryText(combined);
        syncTextareaHeight();
      };

      recognition.onerror = (event) => {
        receivedError = true;
        setIsListening(false);
        recognitionRef.current = null;
        const code = event.error;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setVoiceNotice("Microphone blocked here. Allow mic access or open the app in a standalone browser tab.");
        } else if (code === "no-speech") {
          setVoiceNotice("No speech detected. Tap the mic and speak closer to try again.");
        } else if (code === "audio-capture") {
          setVoiceNotice("No microphone detected on this device.");
        } else if (code !== "aborted") {
          setVoiceNotice("Voice input unavailable right now. Please type your question.");
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (receivedResult && !receivedError && capturedTranscript.trim()) {
          void runSearch(capturedTranscript);
          return;
        }
        if (!receivedResult && !receivedError) {
          setVoiceNotice("No speech captured. Check mic permission or open in a standalone browser tab.");
        }
        textareaRef.current?.focus();
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      setVoiceNotice("Could not start microphone dictation. Please type your question.");
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentQuery = queryText;
    if (!currentQuery.trim() || loading) return;
    setQueryText("");
    resetTextareaHeight();
    await runSearch(currentQuery);
  };

  const handleQuickPrompt = async (prompt: string) => {
    if (loading) return;
    setQueryText("");
    resetTextareaHeight();
    await runSearch(prompt);
  };

  const hasConversation = messages.length > 0;
  const primaryScopedName = scopedRecipes[0]?.name || "";

  const instantMatches = useMemo(() => {
    const term = queryText.trim().toLowerCase();
    if (term.length < 2 || loading || hasConversation) return [];
    return recipes
      .filter((r) =>
        r.name.toLowerCase().includes(term) ||
        r.station_assignment?.toLowerCase().includes(term) ||
        r.tags?.some((t) => t.toLowerCase().includes(term))
      )
      .slice(0, 3);
  }, [queryText, recipes, loading, hasConversation]);

  const followUpPrompts = useMemo(() => {
    if (!hasConversation) return [];
    if (scopedRecipes.length === 1) {
      return [
        `Allergens?`,
        `Hold time & min temp?`,
        `Key prep steps?`,
        `Scale for ×2?`,
      ];
    }
    return [
      `Allergens?`,
      `Hold time & min temp?`,
      `Compare steps`,
    ];
  }, [hasConversation, scopedRecipes.length]);

  const clearConversation = () => {
    setMessages([]);
    setScopedRecipes([]);
    setQueryText("");
    resetTextareaHeight();
  };

  return (
    <div ref={cardRef} className="w-full space-y-3">
      <h1 className="font-body text-[22px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#f7f5f0]">
        {greetingText}
      </h1>
      <form
        onSubmit={handleSearch}
        className={cn(
          "w-full min-h-[56px] rounded-[16px] bg-[#242427] dark:bg-[#2a2a2f] border transition-[border-color,box-shadow,background-color] duration-200",
          "flex flex-row items-end gap-1 pl-4 pr-1 py-[3px]",
          isListening
            ? "border-[#f2a65a] shadow-[0_0_0_2px_rgba(242,166,90,0.22),0_6px_18px_rgba(27,26,24,0.08)] dark:shadow-[0_0_0_2px_rgba(242,166,90,0.28),0_12px_26px_-2px_rgba(0,0,0,0.90)]"
            : "border-white/[0.08] dark:border-white/[0.15] shadow-[0_6px_18px_rgba(27,26,24,0.08),0_2px_5px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_12px_26px_-2px_rgba(0,0,0,0.90),0_4px_10px_rgba(0,0,0,0.72)] focus-within:border-[#f2a65a] focus-within:shadow-[0_0_0_2px_rgba(242,166,90,0.18),0_8px_22px_rgba(27,26,24,0.10)] dark:focus-within:shadow-[0_0_0_2px_rgba(242,166,90,0.24),0_14px_30px_-2px_rgba(0,0,0,0.95)]"
        )}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={queryText}
          onChange={(e) => {
            setQueryText(e.target.value);
            e.target.style.height = "auto";
            const nextHeight = Math.min(e.target.scrollHeight, 140);
            e.target.style.height = `${nextHeight}px`;
            e.target.style.overflowY = e.target.scrollHeight > 140 ? "auto" : "hidden";
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSearch(e);
            }
          }}
          placeholder={
            isListening
              ? "Listening…"
              : hasConversation
                ? primaryScopedName
                  ? `Follow up on ${primaryScopedName}…`
                  : "Ask a follow-up…"
                : "Ask about a recipe"
          }
          className="vault-command-input flex-1 min-w-0 my-[3px]"
          aria-label={hasConversation ? "Ask a follow-up question" : "Ask about a recipe"}
        />

        <button
          type="button"
          onClick={handleToggleVoice}
          disabled={loading}
          className={cn(
            "w-[48px] h-[48px] min-w-[48px] min-h-[48px] rounded-[12px] flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50",
            isListening
              ? "bg-[#f2a65a] text-[#161618]"
              : "text-[#c5c1b8] hover:text-[#f7f5f0] hover:bg-white/[0.06]"
          )}
          aria-label={isListening ? "Stop Recording" : "Start Recording"}
          aria-pressed={isListening}
          title={isListening ? "Stop Recording" : "Start Recording"}
        >
          {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        <button
          type="submit"
          disabled={loading || !queryText.trim()}
          className="w-[56px] h-[48px] min-w-[56px] min-h-[48px] px-0 rounded-[12px] bg-[#f2a65a] text-[#161618] font-body text-[15px] font-semibold flex items-center justify-center shrink-0 shadow-[0_3px_10px_rgba(27,26,24,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_6px_14px_-2px_rgba(0,0,0,0.65)] hover:opacity-95 active:scale-[0.98] transition-[opacity,transform,box-shadow] duration-150 disabled:opacity-55 cursor-pointer"
          aria-label={loading ? "Searching recipes" : "Ask"}
          title={loading ? "Searching recipes" : "Ask"}
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Ask"}
        </button>
      </form>

      {instantMatches.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#a9a59d] shrink-0">
            Jump:
          </span>
          {instantMatches.map((match) => {
            const stationColor = STATION_COLORS[match.station_assignment?.toUpperCase() || "OTHER"] || STATION_COLORS.OTHER;
            return (
              <Link
                key={match.id}
                to={`/recipe/${match.id}`}
                className="inline-flex items-center gap-2 min-h-[48px] px-3.5 rounded-[12px] bg-[#242427] border border-white/[0.06] text-[13.5px] font-medium text-[#f7f5f0] whitespace-nowrap shrink-0 hover:bg-[#2e2e32]"
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: stationColor }} />
                <span className="truncate max-w-[150px]">{match.name}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#f2a65a] shrink-0" />
              </Link>
            );
          })}
        </div>
      )}

      {(isListening || voiceNotice) && (
        <div
          className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-[14px] bg-[#242427] border border-[#f2a65a]/30 text-[13px] text-[#f7f5f0]"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {isListening && (
              <span className="voice-eq" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            )}
            <span className="truncate">
              {isListening
                ? "Listening… review transcript, then tap Ask"
                : voiceNotice}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isListening) {
                handleToggleVoice();
              } else {
                setVoiceNotice(null);
              }
            }}
            className="min-h-[48px] px-3 text-[12px] font-bold uppercase tracking-wider text-[#f2a65a] shrink-0 cursor-pointer"
          >
            {isListening ? "Stop" : "Dismiss"}
          </button>
        </div>
      )}

      <AnimatePresence>
        {hasConversation && (
          <motion.div
            key="conversation"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="rounded-[18px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.15] overflow-hidden shadow-[0_8px_22px_rgba(27,26,24,0.09),0_2px_6px_rgba(27,26,24,0.05)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_14px_30px_-2px_rgba(0,0,0,0.92),0_5px_12px_rgba(0,0,0,0.78)]"
          >
            {/* Header with active scope pill & New chat reset */}
            <div className="px-4 py-2.5 border-b border-white/[0.08] dark:border-white/[0.12] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#a9a59d] shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#f2a65a]" aria-hidden="true" />
                  <span>Vault AI</span>
                </span>
                {scopedRecipes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setScopedRecipes([])}
                    title="Clear recipe scope to ask about all recipes"
                    className="inline-flex items-center gap-1 min-h-[48px] -my-2 px-2.5 rounded-[10px] text-[12px] font-semibold text-[#f2a65a] hover:bg-white/[0.06] cursor-pointer max-w-full"
                  >
                    <span className="truncate max-w-[180px]">
                      Scoped: {scopedRecipes.map((r) => r.name).join(", ")}
                    </span>
                    <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={clearConversation}
                className="min-h-[48px] -my-2 px-3 rounded-[10px] text-[12.5px] font-semibold text-[#c5c1b8] hover:text-[#f7f5f0] hover:bg-white/[0.06] cursor-pointer shrink-0"
              >
                New chat
              </button>
            </div>

            {/* Scrollable conversation thread */}
            <div
              ref={threadScrollRef}
              className="px-4 py-3.5 space-y-3 max-h-[340px] overflow-y-auto overscroll-contain"
              role="log"
              aria-live="polite"
            >
              {messages.map((msg) =>
                msg.role === "user" ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-[14px] rounded-tr-[4px] bg-[#f2a65a] text-[#161618] px-3.5 py-2 text-[14px] font-medium leading-snug shadow-[0_2px_8px_rgba(217,124,43,0.22)]">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className="rounded-[14px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.06] dark:border-white/[0.10] px-3.5 py-3 space-y-2"
                  >
                    <div className="markdown-body text-[14.5px] leading-relaxed text-[#f7f5f0] [&_strong]:text-[#f7f5f0]">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                    {msg.source === "offline" && (
                      <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#f2a65a]">
                        <WifiOff className="w-3 h-3" aria-hidden="true" />
                        <span>Offline Lookup · Saved Recipes</span>
                      </div>
                    )}
                  </div>
                )
              )}

              {loading && (
                <div
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[12px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.06] text-[13.5px] text-[#c5c1b8]"
                  role="status"
                >
                  <Sparkles className="w-4 h-4 text-[#f2a65a] shrink-0" aria-hidden="true" />
                  <span>{primaryScopedName ? `Checking ${primaryScopedName}…` : "Checking your recipes…"}</span>
                  <span className="ai-thinking-dots ml-auto" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
              )}
            </div>

            {/* Scoped follow-up quick chips */}
            {!loading && followUpPrompts.length > 0 && (
              <div className="px-4 py-2.5 border-t border-white/[0.08] dark:border-white/[0.12] flex items-center gap-2 overflow-x-auto scrollbar-hide">
                {followUpPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleQuickPrompt(prompt)}
                    className="min-h-[48px] px-3.5 rounded-[12px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.10] dark:border-white/[0.14] text-[13px] font-medium text-[#f7f5f0] whitespace-nowrap shrink-0 hover:border-[#f2a65a] hover:text-[#f2a65a] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ALLERGEN_COLORS: Record<string, string> = {
  gluten: "bg-yellow-400",
  dairy: "bg-red-500",
  nuts: "bg-orange-500",
  soy: "bg-purple-500",
  shellfish: "bg-pink-500",
  eggs: "bg-blue-400",
  fish: "bg-cyan-500"
};

const STATION_COLORS: Record<string, string> = {
  GRILL: "var(--station-grill)",
  SAUTÉ: "var(--station-saute)",
  FRYER: "var(--station-fryer)",
  PREP: "var(--station-prep)",
  SALAD: "var(--station-salad)",
  PIZZA: "var(--station-pizza)",
  BAR: "var(--station-bar)",
  OTHER: "var(--station-other)"
};

const STATION_TEXT_COLORS: Record<string, string> = {
  GRILL: "var(--station-grill-text)",
  SAUTÉ: "var(--station-saute-text)",
  FRYER: "var(--station-fryer-text)",
  PREP: "var(--station-prep-text)",
  SALAD: "var(--station-salad-text)",
  PIZZA: "var(--station-pizza-text)",
  BAR: "var(--station-bar-text)",
  OTHER: "var(--station-other-text)"
};

const GridCard = ({ recipe }: { recipe: Recipe }) => {
  const isBatch = recipe.type === 'batch';
  const stationColor = STATION_COLORS[recipe.station_assignment.toUpperCase()] || STATION_COLORS.OTHER;

  return (
    <Link 
      to={`/recipe/${recipe.id}`} 
      className={cn("grid-card group", isBatch && "batch-type")}
      style={{ borderColor: isBatch ? 'var(--color-amber)' : 'var(--color-border)' }}
    >
      <div 
        className="grid-card-accent" 
        style={{ backgroundColor: isBatch ? 'var(--color-amber)' : stationColor }}
      />
      <div className="grid-card-top">
        {recipe.platingPhotoUrl && (
          <img
            src={recipe.platingPhotoUrl}
            alt={`${recipe.name} plating`}
            className="grid-card-thumb"
            loading="lazy"
          />
        )}
        <div className="grid-card-tags">
          <span 
            className="grid-tag station uppercase"
            style={{ color: stationColor, borderColor: stationColor, backgroundColor: `${stationColor}15` }}
          >
            {recipe.station_assignment}
          </span>
          <span className={cn("grid-tag category uppercase inline-flex items-center gap-1", isBatch && "batch")}>
            {isBatch ? (
              <>
                <Settings className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>BATCH</span>
              </>
            ) : "MENU"}
          </span>
        </div>
        <h3 className="grid-card-name">{recipe.name}</h3>
      </div>
      {recipe.allergens && recipe.allergens.length > 0 && (
        <div className="allergen-chips">
          {recipe.allergens.map(allergen => (
            <span key={allergen} className="allergen-chip">
              {allergen}
            </span>
          ))}
        </div>
      )}
      {isBatch && (
        <div className="grid-card-batch-icon" aria-hidden="true">
          <Settings className="w-3.5 h-3.5" />
        </div>
      )}
    </Link>
  );
};

const EMPTY_STEP_CHECKS: Record<number, boolean> = {};

interface BriefingCardProps {
  recipe: Recipe;
  index: number;
  total: number;
  stationName: string;
  stationColor: string;
  stationTextColor: string;
  recipeChecks: Record<number, boolean>;
  onToggleCheck: (recipeId: string, stepIndex: number) => void;
}

const formatLabel = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

const BriefingCard = memo(({
  recipe,
  index,
  total,
  stationName,
  stationColor,
  stationTextColor,
  recipeChecks,
  onToggleCheck,
}: BriefingCardProps) => {
  const [showAllSteps, setShowAllSteps] = useState(false);
  const normalizedStation = stationName.trim().toUpperCase();
  const visibleTags = (recipe.tags || []).filter(
    (tag) => tag.trim() && tag.trim().toUpperCase() !== normalizedStation
  );
  const allergens = (recipe.allergens || []).filter((a) => a.trim());
  const highlightSteps = formatRecipeSteps(recipe.steps);
  const hasExtraSteps = highlightSteps.length > 3;
  const visibleHighlights = showAllSteps ? highlightSteps : highlightSteps.slice(0, 3);
  const remainingStepsCount = Math.max(0, highlightSteps.length - 3);
  const holdDisplay = formatHoldTime(
    recipe.food_safety_metadata.hold_time,
    recipe.food_safety_metadata.hold_time_minutes
  );

  return (
    <div className="briefing-deck-card w-full h-full min-h-0 flex flex-col overflow-hidden px-0.5">
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide pb-4 space-y-4">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <h3 className="flex-1 min-w-0 font-display text-[32px] sm:text-[36px] font-extrabold text-[#f7f5f0] leading-[1.06] tracking-[-0.01em]">
              {recipe.name}
            </h3>
            {recipe.platingPhotoUrl && (
              <img
                src={recipe.platingPhotoUrl}
                alt={`${recipe.name} plating reference`}
                className="w-[72px] h-[72px] sm:w-[84px] sm:h-[84px] rounded-[14px] object-cover shrink-0 border border-white/[0.10] dark:border-white/[0.16] shadow-[0_6px_16px_rgba(27,26,24,0.12)] dark:shadow-[0_10px_22px_-2px_rgba(0,0,0,0.90)]"
                loading="lazy"
                decoding="async"
              />
            )}
          </div>

          {allergens.length > 0 && (
            <div
              role="note"
              aria-label="Allergens"
              className="w-full rounded-[14px] bg-[#f2efe9] text-[#161618] px-4 py-3 text-[15px] font-semibold leading-snug shadow-[0_4px_12px_rgba(27,26,24,0.10)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_10px_22px_-2px_rgba(0,0,0,0.85)]"
            >
              Allergens: {allergens.map((a) => a.trim().toLowerCase()).join(", ")}
            </div>
          )}

          {visibleTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {visibleTags.map((tag) => (
                <span
                  key={tag}
                  className="text-[12px] font-mono font-semibold text-[#a9a59d] border border-white/[0.10] px-2 py-0.5 rounded-[6px] uppercase tracking-[0.06em] leading-snug"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-start gap-8 sm:gap-12 pt-1">
          <div>
            <p className="font-body text-[14px] text-[#c5c1b8] leading-snug mb-1">
              Cook to at least
            </p>
            <p className="font-display text-[32px] font-extrabold text-[#f2a65a] leading-none tabular-nums">
              {formatMinTempC(recipe.food_safety_metadata)}
            </p>
          </div>
          <div>
            <p className="font-body text-[14px] text-[#c5c1b8] leading-snug mb-1">
              Hold time
            </p>
            <p className="font-display text-[32px] font-extrabold text-[#f7f5f0] leading-none tabular-nums">
              {holdDisplay}
            </p>
          </div>
        </div>

        {visibleHighlights.length > 0 && (
          <div className="space-y-3 pt-1">
            {visibleHighlights.map((step, i) => {
              const isChecked = Boolean(recipeChecks[i]);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onToggleCheck(recipe.id, i)}
                  aria-pressed={isChecked}
                  className={cn(
                    "w-full min-h-[72px] flex items-center gap-4 px-4 py-4 rounded-[18px] border text-left transition-[background-color,border-color,box-shadow] cursor-pointer",
                    isChecked
                      ? "bg-[#2a2723] border-[#f2a65a] shadow-[0_5px_14px_rgba(217,124,43,0.14)] dark:shadow-[inset_0_1px_0_rgba(242,166,90,0.22),0_10px_22px_-2px_rgba(0,0,0,0.88)]"
                      : "bg-[#242427] dark:bg-[#2a2a2f] border-white/[0.08] dark:border-white/[0.15] shadow-[0_6px_16px_rgba(27,26,24,0.07),0_2px_4px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_24px_-2px_rgba(0,0,0,0.90),0_4px_10px_rgba(0,0,0,0.74)] hover:bg-[#2c2c30] dark:hover:bg-[#323238]"
                  )}
                >
                  <span
                    className={cn(
                      "w-7 h-7 rounded-[6px] border-2 flex items-center justify-center shrink-0 transition-colors",
                      isChecked
                        ? "bg-[#f2a65a] border-[#f2a65a] text-[#161618]"
                        : "bg-[#f7f5f0] border-[#f7f5f0] text-transparent"
                    )}
                    aria-hidden="true"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </span>
                  <p className={cn("font-body text-[15px] text-[#f7f5f0] leading-[1.4]", isChecked && "line-through opacity-75")}>
                    {i + 1}. {step}
                  </p>
                </button>
              );
            })}
            {hasExtraSteps && (
              <button
                type="button"
                onClick={() => setShowAllSteps((prev) => !prev)}
                aria-expanded={showAllSteps}
                className="w-full min-h-[48px] px-4 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.15] text-[#f2a65a] font-body text-[14px] font-semibold flex items-center justify-center gap-2 shadow-[0_4px_12px_rgba(27,26,24,0.07)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_20px_-2px_rgba(0,0,0,0.86)] hover:bg-[#2c2c30] dark:hover:bg-[#323238] transition-[background-color,box-shadow] cursor-pointer"
              >
                <span>
                  {showAllSteps
                    ? "Show fewer steps"
                    : `Show all ${highlightSteps.length} steps (+${remainingStepsCount} more)`}
                </span>
                <ChevronDown
                  className={cn("w-4 h-4 transition-transform duration-200", showAllSteps && "rotate-180")}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
BriefingCard.displayName = "BriefingCard";

const QuickReferenceDeck = ({ recipes, onClose, stationName }: { recipes: Recipe[], onClose: () => void, stationName: string }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [briefingChecks, setBriefingChecks] = useState<Record<string, Record<number, boolean>>>({});
  const [jumpSheetOpen, setJumpSheetOpen] = useState(false);
  const trackedDeckOpensRef = useRef<Set<string>>(new Set());
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const currentIndexRef = useRef(0);
  const scrollSettleTimerRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);

  currentIndexRef.current = currentIndex;
  const total = recipes.length;
  const currentRecipe = recipes[currentIndex];
  const stationKey = stationName.trim().toUpperCase();
  const stationColor = STATION_COLORS[stationKey] || STATION_COLORS.OTHER;
  const stationTextColor = STATION_TEXT_COLORS[stationKey] || STATION_TEXT_COLORS.OTHER;

  const updateProgressBar = useCallback((fraction: number) => {
    const el = progressFillRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(1, fraction));
    el.style.transform = `scaleX(${clamped})`;
  }, []);

  const scrollToIndex = useCallback((targetIndex: number, behavior: ScrollBehavior = "smooth") => {
    const scroller = scrollerRef.current;
    if (!scroller || total === 0) return;
    const clamped = Math.max(0, Math.min(total - 1, targetIndex));
    const slideWidth = scroller.clientWidth;
    if (slideWidth <= 0) return;
    scroller.scrollTo({ left: clamped * slideWidth, behavior });
    if (behavior === "auto" && clamped !== currentIndexRef.current) {
      currentIndexRef.current = clamped;
      setCurrentIndex(clamped);
    }
    updateProgressBar(total > 0 ? (clamped + 1) / total : 0);
  }, [total, updateProgressBar]);

  const paginate = useCallback((newDirection: number) => {
    const next = currentIndexRef.current + newDirection;
    if (next >= 0 && next < total) {
      currentIndexRef.current = next;
      setCurrentIndex(next);
      scrollToIndex(next, "smooth");
    }
  }, [total, scrollToIndex]);

  const handleJumpSelect = useCallback((deckIndex: number) => {
    scrollToIndex(deckIndex, "auto");
  }, [scrollToIndex]);

  const handleToggleCheck = useCallback((recipeId: string, stepIndex: number) => {
    setBriefingChecks((prev) => {
      const existing = prev[recipeId] || {};
      return {
        ...prev,
        [recipeId]: {
          ...existing,
          [stepIndex]: !existing[stepIndex],
        },
      };
    });
  }, []);

  useEffect(() => {
    if (currentIndex >= total && total > 0) {
      setCurrentIndex(total - 1);
      currentIndexRef.current = total - 1;
    }
  }, [total, currentIndex]);

  useEffect(() => {
    updateProgressBar(total > 0 ? (currentIndex + 1) / total : 0);
  }, [currentIndex, total, updateProgressBar]);

  useEffect(() => {
    if (!currentRecipe?.id || trackedDeckOpensRef.current.has(currentRecipe.id)) return;
    trackedDeckOpensRef.current.add(currentRecipe.id);
    void recordRecipeOpen(currentRecipe);
  }, [currentRecipe]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const commitSettledIndex = () => {
      const slideWidth = scroller.clientWidth;
      if (slideWidth <= 0 || total === 0) return;
      const settled = Math.max(0, Math.min(total - 1, Math.round(scroller.scrollLeft / slideWidth)));
      if (settled !== currentIndexRef.current) {
        currentIndexRef.current = settled;
        setCurrentIndex(settled);
      }
      updateProgressBar((settled + 1) / total);
    };

    const handleScroll = () => {
      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(() => {
          rafIdRef.current = null;
          const slideWidth = scroller.clientWidth;
          if (slideWidth > 0 && total > 0) {
            const floatIdx = scroller.scrollLeft / slideWidth;
            updateProgressBar((floatIdx + 1) / total);
          }
        });
      }
      if (scrollSettleTimerRef.current !== null) {
        window.clearTimeout(scrollSettleTimerRef.current);
      }
      scrollSettleTimerRef.current = window.setTimeout(() => {
        scrollSettleTimerRef.current = null;
        commitSettledIndex();
      }, 120);
    };

    const handleScrollEnd = () => {
      if (scrollSettleTimerRef.current !== null) {
        window.clearTimeout(scrollSettleTimerRef.current);
        scrollSettleTimerRef.current = null;
      }
      commitSettledIndex();
    };

    scroller.addEventListener("scroll", handleScroll, { passive: true });
    scroller.addEventListener("scrollend", handleScrollEnd as EventListener, { passive: true });

    const resizeObserver = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          const slideWidth = scroller.clientWidth;
          if (slideWidth > 0) {
            scroller.scrollLeft = currentIndexRef.current * slideWidth;
          }
        })
      : null;
    resizeObserver?.observe(scroller);

    return () => {
      scroller.removeEventListener("scroll", handleScroll);
      scroller.removeEventListener("scrollend", handleScrollEnd as EventListener);
      resizeObserver?.disconnect();
      if (scrollSettleTimerRef.current !== null) {
        window.clearTimeout(scrollSettleTimerRef.current);
        scrollSettleTimerRef.current = null;
      }
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [total, updateProgressBar]);

  useEffect(() => {
    if (jumpSheetOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        paginate(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        paginate(-1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [paginate, onClose, jumpSheetOpen]);

  const stationTitleLabel = stationName.trim()
    ? stationName.trim().charAt(0).toUpperCase() + stationName.trim().slice(1).toLowerCase()
    : "Station";

  return (
    <div className="briefing-deck-shell fixed inset-0 z-[100] bg-[#161618] text-[#f7f5f0] flex flex-col overflow-hidden">
      <header className="w-full max-w-md sm:max-w-[640px] mx-auto flex items-baseline justify-between gap-3 pt-1 mb-3 shrink-0">
        <h2 className="font-display text-[26px] font-extrabold text-[#f7f5f0] leading-none truncate">
          {stationTitleLabel} briefing
        </h2>
        <span className="font-body text-[15px] font-medium text-[#a9a59d] tabular-nums shrink-0">
          {currentIndex + 1} of {total}
        </span>
      </header>

      <div
        role="progressbar"
        aria-label="Briefing progress"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={currentIndex + 1}
        className="w-full max-w-md sm:max-w-[640px] mx-auto h-1 rounded-full bg-[#303034] overflow-hidden mb-3 shrink-0"
      >
        <div
          ref={progressFillRef}
          className="w-full h-full origin-left rounded-full will-change-transform"
          style={{
            backgroundColor: stationColor,
            transform: `scaleX(${total > 0 ? (currentIndex + 1) / total : 0})`,
          }}
        />
      </div>

      <div
        ref={scrollerRef}
        role="region"
        aria-label={`${stationName} briefing cards`}
        className="flex-1 min-h-0 w-full max-w-md sm:max-w-[640px] mx-auto flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory scrollbar-hide"
        style={{
          WebkitOverflowScrolling: "touch",
          overscrollBehaviorX: "contain",
        }}
      >
        {recipes.map((recipe, idx) => {
          const isMounted = Math.abs(idx - currentIndex) <= 1;
          return (
            <div
              key={recipe.id}
              aria-hidden={idx !== currentIndex}
              className="w-full h-full min-h-0 shrink-0 snap-center snap-always"
            >
              {isMounted && (
                <BriefingCard
                  recipe={recipe}
                  index={idx}
                  total={total}
                  stationName={stationName}
                  stationColor={stationColor}
                  stationTextColor={stationTextColor}
                  recipeChecks={briefingChecks[recipe.id] || EMPTY_STEP_CHECKS}
                  onToggleCheck={handleToggleCheck}
                />
              )}
            </div>
          );
        })}
      </div>

      <footer className="w-full max-w-md sm:max-w-[640px] mx-auto pt-3 space-y-2.5 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => paginate(-1)}
            disabled={currentIndex === 0}
            aria-label="Previous recipe"
            className="flex-1 min-h-[54px] px-4 rounded-[16px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.15] text-[#f7f5f0] font-body text-[16px] font-medium shadow-[0_5px_14px_rgba(27,26,24,0.07)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_22px_-2px_rgba(0,0,0,0.88)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] disabled:opacity-40 transition-[background-color,box-shadow] cursor-pointer"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => paginate(1)}
            disabled={currentIndex === total - 1}
            aria-label="Next recipe"
            className="flex-[1.7] min-h-[54px] px-5 rounded-[16px] bg-[#f2a65a] text-[#161618] font-body text-[16px] font-semibold shadow-[0_6px_18px_rgba(217,124,43,0.32)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_12px_24px_-2px_rgba(0,0,0,0.80)] hover:opacity-95 disabled:opacity-45 transition-opacity cursor-pointer"
          >
            Next recipe
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close briefing"
            className="min-h-[48px] px-2 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.15] text-[#f7f5f0] font-body text-[15px] font-medium shadow-[0_4px_12px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_18px_-2px_rgba(0,0,0,0.85)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] transition-[background-color,box-shadow] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => setJumpSheetOpen(true)}
            aria-label="Jump to recipe"
            aria-haspopup="dialog"
            aria-expanded={jumpSheetOpen}
            className="min-h-[48px] px-2 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.15] text-[#f7f5f0] font-body text-[15px] font-medium shadow-[0_4px_12px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_18px_-2px_rgba(0,0,0,0.85)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] transition-[background-color,box-shadow] cursor-pointer"
          >
            Jump to
          </button>
          {currentRecipe ? (
            <Link
              to={`/recipe/${currentRecipe.id}`}
              className="min-h-[48px] px-2 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.15] text-[#f7f5f0] font-body text-[15px] font-medium shadow-[0_4px_12px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_18px_-2px_rgba(0,0,0,0.85)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] transition-[background-color,box-shadow] flex items-center justify-center"
            >
              Full recipe
            </Link>
          ) : (
            <span className="min-h-[48px] px-2 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] text-[#a9a59d] font-body text-[15px] font-medium flex items-center justify-center opacity-50">
              Full recipe
            </span>
          )}
        </div>
      </footer>

      <BriefingJumpSheet
        open={jumpSheetOpen}
        stationName={stationName}
        stationColor={stationColor}
        stationTextColor={stationTextColor}
        recipes={recipes}
        currentIndex={currentIndex}
        onSelect={handleJumpSelect}
        onClose={() => setJumpSheetOpen(false)}
      />
    </div>
  );
};

const CORE_STATIONS = ['GRILL', 'SAUTÉ', 'FRYER', 'PREP', 'SALAD', 'PIZZA', 'BAR'];
const STATION_ORDER = [...CORE_STATIONS, 'OTHER'];

const RecipeList = () => {
  const navigate = useNavigate();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [excludedAllergens, setExcludedAllergens] = useState<string[]>([]);
  const [collapsedStations, setCollapsedStations] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('rv-station-collapse');
    return saved ? JSON.parse(saved) : {};
  });
  const [showPrepList, setShowPrepList] = useState(false);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);
  const { user, userProfile, isAdmin, pendingUsersCount, can } = useAuth();
  const canEditRecipes = isAdmin || can("editRecipes");
  const activeFilterCount = (selectedTag ? 1 : 0) + excludedAllergens.length;
  const allergenOptions = useMemo(() => Object.keys(ALLERGEN_COLORS), []);

  useEffect(() => {
    localStorage.setItem('rv-station-collapse', JSON.stringify(collapsedStations));
  }, [collapsedStations]);

  const toggleStation = (station: string) => {
    setCollapsedStations(prev => ({ ...prev, [station]: !prev[station] }));
  };

  const toggleExcludedAllergen = (allergen: string) => {
    setExcludedAllergens(prev =>
      prev.includes(allergen) ? prev.filter(a => a !== allergen) : [...prev, allergen]
    );
  };

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    recipes.forEach(r => r.tags?.forEach(t => tags.add(t)));
    return Array.from(tags).sort();
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (selectedTag && !r.tags?.includes(selectedTag)) return false;
      if (excludedAllergens.length > 0) {
        const recipeAllergens = (r.allergens || []).map((a) => a.toLowerCase());
        if (excludedAllergens.some((ex) => recipeAllergens.includes(ex))) {
          return false;
        }
      }
      return true;
    });
  }, [recipes, selectedTag, excludedAllergens]);

  const groupedRecipes = useMemo(() => {
    const grouped = filteredRecipes.reduce((acc, recipe) => {
      const station = recipe.station_assignment?.toUpperCase() || 'OTHER';
      if (!acc[station]) acc[station] = [];
      acc[station].push(recipe);
      return acc;
    }, {} as Record<string, Recipe[]>);
    return grouped;
  }, [filteredRecipes]);

  const stationsToRender = useMemo(() => {
    const noFilters = !selectedTag && excludedAllergens.length === 0;
    const stations = STATION_ORDER.filter(s =>
      (noFilters && CORE_STATIONS.includes(s)) || (groupedRecipes[s]?.length || 0) > 0
    );
    Object.keys(groupedRecipes).forEach(s => {
      if (!STATION_ORDER.includes(s) && groupedRecipes[s].length > 0) {
        stations.push(s);
      }
    });
    return stations;
  }, [groupedRecipes, selectedTag, excludedAllergens]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    const cached = loadOfflineRecipesCache();
    if (cached.length > 0 && recipes.length === 0) {
      setRecipes(cached);
      setLoading(false);
    }

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const q = collection(db, "recipes");
      unsubscribe = onSnapshot(q, (snapshot) => {
        if (cancelled) return;
        const recipeData = snapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data({ serverTimestamps: "estimate" })
          }) as Recipe)
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        if (recipeData.length > 0 || !snapshot.metadata.fromCache) {
          setRecipes(recipeData);
          if (recipeData.length > 0) {
            saveOfflineRecipesCache(recipeData);
          }
        }
        setLoading(false);

        // Seed only when confirmed empty from the server (never while offline)
        if (recipeData.length === 0 && !snapshot.metadata.fromCache && user) {
          const seedData = [
            {
              name: "Classic Smash Burger",
              description: "A diner-style classic with a crispy crust and juicy center. Perfected over years of backyard grilling.",
              base_yield_quantity: 1,
              base_yield_unit: "burger",
              station_assignment: "Grill",
              food_safety_metadata: { min_temp: 71, temp_unit: "C", hold_time: 2, hold_time_minutes: 0 },
              ingredients: [
                { id: "i1", name: "Beef Patty (80/20)", quantity: 150, unit: "g" },
                { id: "i2", name: "Brioche Bun", quantity: 1, unit: "count" },
                { id: "i3", name: "American Cheese", quantity: 1, unit: "slice" }
              ],
              steps: ["Preheat grill to 230°C", "Smash patty for 10 seconds", "Cook until 71°C internal"],
              tags: ["Main Course", "Signature"],
              allergens: ["gluten", "dairy"],
              private_notes: "Use the heavy press for better crust.",
              authorUid: user.uid,
              createdAt: serverTimestamp()
            },
            {
              name: "Truffle Fries",
              description: "Elevated comfort food. These fries are tossed in premium truffle oil and aged parmesan.",
              base_yield_quantity: 1,
              base_yield_unit: "order",
              station_assignment: "Fryer",
              food_safety_metadata: { min_temp: 60, temp_unit: "C", hold_time: 0, hold_time_minutes: 15 },
              ingredients: [
                { id: "i4", name: "Russet Fries", quantity: 200, unit: "g" },
                { id: "i5", name: "Truffle Oil", quantity: 5, unit: "ml" },
                { id: "i6", name: "Parmesan", quantity: 10, unit: "g" }
              ],
              steps: ["Fry at 175°C for 3.5 mins", "Toss with oil and cheese immediately"],
              tags: ["Appetizer", "Vegetarian"],
              allergens: ["dairy"],
              private_notes: "Don't over-oil or they get soggy.",
              authorUid: user.uid,
              createdAt: serverTimestamp()
            }
          ];
          seedData.forEach(async (recipe) => {
            try {
              await addDoc(collection(db, "recipes"), recipe);
            } catch (error) {
              if (isOfflineFirestoreError(error)) {
                console.warn("[RecipeList] Firestore temporarily offline during recipe seed; skipping.");
              } else {
                handleFirestoreError(error, OperationType.CREATE, "recipes");
              }
            }
          });
        }
      }, (error) => {
        const offlineFallback = loadOfflineRecipesCache();
        if (offlineFallback.length > 0) {
          setRecipes(offlineFallback);
        } else if (isOfflineFirestoreError(error)) {
          console.warn("[RecipeList] Firestore temporarily unavailable; operating in offline mode.");
        } else {
          handleFirestoreError(error, OperationType.LIST, "recipes");
        }
        setLoading(false);
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unsubscribe?.();
    };
  }, [user]);

  const latestRecipe = useMemo(() => {
    if (recipes.length === 0) return null;
    return [...recipes].sort(
      (a, b) => getTimestampMs(b.updatedAt || b.createdAt) - getTimestampMs(a.updatedAt || a.createdAt)
    )[0];
  }, [recipes]);

  if (loading) {
    const userName = user ? user.displayName || user.email || "User" : null;
    const userRole = userProfile?.role ? formatRoleDisplayName(userProfile.role) : null;
    return <VaultLoadingScreen userName={userName} userRole={userRole} />;
  }

  const isApprovedUser = userProfile?.role === 'admin' || userProfile?.status === 'approved';
  const latestStationLabel = latestRecipe
    ? (latestRecipe.station_assignment || "OTHER").charAt(0).toUpperCase() +
      (latestRecipe.station_assignment || "OTHER").slice(1).toLowerCase()
    : "";

  return (
    <div className="max-w-[640px] lg:max-w-[960px] mx-auto px-4 sm:px-6 pt-2 pb-12 w-full space-y-6 text-[#f7f5f0]">
      {isAdmin && pendingUsersCount > 0 && (
        <Link
          to={ROUTES.ADMIN}
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 px-4 py-3 min-h-[48px] rounded-[14px] border border-[#f2a65a]/40 bg-[#3f261e] text-[#f7f5f0] shadow-[0_4px_14px_rgba(27,26,24,0.08)] dark:border-[#f2a65a]/55 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_24px_-2px_rgba(0,0,0,0.85),0_4px_10px_rgba(0,0,0,0.65)] hover:opacity-95 transition-opacity"
        >
          <span className="flex items-center gap-2.5 min-w-0 text-[14px] font-semibold">
            <span className="inline-flex items-center justify-center min-w-[24px] h-[24px] px-1.5 rounded-full bg-[#f2a65a] text-[#161618] font-mono text-xs font-bold leading-none shrink-0">
              {pendingUsersCount}
            </span>
            <span className="truncate">
              {pendingUsersCount === 1
                ? "1 new user waiting for approval"
                : `${pendingUsersCount} new users waiting for approval`}
            </span>
          </span>
          <span className="font-mono text-xs font-bold uppercase tracking-[0.06em] text-[#f2a65a] shrink-0">
            Review
          </span>
        </Link>
      )}

      {user && isApprovedUser && (
        <TermsAcceptanceBanner
          userId={user.uid}
          isApproved={isApprovedUser}
          aboutPath={ROUTES.ABOUT}
        />
      )}

      {/* Greeting & Ask Bar with Mic */}
      <QuickAISearch recipes={recipes} />

      {/* Featured Read Before Service Card */}
      {latestRecipe && (
        <Link
          to={`/recipe/${latestRecipe.id}`}
          aria-label={`Read before service: ${latestRecipe.name}`}
          className="flex items-center justify-between gap-4 rounded-[20px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.15] p-5 shadow-[0_8px_22px_rgba(27,26,24,0.09),0_2px_6px_rgba(27,26,24,0.05)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_16px_34px_-2px_rgba(0,0,0,0.95),0_6px_14px_rgba(0,0,0,0.80)] hover:bg-[#2c2c30] dark:hover:bg-[#313137] hover:shadow-[0_12px_28px_rgba(27,26,24,0.12),0_4px_10px_rgba(27,26,24,0.06)] dark:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_20px_38px_-2px_rgba(0,0,0,0.98),0_8px_18px_rgba(0,0,0,0.85)] transition-[background-color,box-shadow] duration-200 min-h-[112px]"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="font-body text-[15px] font-semibold text-[#f2a65a] leading-snug">
              Read before service
            </div>
            <div className="font-display text-[28px] sm:text-[30px] font-extrabold text-[#f7f5f0] leading-[1.08] truncate">
              {latestRecipe.name}
            </div>
            <div className="font-body text-[15px] text-[#a9a59d] truncate">
              {latestRecipe.updatedAt ? `${latestStationLabel}, updated` : latestStationLabel}
            </div>
          </div>
          {latestRecipe.platingPhotoUrl && (
            <img
              src={latestRecipe.platingPhotoUrl}
              alt={`${latestRecipe.name} dish photo`}
              className="w-[88px] h-[88px] rounded-full object-cover shrink-0 border border-white/[0.08] dark:border-white/[0.18] shadow-[0_4px_12px_rgba(27,26,24,0.12)] dark:shadow-[0_8px_20px_rgba(0,0,0,0.82)]"
            />
          )}
        </Link>
      )}

      {/* Two-Column Station Recipe Dropdown Grid */}
      <section className="space-y-3" aria-label="Stations">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-[22px] sm:text-[24px] font-extrabold text-[#f7f5f0] leading-none">
            Stations
          </h2>
          <button
            ref={filterButtonRef}
            type="button"
            onClick={() => setIsFilterSheetOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={isFilterSheetOpen}
            aria-label={activeFilterCount > 0 ? `Filter recipes, ${activeFilterCount} active` : "Filter recipes by category or allergen"}
            className={cn(
              "min-h-[48px] px-3.5 rounded-[12px] border font-body text-[14px] font-semibold inline-flex items-center gap-2 shrink-0 shadow-[0_3px_10px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_18px_-2px_rgba(0,0,0,0.85),0_2px_6px_rgba(0,0,0,0.68)] transition-[background-color,border-color,box-shadow] duration-200 cursor-pointer",
              activeFilterCount > 0
                ? "bg-[#242427] dark:bg-[#2a2a2f] border-[#f2a65a] text-[#f2a65a]"
                : "bg-[#242427] dark:bg-[#2a2a2f] border-white/[0.10] dark:border-white/[0.15] text-[#f7f5f0] hover:bg-[#2c2c30] dark:hover:bg-[#323238]"
            )}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#f2a65a] text-[#161618] font-mono text-[11px] font-bold leading-none">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="min-h-[48px] px-3.5 rounded-full bg-[#242427] dark:bg-[#2a2a2f] border border-[#f2a65a] text-[#f2a65a] text-[13px] font-medium inline-flex items-center gap-1.5 shadow-[0_3px_10px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_16px_-2px_rgba(0,0,0,0.82)] cursor-pointer"
                aria-label={`Clear category filter ${selectedTag}`}
              >
                <span>{selectedTag}</span>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            {excludedAllergens.map((allergen) => (
              <button
                key={allergen}
                type="button"
                onClick={() => toggleExcludedAllergen(allergen)}
                className="min-h-[48px] px-3.5 rounded-full bg-[#242427] dark:bg-[#2a2a2f] border border-[#f2a65a] text-[#f2a65a] text-[13px] font-medium inline-flex items-center gap-1.5 shadow-[0_3px_10px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_16px_-2px_rgba(0,0,0,0.82)] cursor-pointer"
                aria-label={`Stop hiding ${allergen}`}
              >
                <span>No {formatLabel(allergen)}</span>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setSelectedTag(null);
                setExcludedAllergens([]);
              }}
              className="min-h-[48px] px-3 text-[13px] font-medium text-[#a9a59d] hover:text-[#f7f5f0] cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}

        {stationsToRender.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {stationsToRender.map((station) => {
              const stationRecipes = groupedRecipes[station] || [];
              const isCollapsed = Boolean(collapsedStations[station]);
              const stationColor = STATION_COLORS[station] || STATION_COLORS.OTHER;
              const stationLabel = station.charAt(0).toUpperCase() + station.slice(1).toLowerCase();

              return (
                <Fragment key={station}>
                  <button
                    type="button"
                    disabled={stationRecipes.length === 0}
                    onClick={() => toggleStation(station)}
                    aria-expanded={stationRecipes.length > 0 ? !isCollapsed : undefined}
                    aria-label={
                      stationRecipes.length > 0
                        ? isCollapsed
                          ? `Show ${stationLabel} recipes (${stationRecipes.length})`
                          : `Hide ${stationLabel} recipes (${stationRecipes.length})`
                        : `${stationLabel} has no recipes yet`
                    }
                    className={cn(
                      "group rounded-[18px] bg-[#242427] dark:bg-[#2a2a2f] border overflow-hidden flex flex-col min-h-[80px] text-left shadow-[0_6px_16px_rgba(27,26,24,0.07),0_2px_4px_rgba(27,26,24,0.04)] dark:shadow-[0_14px_28px_-2px_rgba(0,0,0,0.92),0_4px_12px_rgba(0,0,0,0.78),0_0_0_1px_rgba(255,255,255,0.06)] hover:shadow-[0_10px_22px_rgba(27,26,24,0.10),0_3px_6px_rgba(27,26,24,0.05)] dark:hover:shadow-[0_18px_32px_-2px_rgba(0,0,0,0.96),0_6px_14px_rgba(0,0,0,0.84),0_0_0_1px_rgba(255,255,255,0.12)] transition-[box-shadow,background-color,border-color] duration-200 cursor-pointer disabled:cursor-default disabled:opacity-60",
                      !isCollapsed && stationRecipes.length > 0
                        ? "border-[#f2a65a]"
                        : "border-white/[0.08] dark:border-white/[0.15]"
                    )}
                  >
                    <span
                      className="h-[4px] w-full shrink-0 block"
                      style={{ backgroundColor: stationColor }}
                      aria-hidden="true"
                    />
                    <span className="flex-1 w-full flex items-center justify-between px-4 py-3 gap-2">
                      <span className="min-w-0 flex flex-col">
                        <span className="font-display text-[26px] font-bold text-[#f7f5f0] leading-[1.08] truncate">
                          {stationLabel}
                        </span>
                        <span className="font-body text-[14px] text-[#a9a59d] leading-tight mt-0.5 tabular-nums truncate">
                          {stationRecipes.length} {stationRecipes.length === 1 ? "recipe" : "recipes"}
                        </span>
                      </span>

                      {stationRecipes.length > 0 && (
                        <ChevronDown
                          className={cn(
                            "w-4 h-4 shrink-0 transition-transform duration-200",
                            !isCollapsed ? "rotate-180 text-[#f2a65a]" : "text-[#a9a59d]"
                          )}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>

                  {!isCollapsed && stationRecipes.length > 0 && (
                    <div className="col-span-2 rounded-[16px] bg-[#1c1c1f] dark:bg-[#202024] border border-white/[0.08] dark:border-white/[0.12] p-3 space-y-2.5 shadow-[0_6px_18px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_26px_-2px_rgba(0,0,0,0.88)]">
                      <div className="flex items-center justify-between px-1">
                        <span className="font-body text-[13px] font-semibold text-[#c5c1b8]">
                          {stationLabel} recipes ({stationRecipes.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleStation(station)}
                          className="min-h-[48px] px-3 text-[13px] font-medium text-[#f2a65a] cursor-pointer"
                        >
                          Hide
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {stationRecipes.map((recipe) => (
                          <GridCard key={recipe.id} recipe={recipe} />
                        ))}
                      </div>
                    </div>
                  )}
                </Fragment>
              );
            })}
          </div>
        ) : (
          <div className="py-12 px-4 text-center rounded-[18px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] shadow-[0_6px_16px_rgba(27,26,24,0.07),0_2px_4px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_14px_28px_-2px_rgba(0,0,0,0.92),0_4px_10px_rgba(0,0,0,0.78)]">
            <ChefHat className="w-10 h-10 text-[#a9a59d] mx-auto mb-2 opacity-60" aria-hidden="true" />
            <p className="text-[#c5c1b8] text-[14px]">No recipes found in the vault.</p>
          </div>
        )}
      </section>

      {/* Primary Action: Prep List + Admin-only New Recipe */}
      <div className="space-y-3 pt-1">
        <button
          type="button"
          onClick={() => setShowPrepList(true)}
          className="w-full min-h-[56px] rounded-[16px] bg-[#f2a65a] text-[#161618] font-body text-[17px] font-semibold shadow-[0_8px_24px_rgba(27,26,24,0.18)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_12px_28px_-4px_rgba(0,0,0,0.85),0_8px_24px_-4px_rgba(242,166,90,0.30)] hover:opacity-95 active:scale-[0.99] transition-[opacity,transform,box-shadow] duration-150 cursor-pointer"
          aria-label="Open batch prep list"
        >
          Open prep list
        </button>

        {isAdmin && (
          <Link
            to={ROUTES.ADD}
            className="w-full min-h-[48px] rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.15] text-[#f7f5f0] font-body text-[15px] font-semibold flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_22px_-2px_rgba(0,0,0,0.86),0_4px_10px_rgba(0,0,0,0.70)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] transition-[background-color,box-shadow] duration-200"
          >
            <Plus className="w-4 h-4 text-[#f2a65a]" strokeWidth={2.5} aria-hidden="true" />
            <span>New recipe</span>
          </Link>
        )}
      </div>

      <PrepListModal
        isOpen={showPrepList}
        onClose={() => setShowPrepList(false)}
        recipes={recipes}
        stationColors={STATION_COLORS}
      />

      <HomeFilterSheet
        open={isFilterSheetOpen}
        onClose={() => setIsFilterSheetOpen(false)}
        triggerRef={filterButtonRef}
        categories={allTags}
        selectedCategory={selectedTag}
        onSelectCategory={setSelectedTag}
        allergens={allergenOptions}
        excludedAllergens={excludedAllergens}
        onToggleAllergen={toggleExcludedAllergen}
        onClearAll={() => {
          setSelectedTag(null);
          setExcludedAllergens([]);
        }}
        matchCount={filteredRecipes.length}
      />
    </div>
  );
};

const RecipeForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, can } = useAuth();
  const canEditRecipes = isAdmin || can("editRecipes");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [newTag, setNewTag] = useState("");
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const preselectedStation = (location.state as { station?: string } | null)?.station;
  const [formData, setFormData] = useState<Omit<Recipe, "id" | "createdAt" | "authorUid">>({
    name: "",
    description: "",
    base_yield_quantity: 1,
    base_yield_unit: "order",
    station_assignment: preselectedStation || "Grill",
    food_safety_metadata: { min_temp: DEFAULT_MIN_TEMP_C, temp_unit: "C", hold_time: 0, hold_time_minutes: 15 },
    ingredients: [],
    steps: [""],
    tags: [],
    allergens: [],
    platingPhotoUrl: "",
    private_notes: "",
    type: 'menu',
    batchYield: 1000,
    batchYieldUnit: 'g',
    storage: 'fridge'
  });

  useEffect(() => {
    if (id) {
      const fetchRecipe = async () => {
        setFetching(true);
        try {
          const docRef = doc(db, "recipes", id);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data() as Recipe;
            setFormData({
              name: data.name,
              description: data.description || "",
              base_yield_quantity: data.base_yield_quantity,
              base_yield_unit: data.base_yield_unit,
              station_assignment: data.station_assignment,
              food_safety_metadata: {
                min_temp: toCelsiusTemp(data.food_safety_metadata) ?? DEFAULT_MIN_TEMP_C,
                temp_unit: "C",
                hold_time: data.food_safety_metadata.hold_time,
                hold_time_minutes: data.food_safety_metadata.hold_time_minutes || 0
              },
              ingredients: data.ingredients,
              steps: data.steps,
              tags: data.tags || [],
              allergens: data.allergens || [],
              platingPhotoUrl: data.platingPhotoUrl || "",
              private_notes: data.private_notes || "",
              type: data.type || 'menu',
              batchYield: data.batchYield || 1000,
              batchYieldUnit: data.batchYieldUnit || 'g',
              storage: data.storage || 'fridge'
            });
          }
        } catch (err) {
          console.error("Error fetching recipe:", err);
        } finally {
          setFetching(false);
        }
      };
      fetchRecipe();
    }
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canEditRecipes) return;
    setSubmitError(null);
    if (!isFirebaseConfigured || !db) {
      setSubmitError("Firebase is not configured on this deployment. Check your VITE_FIREBASE_* environment variables.");
      return;
    }
    setLoading(true);
    try {
      const { platingPhotoUrl, ...restFormData } = formData;
      const trimmedPhoto = platingPhotoUrl?.trim() || "";
      const payload = trimmedPhoto
        ? { ...restFormData, platingPhotoUrl: trimmedPhoto }
        : id
          ? { ...restFormData, platingPhotoUrl: "" }
          : restFormData;

      if (id) {
        // Update existing while preserving original authorUid & createdAt
        await setDoc(doc(db, "recipes", id), {
          ...payload,
          updatedAt: serverTimestamp(),
        }, { merge: true });
        navigate(`/recipe/${id}`, { replace: true });
      } else {
        // Create new
        const createdRef = await addDoc(collection(db, "recipes"), {
          ...payload,
          authorUid: user.uid,
          createdAt: serverTimestamp()
        });
        navigate(`/recipe/${createdRef.id}`, { replace: true });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save recipe.";
      setSubmitError(
        message.toLowerCase().includes("permission")
          ? "Permission denied by Firestore rules. Deploy the updated firestore.rules (allowing platingPhotoUrl) to your Firebase project."
          : `Could not save recipe: ${message}`
      );
      console.error("[RecipeForm] Save failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const [allRecipes, setAllRecipes] = useState<Recipe[]>([]);
  const [allVaultRecipes, setAllVaultRecipes] = useState<Recipe[]>([]);
  const [showChartImporter, setShowChartImporter] = useState(false);
  const [selectedBatchRecipe, setSelectedBatchRecipe] = useState<Recipe | null>(null);
  const [newIngName, setNewIngName] = useState("");
  const [newIngQty, setNewIngQty] = useState(0);
  const [newIngUnit, setNewIngUnit] = useState("g");
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    const fetchRecipesForForm = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'recipes'));
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Recipe));
        setAllVaultRecipes(list);
        setAllRecipes(list.filter(r => r.type === 'batch'));
      } catch (err) {
        console.error("Error loading recipes for form:", err);
      }
    };
    fetchRecipesForForm();
  }, []);

  const calcBatchFraction = (usedQty: number, usedUnit: string, bYield: number, bUnit: string) => {
    const normalise = (qty: number, unit: string) => {
      if (unit === 'kg') return qty * 1000;
      if (unit === 'L') return qty * 1000;
      return qty; // g, ml, count already base
    };

    const usedNorm = normalise(usedQty, usedUnit);
    const batchNorm = normalise(bYield, bUnit);
    const fraction = usedNorm / batchNorm;

    return {
      fraction: fraction,
      fractionFormatted: fraction.toFixed(3),
      fractionReadable: `${(fraction * 100).toFixed(1)}%`,
    };
  };

  const addIngredient = () => {
    if (!newIngName) return;
    
    const newIng: Ingredient = {
      id: selectedBatchRecipe ? selectedBatchRecipe.id : Math.random().toString(36).substr(2, 9),
      name: newIngName,
      quantity: newIngQty,
      unit: newIngUnit,
      type: selectedBatchRecipe ? 'batch_recipe' : 'raw'
    };

    if (selectedBatchRecipe) {
      const calc = calcBatchFraction(newIngQty, newIngUnit, selectedBatchRecipe.batchYield || 1, selectedBatchRecipe.batchYieldUnit || 'g');
      newIng.batchFraction = calc.fraction;
    }

    setFormData(prev => ({
      ...prev,
      ingredients: [...prev.ingredients, newIng]
    }));
    setNewIngName("");
    setNewIngQty(0);
    setNewIngUnit("g");
    setSelectedBatchRecipe(null);
  };

  const removeIngredient = (ingId: string) => {
    setFormData(prev => ({
      ...prev,
      ingredients: prev.ingredients.filter(ing => ing.id !== ingId)
    }));
  };

  const addStep = () => {
    setFormData(prev => ({
      ...prev,
      steps: [...prev.steps, ""]
    }));
  };

  const removeStep = (idx: number) => {
    setFormData(prev => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== idx)
    }));
  };

  const handleCancelBack = () => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIdx > 0) {
      navigate(-1);
    } else {
      navigate(id ? `/recipe/${id}` : ROUTES.HOME, { replace: true });
    }
  };

  if (!canEditRecipes) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <button
          type="button"
          onClick={handleCancelBack}
          className="inline-flex items-center gap-2 min-h-[48px] text-text-2 hover:text-text-1 mb-6 transition-colors font-mono text-xs uppercase tracking-widest cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Vault
        </button>
        <div className="bg-surface border border-white/[0.08] rounded-[18px] p-8 text-center">
          <h2 className="font-display text-2xl font-extrabold uppercase text-text-1 mb-2">Recipe Editing Restricted</h2>
          <p className="text-sm text-text-2 leading-relaxed">
            Your account does not currently have permission to add or edit recipes. Ask an administrator to grant you a Chef, Manager, or Admin role in the Admin Dashboard.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl sm:max-w-[720px] lg:max-w-none mx-auto px-4 sm:px-0 py-8 w-full box-sizing-border-box">
      <button
        type="button"
        onClick={handleCancelBack}
        className="inline-flex items-center gap-2 min-h-[48px] text-text-2 hover:text-text-1 mb-6 transition-colors font-mono text-xs uppercase tracking-widest cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Cancel Entry
      </button>

      <form onSubmit={handleSubmit} className="bg-surface border border-white/[0.08] rounded-[20px] overflow-hidden w-full box-sizing-border-box">
        <div className="p-6 md:p-8 border-b border-border bg-elevated/30 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-text-1 font-display uppercase mb-1">
              {id ? "Edit Recipe" : "Recipe Intake"}
            </h2>
            <p className="text-text-2 font-mono text-xs uppercase tracking-widest">
              {id ? "Update Operational Standard" : "Controlled Operational Standard Entry"}
            </p>
          </div>
          {!id && (
            <button
              type="button"
              onClick={() => setShowChartImporter(true)}
              className="min-h-[48px] px-4 rounded-[12px] bg-[#f2a65a] text-[#161618] font-body text-[15px] font-bold inline-flex items-center gap-2 hover:opacity-90 cursor-pointer shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>Bulk Import / Scan Chart</span>
            </button>
          )}
        </div>

        {fetching ? (
          <LoadingSpinner />
        ) : (
          <>
            <div className="p-8 space-y-10 recipe-form-body">
          {/* Recipe Type Selector */}
          <div className="recipe-type-selector recipe-form-span-all">
            <button
              type="button"
              className={cn("recipe-type-btn", formData.type === 'menu' && "active")}
              onClick={() => setFormData(prev => ({ ...prev, type: 'menu' }))}
            >
              MENU RECIPE
            </button>
            <button
              type="button"
              className={cn("recipe-type-btn", formData.type === 'batch' && "active")}
              onClick={() => setFormData(prev => ({ ...prev, type: 'batch' }))}
            >
              BATCH RECIPE
            </button>
          </div>

          {/* Basic Info */}
          <section className="space-y-6">
            <h4 className="text-[10px] font-mono text-text-3 uppercase tracking-[0.2em] border-b border-border pb-2">01. Identity & Yield</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="form-field-label">RECIPE NAME</label>
                <input 
                  required
                  type="text" 
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Signature Smash Burger"
                  className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-text-1 font-body focus:border-[#f2a65a] transition-colors outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="form-field-label">Base Yield</label>
                  <input 
                    required
                    type="number" 
                    value={formData.base_yield_quantity}
                    onChange={e => setFormData(prev => ({ ...prev, base_yield_quantity: Number(e.target.value) }))}
                    className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-text-1 font-mono focus:border-[#f2a65a] transition-colors outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="form-field-label">Unit</label>
                  <input 
                    required
                    type="text" 
                    value={formData.base_yield_unit}
                    onChange={e => setFormData(prev => ({ ...prev, base_yield_unit: e.target.value }))}
                    placeholder="order"
                    className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-text-1 font-mono focus:border-[#f2a65a] transition-colors outline-none"
                  />
                </div>
              </div>
            </div>

            {formData.type === 'batch' && (
              <div className="space-y-6 pt-4 border-t border-border">
                <div className="space-y-2">
                  <label className="form-field-label">BATCH YIELD</label>
                  <div className="batch-yield-row">
                    <input
                      type="number"
                      value={formData.batchYield}
                      onChange={(e) => setFormData(prev => ({ ...prev, batchYield: Number(e.target.value) }))}
                      className="batch-yield-input"
                      placeholder="2000"
                    />
                    <select
                      value={formData.batchYieldUnit}
                      onChange={(e) => setFormData(prev => ({ ...prev, batchYieldUnit: e.target.value as any }))}
                      className="batch-unit-select"
                    >
                      <option value="g">g</option>
                      <option value="kg">kg</option>
                      <option value="ml">ml</option>
                      <option value="L">L</option>
                      <option value="count">count</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="form-field-label">STORAGE</label>
                  <div className="storage-options">
                    {[
                      { id: 'fridge', label: 'FRIDGE', icon: <Snowflake className="w-4 h-4" aria-hidden="true" /> },
                      { id: 'ambient', label: 'AMBIENT', icon: <Thermometer className="w-4 h-4" aria-hidden="true" /> },
                      { id: 'freezer', label: 'FREEZER', icon: <Package className="w-4 h-4" aria-hidden="true" /> }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, storage: opt.id as any }))}
                        className={cn(
                          "storage-option cursor-pointer",
                          formData.storage === opt.id && "selected batch-amber"
                        )}
                      >
                        <span className="storage-icon inline-flex items-center justify-center" aria-hidden="true">{opt.icon}</span>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="form-field-label">Recipe Story & Origin (Public)</label>
              <textarea 
                rows={2}
                value={formData.description}
                onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Where did this recipe come from? Any special history or creator notes?"
                className="w-full bg-base border border-white/[0.10] rounded-[12px] px-4 py-3 text-sm text-text-1 font-body focus:border-[#f2a65a] outline-none resize-none"
              />
            </div>

            <div className="space-y-3">
              <label className="form-field-label">Plating Reference Photo (Optional)</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setPhotoError(null);
                    setPhotoProcessing(true);
                    try {
                      const compressed = await resizePlatingPhotoToDataUrl(file);
                      setFormData((prev) => ({ ...prev, platingPhotoUrl: compressed }));
                    } catch (err) {
                      setPhotoError(err instanceof Error ? err.message : "Could not process photo.");
                    } finally {
                      setPhotoProcessing(false);
                      if (photoInputRef.current) photoInputRef.current.value = "";
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={photoProcessing}
                  className="min-h-[48px] px-4 rounded-[12px] border border-white/[0.12] bg-elevated text-text-1 hover:bg-white/[0.08] font-body text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {photoProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                  <span>{photoProcessing ? "Compressing..." : "Upload / Take Photo"}</span>
                </button>
                <input
                  type="url"
                  value={formData.platingPhotoUrl?.startsWith("data:") ? "" : formData.platingPhotoUrl || ""}
                  onChange={(e) => {
                    setPhotoError(null);
                    setFormData((prev) => ({ ...prev, platingPhotoUrl: e.target.value }));
                  }}
                  placeholder={formData.platingPhotoUrl?.startsWith("data:") ? "Uploaded photo ready (or paste URL to replace)" : "Or paste photo URL (https://...)"}
                  className="flex-1 min-w-[200px] min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2 text-sm text-text-1 font-body focus:border-[#f2a65a] outline-none"
                />
                {formData.platingPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, platingPhotoUrl: "" }))}
                    className="min-h-[48px] px-3 rounded-[12px] border border-white/[0.10] text-red hover:border-red font-mono text-xs font-bold uppercase cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {photoError && (
                <p className="text-xs font-mono text-red">{photoError}</p>
              )}
              {formData.platingPhotoUrl && (
                <img
                  src={formData.platingPhotoUrl}
                  alt="Plating preview"
                  className="plating-photo-preview"
                />
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-[9px] font-mono text-text-2 uppercase tracking-widest">Station Assignment</label>
                <select 
                  value={formData.station_assignment}
                  onChange={e => setFormData(prev => ({ ...prev, station_assignment: e.target.value }))}
                  className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-text-1 font-mono focus:border-[#f2a65a] transition-colors outline-none appearance-none"
                >
                  <option value="Grill">Grill</option>
                  <option value="Sauté">Sauté</option>
                  <option value="Fryer">Fryer</option>
                  <option value="Prep">Prep</option>
                  <option value="Salad">Salad</option>
                  <option value="Pizza">Pizza</option>
                  <option value="Bar">Bar (Drinks, Coffees & Desserts)</option>
                  <option value="Cold Line">Cold Line</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[9px] font-mono text-text-2 uppercase tracking-widest">Min Internal Temp (°C)</label>
                <input 
                  required
                  type="number" 
                  value={formData.food_safety_metadata.min_temp}
                  onChange={e => setFormData(prev => ({ ...prev, food_safety_metadata: { ...prev.food_safety_metadata, min_temp: Number(e.target.value), temp_unit: "C" } }))}
                  className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-amber font-mono focus:border-amber transition-colors outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[9px] font-mono text-text-2 uppercase tracking-widest">Hold Time</label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <input 
                      required
                      type="number" 
                      min="0"
                      value={formData.food_safety_metadata.hold_time}
                      onChange={e => setFormData(prev => ({ ...prev, food_safety_metadata: { ...prev.food_safety_metadata, hold_time: Number(e.target.value) } }))}
                      className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] pl-4 pr-8 py-2.5 text-text-1 font-mono focus:border-[#f2a65a] transition-colors outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-text-2 pointer-events-none">H</span>
                  </div>
                  <div className="relative">
                    <input 
                      required
                      type="number" 
                      min="0"
                      max="59"
                      value={formData.food_safety_metadata.hold_time_minutes}
                      onChange={e => setFormData(prev => ({ ...prev, food_safety_metadata: { ...prev.food_safety_metadata, hold_time_minutes: Number(e.target.value) } }))}
                      className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] pl-4 pr-8 py-2.5 text-text-1 font-mono focus:border-[#f2a65a] transition-colors outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-text-2 pointer-events-none">M</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Ingredients */}
          <section className="space-y-6">
            <div className="flex justify-between items-end border-b border-border pb-2">
              <h4 className="text-[10px] font-mono text-text-2 uppercase tracking-[0.2em]">02. Ingredient Registry</h4>
            </div>
            <div className="space-y-3">
              {formData.ingredients.map((ing, idx) => (
                <div key={ing.id} className="flex items-center justify-between bg-base border-[1.5px] border-border rounded-[8px] p-4 group">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-body text-[15px] font-medium text-text-1">{ing.name}</span>
                      {ing.type === 'batch_recipe' && <span className="text-[9px] font-mono text-amber border border-amber/30 bg-amber/10 px-1.5 py-0.5 rounded-[4px]">BATCH</span>}
                    </div>
                    <div className="text-text-2 font-mono text-[11px] mt-0.5">
                      {ing.quantity}{ing.unit}
                      {ing.batchFraction !== undefined && (
                        <span className="ml-2 text-amber">· {(ing.batchFraction * 100).toFixed(1)}% of batch</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeIngredient(ing.id)}
                    aria-label={`Remove ${ing.name}`}
                    className="min-w-[48px] min-h-[48px] flex items-center justify-center text-text-2 hover:text-red rounded-[6px] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="bg-elevated/40 border-[1.5px] border-dashed border-border rounded-[8px] p-6 space-y-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="form-field-label">ADD INGREDIENT</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={newIngName}
                      onChange={(e) => {
                        setNewIngName(e.target.value);
                        setSelectedBatchRecipe(null);
                        setShowDropdown(true);
                      }}
                      onFocus={() => setShowDropdown(true)}
                      className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-text-1 focus:outline-none focus:border-[#f2a65a] transition-colors font-body text-[15px]"
                      placeholder="Search or type ingredient..."
                    />
                    {newIngName && showDropdown && !selectedBatchRecipe && (
                      <div className="absolute z-50 left-0 right-0 mt-1 bg-surface border border-white/[0.12] rounded-[14px] shadow-2xl max-h-[300px] overflow-y-auto p-2">
                        <div className="ingredient-picker-section">RAW INGREDIENTS</div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowDropdown(false);
                          }}
                          className="w-full min-h-[48px] text-left p-3 hover:bg-elevated rounded-[6px] font-body text-[14px] text-text-1 cursor-pointer"
                        >
                          Add "{newIngName}" as raw ingredient
                        </button>

                        {allRecipes.length > 0 && (
                          <>
                            <div className="ingredient-picker-section">BATCH RECIPES</div>
                            {allRecipes
                              .filter(r => r.name.toLowerCase().includes(newIngName.toLowerCase()))
                              .map(r => (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => {
                                    setNewIngName(r.name);
                                    setSelectedBatchRecipe(r);
                                    setNewIngUnit(r.batchYieldUnit || 'g');
                                    setShowDropdown(false);
                                  }}
                                  className="w-full min-h-[48px] text-left p-3 hover:bg-elevated rounded-[6px] border-l-2 border-transparent hover:border-amber transition-all group cursor-pointer"
                                >
                                  <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-2">
                                      <Settings className="w-3.5 h-3.5 text-amber shrink-0" aria-hidden="true" />
                                      <span className="font-body text-[14px] text-text-1">{r.name}</span>
                                    </div>
                                    <span className="text-[10px] font-mono text-text-2">{r.batchYield}{r.batchYieldUnit} batch</span>
                                  </div>
                                </button>
                              ))}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="form-field-label">QUANTITY</label>
                    <input
                      type="number"
                      value={newIngQty}
                      onChange={(e) => setNewIngQty(Number(e.target.value))}
                      className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-text-1 focus:outline-none focus:border-[#f2a65a] transition-colors font-mono text-[16px] font-bold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="form-field-label">UNIT</label>
                    <input
                      type="text"
                      value={newIngUnit}
                      onChange={(e) => setNewIngUnit(e.target.value)}
                      className="w-full min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-text-1 focus:outline-none focus:border-[#f2a65a] transition-colors font-mono text-[12px]"
                      placeholder="g"
                    />
                  </div>
                </div>

                {selectedBatchRecipe && (
                  <div className="batch-fraction-display">
                    FROM BATCH: {calcBatchFraction(newIngQty, newIngUnit, selectedBatchRecipe.batchYield || 1, selectedBatchRecipe.batchYieldUnit || 'g').fractionFormatted} of batch · {calcBatchFraction(newIngQty, newIngUnit, selectedBatchRecipe.batchYield || 1, selectedBatchRecipe.batchYieldUnit || 'g').fractionReadable} of {selectedBatchRecipe.batchYield}{selectedBatchRecipe.batchYieldUnit}
                  </div>
                )}

                <button
                  type="button"
                  onClick={addIngredient}
                  disabled={!newIngName || newIngQty <= 0}
                  className="w-full min-h-[48px] bg-[#f2a65a] text-[#161618] py-2.5 rounded-[12px] font-body text-[15px] font-bold hover:opacity-92 transition-opacity disabled:opacity-45 cursor-pointer"
                >
                  Confirm Ingredient
                </button>
              </div>
            </div>
          </section>

          {/* Steps */}
          <section className="space-y-6">
            <div className="flex justify-between items-center border-b border-border pb-2">
              <h4 className="text-[10px] font-mono text-text-2 uppercase tracking-[0.2em]">03. Preparation Protocol</h4>
              <button 
                type="button"
                onClick={addStep}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-2 font-display text-sm font-bold text-green hover:opacity-80 uppercase tracking-[0.06em] transition-opacity cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Step
              </button>
            </div>
            <div className="space-y-4">
              {formData.steps.map((step, idx) => (
                <div key={idx} className="flex gap-3 items-start animate-in fade-in slide-in-from-left-2 duration-200">
                  <span className="font-mono text-[11px] font-semibold text-text-2 w-[22px] mt-3">0{idx + 1}</span>
                  <textarea 
                    required
                    rows={2}
                    value={step}
                    onChange={e => {
                      const newSteps = [...formData.steps];
                      newSteps[idx] = e.target.value;
                      setFormData(prev => ({ ...prev, steps: newSteps }));
                    }}
                    placeholder="Describe step instructions..."
                    className="flex-1 bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-sm text-text-1 font-body focus:border-[#f2a65a] outline-none resize-none"
                  />
                  {formData.steps.length > 1 && (
                    <button 
                      type="button"
                      onClick={() => removeStep(idx)}
                      aria-label={`Remove step ${idx + 1}`}
                      className="min-w-[48px] min-h-[48px] flex items-center justify-center text-text-2 hover:text-red rounded-[6px] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Allergen Flags */}
          <section className="space-y-4">
            <h4 className="text-[10px] font-mono text-text-2 uppercase tracking-[0.2em] border-b border-border pb-2">04. Allergen Flags</h4>
            <div className="flex flex-wrap gap-2">
              {Object.keys(ALLERGEN_COLORS).map(allergen => (
                <button
                  key={allergen}
                  type="button"
                  onClick={() => {
                    const allergens = formData.allergens || [];
                    if (allergens.includes(allergen)) {
                      setFormData({ ...formData, allergens: allergens.filter(a => a !== allergen) });
                    } else {
                      setFormData({ ...formData, allergens: [...allergens, allergen] });
                    }
                  }}
                  className={cn(
                    "flex items-center gap-2 min-h-[48px] px-3.5 py-2 rounded-[12px] border font-mono text-[11px] font-semibold uppercase tracking-widest transition-all cursor-pointer",
                    formData.allergens?.includes(allergen) 
                      ? "bg-[#f2a65a] border-[#f2a65a] text-[#161618]" 
                      : "bg-base border-white/[0.10] text-text-2 hover:border-white/[0.22]"
                  )}
                >
                  <div className={cn("w-2 h-2 rounded-full", ALLERGEN_COLORS[allergen])} />
                  {allergen}
                </button>
              ))}
            </div>
          </section>

          {/* Categorization Tags */}
          <section className="space-y-4">
            <h4 className="text-[10px] font-mono text-text-2 uppercase tracking-[0.2em] border-b border-border pb-2">05. Categorization Tags</h4>
            <div className="flex flex-wrap gap-2 mb-4">
              {formData.tags.map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 min-h-[44px] pl-3 pr-1 bg-green-bg border border-green-dim rounded-[8px] text-green font-mono text-[11px] font-semibold uppercase tracking-widest">
                  {tag}
                  <button 
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, tags: prev.tags.filter(t => t !== tag) }))}
                    aria-label={`Remove tag ${tag}`}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-red transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input 
                type="text"
                value={newTag}
                onChange={e => setNewTag(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
                      setFormData(prev => ({ ...prev, tags: [...prev.tags, newTag.trim()] }));
                      setNewTag("");
                    }
                  }
                }}
                placeholder="Add a tag (e.g. Main Course, Vegan)..."
                className="flex-1 min-h-[48px] bg-base border border-white/[0.10] rounded-[12px] px-4 py-2.5 text-sm text-text-1 font-body focus:border-[#f2a65a] outline-none"
              />
              <button 
                type="button"
                onClick={() => {
                  if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
                    setFormData(prev => ({ ...prev, tags: [...prev.tags, newTag.trim()] }));
                    setNewTag("");
                  }
                }}
                className="min-h-[48px] px-5 bg-elevated border border-white/[0.12] rounded-[12px] text-text-1 hover:bg-white/[0.08] transition-colors font-body text-[15px] font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
          </section>

          {/* Private Notes */}
          <section className="space-y-4">
            <h4 className="text-[10px] font-mono text-amber uppercase tracking-[0.2em] border-b border-amber/30 pb-2">06. Managerial Notes (Private)</h4>
            <textarea 
              rows={3}
              value={formData.private_notes}
              onChange={e => setFormData(prev => ({ ...prev, private_notes: e.target.value }))}
              placeholder="Internal cost notes, secret tips, or franchise-only commentary..."
              className="w-full bg-amber/5 border border-amber/30 rounded-[12px] px-4 py-3 text-sm text-text-1 font-body focus:border-amber outline-none resize-none"
            />
          </section>
        </div>

        {submitError && (
          <div className="mx-6 md:mx-8 mb-4 px-4 py-3 rounded-[12px] bg-red/10 border border-red/40 text-xs font-mono text-red">
            {submitError}
          </div>
        )}

        <div className="recipe-form-actions p-6 md:p-8 border-t border-border bg-elevated/30 flex justify-end">
          <button 
            type="submit"
            disabled={loading}
            className="flex items-center justify-center gap-2 min-h-[52px] bg-[#f2a65a] hover:opacity-92 text-[#161618] px-7 py-2.5 rounded-[14px] font-body text-[16px] font-bold transition-opacity disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{id ? "Save Changes" : "Publish to Vault"}</span>
          </button>
        </div>
          </>
        )}
      </form>
      {user && (
        <ChartBatchImporter
          isOpen={showChartImporter}
          onClose={() => setShowChartImporter(false)}
          userUid={user.uid}
          existingRecipes={allVaultRecipes}
          allergenColors={ALLERGEN_COLORS}
          onImportComplete={async () => {
            try {
              const snapshot = await getDocs(collection(db, "recipes"));
              const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Recipe));
              setAllVaultRecipes(list);
              setAllRecipes(list.filter((r) => r.type === "batch"));
            } catch (err) {
              console.error("Error refreshing recipes after import:", err);
            }
          }}
        />
      )}
    </div>
  );
};

interface LineTimer {
  id: string;
  label: string;
  durationSec: number;
  remainingSec: number;
  running: boolean;
}

const RecipeAskAiSheet = ({
  open,
  onClose,
  recipe,
  yieldMultiplier,
}: {
  open: boolean;
  onClose: () => void;
  recipe: Recipe;
  yieldMultiplier: number;
}) => {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [answerSource, setAnswerSource] = useState<"ai" | "offline">("ai");
  const [lastAsked, setLastAsked] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore abort errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopMic();
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const rafId = requestAnimationFrame(() => inputRef.current?.focus());
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
      stopMic();
    };
  }, [open, onClose, stopMic]);

  const askScopedAi = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || loading) return;
    stopMic();
    setVoiceNotice(null);
    setLoading(true);
    setLastAsked(trimmed);
    setQuestion("");

    const useOffline = () => {
      const offline = answerSpecOffline(trimmed, [recipe]);
      setAnswerSource("offline");
      setAnswer(offline.text);
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      useOffline();
      setLoading(false);
      return;
    }

    try {
      const contextStr = `${buildAiRecipeContext([recipe])}\nActive Yield Multiplier in UI: ×${yieldMultiplier}`;
      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: `Regarding "${recipe.name}" only: ${trimmed}`,
          context: contextStr,
          concise: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        useOffline();
        return;
      }
      setAnswerSource("ai");
      setAnswer(data?.text || "No response generated.");
    } catch {
      useOffline();
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    if (isListening) {
      stopMic();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceNotice("Voice recording is not supported in this browser. Type your question instead.");
      return;
    }
    try {
      setVoiceNotice(null);
      const recognition = new Ctor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US";
      let captured = "";
      let gotResult = false;
      recognition.onresult = (event) => {
        gotResult = true;
        let text = "";
        for (let i = 0; i < event.results.length; i += 1) {
          text += event.results[i]?.[0]?.transcript ?? "";
        }
        captured = text.trim();
        setQuestion(captured);
      };
      recognition.onerror = () => {
        setIsListening(false);
        recognitionRef.current = null;
        setVoiceNotice("Could not capture audio. Check mic permission or type below.");
      };
      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (gotResult && captured) {
          void askScopedAi(captured);
        }
      };
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      setVoiceNotice("Could not start recording. Type your question instead.");
    }
  };

  if (!open) return null;

  const multLabel = Number.isInteger(yieldMultiplier)
    ? String(yieldMultiplier)
    : yieldMultiplier.toFixed(2).replace(/0$/, "");

  const quickPrompts = [
    "Allergens & safety temps?",
    "Break down key prep steps",
    `Amounts for ×${multLabel}?`,
  ];

  return (
    <div
      className="fixed inset-0 z-[130] flex flex-col justify-end sm:items-center sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-ask-ai-title"
    >
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div
        className="home-filter-sheet relative z-10 w-full max-w-[560px] mx-auto rounded-t-[20px] sm:rounded-[18px] border border-[var(--sheet-divider)] flex flex-col max-h-[85dvh] overflow-hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="px-4 pt-3 pb-3 border-b border-[var(--sheet-divider)] shrink-0">
          <div className="w-10 h-1 rounded-full bg-[var(--sheet-divider)] mx-auto mb-2.5 sm:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#f2a65a] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ask AI · Scoped to this recipe</span>
              </div>
              <h2
                id="recipe-ask-ai-title"
                className="font-display text-[22px] font-extrabold text-[var(--sheet-ink)] leading-tight truncate mt-0.5"
              >
                {recipe.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Ask AI sheet"
              className="min-w-[48px] min-h-[48px] w-12 h-12 rounded-[12px] border border-[var(--sheet-chip-border)] bg-[var(--sheet-note-bg)] text-[var(--sheet-ink)] inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => void askScopedAi(prompt)}
                className="home-sheet-chip text-[13px]"
              >
                {prompt}
              </button>
            ))}
          </div>

          {voiceNotice && (
            <p className="text-[13px] text-[#f2a65a] bg-[var(--sheet-note-bg)] border border-[#f2a65a]/30 rounded-[10px] px-3 py-2" role="status">
              {voiceNotice}
            </p>
          )}

          {loading && (
            <div className="rounded-[14px] bg-[var(--sheet-note-bg)] border border-[var(--sheet-divider)] p-4 flex items-center gap-2.5 text-[14px] text-[var(--sheet-muted)]">
              <Loader2 className="w-4 h-4 animate-spin text-[#f2a65a] shrink-0" aria-hidden="true" />
              <span>Checking {recipe.name}…</span>
            </div>
          )}

          {answer && !loading && (
            <div className="ai-result-box !mt-0">
              {lastAsked && (
                <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-text-2)] mb-2">
                  Q: {lastAsked}
                </p>
              )}
              <div className="ai-result-content markdown-body">
                <ReactMarkdown>{answer}</ReactMarkdown>
              </div>
              <div className="ai-result-footer">
                <span className="ai-result-tag inline-flex items-center gap-1.5">
                  {answerSource === "offline" ? (
                    <>
                      <WifiOff className="w-3 h-3" aria-hidden="true" />
                      <span>Offline Lookup · This Recipe</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      <span>Generated by Vault AI</span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setAnswer(null)}
                  className="min-h-[48px] px-3 text-[11px] font-mono font-semibold text-[var(--color-text-2)] hover:text-[var(--color-text-1)] uppercase tracking-wider cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askScopedAi(question);
          }}
          className="px-4 py-3 border-t border-[var(--sheet-divider)] bg-[var(--sheet-bg)] dark:bg-[#222226] flex items-center gap-2 shrink-0"
        >
          <div className="flex-1 flex items-center rounded-[12px] border border-[var(--sheet-chip-border)] bg-[var(--sheet-note-bg)] pl-3.5 pr-1 min-h-[48px] focus-within:border-[#f2a65a]">
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={isListening ? "Recording…" : `Ask about ${recipe.name}`}
              className="inline-field-input flex-1 min-w-0 bg-transparent border-none outline-none text-[15px] text-[var(--sheet-ink)] placeholder:text-[var(--sheet-muted)]"
              aria-label={`Ask about ${recipe.name}`}
            />
            <button
              type="button"
              onClick={toggleVoice}
              disabled={loading}
              aria-label={isListening ? "Stop Recording" : "Start Recording"}
              title={isListening ? "Stop Recording" : "Start Recording"}
              className={cn(
                "min-w-[48px] min-h-[48px] w-12 h-12 rounded-[10px] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors",
                isListening ? "bg-[#f2a65a] text-[#161618]" : "text-[var(--sheet-muted)] hover:text-[var(--sheet-ink)]"
              )}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="min-w-[60px] min-h-[48px] px-4 rounded-[12px] bg-[#f2a65a] text-[#161618] font-body text-[15px] font-bold disabled:opacity-45 cursor-pointer shrink-0 shadow-[0_3px_10px_rgba(217,124,43,0.28)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.40),0_6px_14px_rgba(0,0,0,0.68)]"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Ask"}
          </button>
        </form>
      </div>
    </div>
  );
};

const RecipeDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [yieldMultiplier, setYieldMultiplier] = useState(1);
  const [scalingMode, setScalingMode] = useState<"portion" | "batch">("portion");
  const [loading, setLoading] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  const [timers, setTimers] = useState<LineTimer[]>([]);
  const [showTimers, setShowTimers] = useState(false);
  const [customTimerMins, setCustomTimerMins] = useState("5");
  const [askAiOpen, setAskAiOpen] = useState(false);
  const trackedOpenIdRef = useRef<string | null>(null);
  const { user, isAdmin, can } = useAuth();

  useEffect(() => {
    if (!id) return;
    try {
      const saved = localStorage.getItem(`rv-checked-steps-${id}`);
      const parsed = saved ? JSON.parse(saved) : [];
      setCheckedSteps(new Set(Array.isArray(parsed) ? parsed.filter((n) => typeof n === "number") : []));
    } catch {
      setCheckedSteps(new Set());
    }
  }, [id]);

  const toggleStepCheck = (idx: number) => {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      if (id) {
        try {
          localStorage.setItem(`rv-checked-steps-${id}`, JSON.stringify(Array.from(next)));
        } catch {
          // ignore storage write errors
        }
      }
      return next;
    });
  };

  const resetCheckedSteps = () => {
    setCheckedSteps(new Set());
    if (id) {
      try {
        localStorage.removeItem(`rv-checked-steps-${id}`);
      } catch {
        // ignore storage errors
      }
    }
  };

  const startLineTimer = (label: string, durationSec: number) => {
    if (durationSec <= 0) return;
    const timerId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setTimers((prev) => [
      ...prev,
      { id: timerId, label, durationSec, remainingSec: durationSec, running: true },
    ]);
  };

  const hasRunningTimers = timers.some((t) => t.running);
  useEffect(() => {
    if (!hasRunningTimers) return;
    const interval = window.setInterval(() => {
      let chimeTriggered = false;
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.running || t.remainingSec <= 0) return t;
          const nextSec = t.remainingSec - 1;
          if (nextSec <= 0) {
            chimeTriggered = true;
            return { ...t, remainingSec: 0, running: false };
          }
          return { ...t, remainingSec: nextSec };
        })
      );
      if (chimeTriggered) {
        playTimerChime();
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasRunningTimers]);

  const handleDelete = async () => {
    if (!id || !window.confirm("Are you sure you want to delete this recipe?")) return;
    try {
      await deleteDoc(doc(db, "recipes", id));
      navigate("/");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `recipes/${id}`);
    }
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    const cachedMatch = loadOfflineRecipesCache().find((r) => r.id === id);
    if (cachedMatch) {
      setRecipe(cachedMatch);
      setLoading(false);
    }

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const recipeRef = doc(db, "recipes", id);
      unsubscribe = onSnapshot(recipeRef, (snapshot) => {
        if (cancelled) return;
        if (snapshot.exists()) {
          const loaded = { id: snapshot.id, ...snapshot.data() } as Recipe;
          setRecipe(loaded);
          if (auth.currentUser && trackedOpenIdRef.current !== snapshot.id) {
            trackedOpenIdRef.current = snapshot.id;
            void recordRecipeOpen(loaded);
          }
        }
        setLoading(false);
      }, (error) => {
        if (!cachedMatch) {
          if (isOfflineFirestoreError(error)) {
            console.warn(`[RecipeDetail] Firestore temporarily unavailable for recipes/${id}; operating in offline mode.`);
          } else {
            handleFirestoreError(error, OperationType.GET, `recipes/${id}`);
          }
        }
        setLoading(false);
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unsubscribe?.();
    };
  }, [id]);

  const handleBack = () => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIdx > 0) {
      navigate(-1);
    } else {
      navigate(ROUTES.HOME, { replace: true });
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!recipe) {
    return (
      <div className="fixed inset-0 z-[45] overflow-y-auto bg-[#161618] text-[#f7f5f0] px-4 py-12">
        <div className="max-w-[640px] mx-auto">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 min-h-[48px] px-4 rounded-[14px] bg-[#242427] text-[#f7f5f0] text-[15px] font-medium mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="bg-[#242427] border border-white/[0.06] rounded-[16px] p-8 text-center text-[#c5c1b8]">
            Recipe not found.
          </div>
        </div>
      </div>
    );
  }

  const canSeePrivateNotes = isAdmin || recipe.authorUid === user?.uid;
  const canEditRecipe = isAdmin || can("editRecipes");
  const canDeleteRecipe = isAdmin || can("deleteRecipes") || recipe.authorUid === user?.uid;
  const isBatch = recipe.type === 'batch';
  const stationKey = (recipe.station_assignment || "OTHER").trim().toUpperCase();
  const stationColor = STATION_COLORS[stationKey] || STATION_COLORS.OTHER;
  const stationTextColor = STATION_TEXT_COLORS[stationKey] || STATION_TEXT_COLORS.OTHER;
  const holdTotalSecs =
    (recipe.food_safety_metadata.hold_time || 0) * 3600 +
    (recipe.food_safety_metadata.hold_time_minutes || 0) * 60;
  const holdDisplay = formatHoldTime(
    recipe.food_safety_metadata.hold_time,
    recipe.food_safety_metadata.hold_time_minutes
  );
  const allergens = (recipe.allergens || []).filter((a) => a.trim());
  const displaySteps = formatRecipeSteps(recipe.steps);
  const completedStepsCount = displaySteps.reduce((count, _, idx) => count + (checkedSteps.has(idx) ? 1 : 0), 0);
  const visibleTags = (recipe.tags || []).filter(
    (tag) => tag.trim() && tag.trim().toUpperCase() !== stationKey
  );
  const formatQty = (value: number) => {
    if (!Number.isFinite(value)) return "0";
    const rounded = Math.round(value * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  };
  const targetYieldText = isBatch
    ? `${formatQty((recipe.batchYield || 0) * yieldMultiplier)} ${recipe.batchYieldUnit || ""}`.trim()
    : `${formatQty(recipe.base_yield_quantity * yieldMultiplier)} ${recipe.base_yield_unit}`.trim();

  const batchReferenceLines = recipe.ingredients
    .filter((ing) => ing.type === "batch_recipe" && ing.batchFraction)
    .map((ing) => {
      const scaledFraction = (ing.batchFraction || 0) * yieldMultiplier;
      const label =
        scaledFraction < 1
          ? `${formatQty(scaledFraction)} of batch`
          : `${formatQty(scaledFraction)} batches`;
      return { id: ing.id, name: ing.name, label };
    });

  return (
    <div className="fixed inset-0 z-[45] flex flex-col bg-[#161618] text-[#f7f5f0]">
      {/* Sticky Top Bar */}
      <div className="shrink-0 bg-[#161618]/95 backdrop-blur-sm border-b border-white/[0.06] dark:border-white/[0.10] pt-[env(safe-area-inset-top)]">
        <div className="max-w-[640px] lg:max-w-[820px] mx-auto px-2 sm:px-4 h-[56px] grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            title="Back"
            className="justify-self-start inline-flex items-center justify-center w-12 h-12 rounded-[12px] text-[#f7f5f0] hover:bg-white/[0.06] active:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
          </button>

          <span className="justify-self-center inline-flex items-center gap-2 min-w-0 max-w-full px-1 text-[13px] font-semibold tracking-[0.01em] text-[#a9a59d]">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: stationColor }}
              aria-hidden="true"
            />
            <span className="truncate">{recipe.station_assignment} station</span>
          </span>

          {canEditRecipe || canDeleteRecipe ? (
            <div className="justify-self-end flex items-center shrink-0">
              {canEditRecipe && (
                <Link
                  to={`/edit/${recipe.id}`}
                  aria-label="Edit recipe"
                  title="Edit recipe"
                  className="inline-flex items-center justify-center w-12 h-12 rounded-[12px] text-[#c5c1b8] hover:text-[#f7f5f0] hover:bg-white/[0.06] active:bg-white/[0.08] transition-colors"
                >
                  <Edit3 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                </Link>
              )}
              {canDeleteRecipe && (
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete recipe"
                  title="Delete recipe"
                  className="inline-flex items-center justify-center w-12 h-12 rounded-[12px] text-[#a9a59d] hover:text-red-500 hover:bg-red-500/10 active:bg-red-500/15 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <div className="justify-self-end" aria-hidden="true" />
          )}
        </div>
      </div>

      {/* Scrollable Recipe Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[640px] lg:max-w-[820px] mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6">
          {/* Dish Photo (only shown when real photo URL exists) */}
          {recipe.platingPhotoUrl && (
            <div className="overflow-hidden rounded-[22px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] shadow-[0_10px_26px_rgba(27,26,24,0.10),0_3px_8px_rgba(27,26,24,0.05)] dark:shadow-[0_18px_36px_-2px_rgba(0,0,0,0.92),0_6px_14px_rgba(0,0,0,0.78)]">
              <img
                src={recipe.platingPhotoUrl}
                alt={`${recipe.name} dish photo`}
                className="w-full max-h-[280px] object-cover block"
              />
            </div>
          )}

          {/* Title, Optional Description & Real Safety Facts */}
          <section className="space-y-2.5">
            <h1 className="font-display text-[38px] sm:text-[42px] font-extrabold text-[#f7f5f0] leading-[1.04] tracking-[0.01em]">
              {recipe.name}
            </h1>

            {recipe.description && (
              <p className="text-[15px] text-[#a9a59d] leading-relaxed">
                {recipe.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] text-[13px] font-mono font-semibold text-[#f2a65a] shadow-[0_3px_10px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_16px_-2px_rgba(0,0,0,0.82)]">
                <Thermometer className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Min {formatMinTempC(recipe.food_safety_metadata)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] text-[13px] font-mono font-semibold text-[#f7f5f0] shadow-[0_3px_10px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_16px_-2px_rgba(0,0,0,0.82)]">
                <Clock className="w-4 h-4 shrink-0 text-[#c5c1b8]" aria-hidden="true" />
                <span>Hold {holdDisplay}</span>
              </span>
              {isBatch && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] text-[13px] font-semibold text-[#f2a65a] uppercase tracking-[0.04em] shadow-[0_3px_10px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_16px_-2px_rgba(0,0,0,0.82)]">
                  Batch
                </span>
              )}
              {isBatch && recipe.storage && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] text-[13px] font-medium text-[#f7f5f0] capitalize shadow-[0_3px_10px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_16px_-2px_rgba(0,0,0,0.82)]">
                  {recipe.storage}
                </span>
              )}
            </div>
            {visibleTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {visibleTags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-mono font-semibold text-[#a9a59d] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.14] px-2.5 py-1 rounded-[8px] uppercase tracking-[0.06em] leading-none"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Allergen Warning Banner (only shown when real allergens exist) */}
          {allergens.length > 0 && (
            <div
              role="note"
              aria-label="Allergens"
              className="rounded-[14px] bg-[#3f261e] border border-[#f2a65a]/30 px-4 py-3.5 text-[15px] font-semibold text-[#f7f5f0] shadow-[0_5px_14px_rgba(27,26,24,0.08)] dark:shadow-[inset_0_1px_0_rgba(242,166,90,0.22),0_10px_22px_-2px_rgba(0,0,0,0.85)]"
            >
              Allergens: {allergens.map(formatLabel).join(", ")}
            </div>
          )}

          {/* Ingredients Grid */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-[26px] font-extrabold text-[#f7f5f0] leading-none">
                Ingredients
              </h2>

              <div
                role="group"
                aria-label="Ingredient scaling mode"
                className="inline-flex items-center h-[36px] px-[3px] rounded-[10px] bg-[#1c1c1f] border border-white/[0.10] dark:border-white/[0.12] shrink-0"
              >
                <button
                  type="button"
                  aria-pressed={scalingMode === "portion"}
                  onClick={() => {
                    setScalingMode("portion");
                    setYieldMultiplier(1);
                  }}
                  className="inline-flex items-center justify-center min-h-[48px] -my-[6px] cursor-pointer shrink-0"
                >
                  <span
                    className={cn(
                      "inline-flex items-center justify-center h-[28px] px-3 rounded-[7px] text-[13px] font-semibold leading-none transition-all",
                      scalingMode === "portion"
                        ? "bg-[#242427] dark:bg-[#35353c] text-[#f7f5f0] shadow-[0_1px_4px_rgba(27,26,24,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.45)]"
                        : "text-[#8f8b83] hover:text-[#f7f5f0]"
                    )}
                  >
                    Portion
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={scalingMode === "batch"}
                  onClick={() => setScalingMode("batch")}
                  className="inline-flex items-center justify-center min-h-[48px] -my-[6px] cursor-pointer shrink-0"
                >
                  <span
                    className={cn(
                      "inline-flex items-center justify-center h-[28px] px-3 rounded-[7px] text-[13px] font-semibold leading-none transition-all",
                      scalingMode === "batch"
                        ? "bg-[#242427] dark:bg-[#35353c] text-[#f7f5f0] shadow-[0_1px_4px_rgba(27,26,24,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.45)]"
                        : "text-[#8f8b83] hover:text-[#f7f5f0]"
                    )}
                  >
                    Batch
                  </span>
                </button>
              </div>
            </div>

            {scalingMode === "portion" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] px-4 py-2.5 shadow-[0_5px_14px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_20px_-2px_rgba(0,0,0,0.84)]">
                <p className="text-[14px] text-[#c5c1b8]">
                  Makes <span className="font-semibold text-[#f7f5f0]">{targetYieldText}</span>
                </p>
                <div className="inline-flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setYieldMultiplier(Math.max(0.25, yieldMultiplier - 0.25))}
                    aria-label="Decrease yield"
                    className="w-12 h-12 rounded-[12px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.08] dark:border-white/[0.14] text-xl font-semibold text-[#f7f5f0] hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                  >
                    −
                  </button>
                  <span className="font-mono text-[15px] font-semibold text-[#f7f5f0] w-14 text-center tabular-nums">
                    ×{Number.isInteger(yieldMultiplier) ? yieldMultiplier : yieldMultiplier.toFixed(2).replace(/0$/, "")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setYieldMultiplier(yieldMultiplier + 0.25)}
                    aria-label="Increase yield"
                    className="w-12 h-12 rounded-[12px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.08] dark:border-white/[0.14] text-xl font-semibold text-[#f7f5f0] hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] p-4 shadow-[0_5px_14px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_20px_-2px_rgba(0,0,0,0.84)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label htmlFor="recipe-batch-mult" className="text-[14px] text-[#c5c1b8]">
                      Multiply by
                    </label>
                    <input
                      id="recipe-batch-mult"
                      type="number"
                      min="1"
                      value={yieldMultiplier}
                      onChange={(e) => setYieldMultiplier(Math.max(1, parseFloat(e.target.value) || 1))}
                      className="w-20 min-h-[48px] rounded-[12px] bg-[#161618] border border-white/[0.10] px-3 text-center font-mono text-[15px] font-semibold text-[#f7f5f0] outline-none focus:border-[#f2a65a]"
                    />
                  </div>
                  <p className="text-[14px] text-[#c5c1b8]">
                    Makes <span className="font-semibold text-[#f7f5f0]">{targetYieldText}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[5, 10, 20, 50, 100].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setYieldMultiplier(val)}
                      className={cn(
                        "min-h-[48px] px-4 rounded-[12px] border text-[14px] font-mono font-semibold transition-colors cursor-pointer",
                        yieldMultiplier === val
                          ? "bg-[#f2a65a] text-[#161618] border-transparent"
                          : "bg-[#161618] text-[#f7f5f0] border-white/[0.08] hover:bg-white/[0.06]"
                      )}
                    >
                      ×{val}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {hasCupMeasureUnits(recipe.ingredients) && (
              <p className="text-[12.5px] text-[#a9a59d]">
                {CUP_MEASURE_LEGEND.map((item) => `${item.code} = ${item.label}`).join(" · ")}
              </p>
            )}

            <IngredientTiles
              ingredients={recipe.ingredients}
              scaleFactor={yieldMultiplier}
              formatQuantity={formatQty}
            />

            {batchReferenceLines.length > 0 && (
              <div className="space-y-1 pt-1">
                {batchReferenceLines.map((ref) => (
                  <p key={ref.id} className="text-[13px] text-[#a9a59d]">
                    <span className="text-[#f2a65a] font-semibold">Batch:</span> {ref.name} — {ref.label}
                  </p>
                ))}
              </div>
            )}
          </section>

          {/* Numbered Method (18px text) */}
          {displaySteps.length > 0 && (
            <section id="recipe-method" className="space-y-4 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-3">
                  <h2 className="font-display text-[26px] font-extrabold text-[#f7f5f0] leading-none">
                    Method
                  </h2>
                  <span className="text-[13px] font-mono text-[#a9a59d]">
                    {completedStepsCount}/{displaySteps.length} done
                  </span>
                </div>
                {completedStepsCount > 0 && (
                  <button
                    type="button"
                    onClick={resetCheckedSteps}
                    className="min-h-[48px] px-3 inline-flex items-center gap-1.5 rounded-[12px] text-[13px] font-medium text-[#c5c1b8] hover:text-[#f7f5f0] hover:bg-[#242427] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <ol className="space-y-3">
                {displaySteps.map((step, idx) => {
                  const isChecked = checkedSteps.has(idx);
                  const detectedTimer = extractStepTimerSeconds(step);
                  return (
                    <li
                      key={idx}
                      className={cn(
                        "flex items-start gap-3.5 rounded-[16px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] px-3.5 py-3 shadow-[0_5px_14px_rgba(27,26,24,0.06),0_1px_4px_rgba(27,26,24,0.03)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_22px_-2px_rgba(0,0,0,0.86),0_3px_8px_rgba(0,0,0,0.70)] transition-[opacity,border-color,box-shadow]",
                        isChecked && "opacity-65 border-[#f2a65a]/40"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => toggleStepCheck(idx)}
                        aria-pressed={isChecked}
                        aria-label={`Mark step ${idx + 1} ${isChecked ? "incomplete" : "complete"}`}
                        className="min-w-[48px] min-h-[48px] -ml-1.5 -mt-1.5 flex items-center justify-center shrink-0 rounded-[12px] hover:bg-white/[0.06] cursor-pointer"
                      >
                        {isChecked ? (
                          <span className="w-7 h-7 rounded-full bg-[#f2a65a] text-[#161618] flex items-center justify-center">
                            <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="font-display text-[24px] font-extrabold text-[#f2a65a] leading-none tabular-nums">
                            {idx + 1}
                          </span>
                        )}
                      </button>

                      <div className="flex-1 min-w-0 space-y-2.5">
                        <p
                          className={cn(
                            "text-[18px] leading-[1.45] text-[#f7f5f0] font-body",
                            isChecked && "line-through"
                          )}
                        >
                          {step}
                        </p>

                        {detectedTimer && (
                          <button
                            type="button"
                            onClick={() => {
                              startLineTimer(`Step ${idx + 1} (${detectedTimer.label})`, detectedTimer.seconds);
                              setShowTimers(true);
                            }}
                            className="inline-flex items-center gap-2 min-h-[48px] px-4 rounded-[12px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.08] dark:border-white/[0.14] text-[14px] font-medium text-[#f7f5f0] hover:bg-[#2e2e32] cursor-pointer"
                          >
                            <Timer className="w-4 h-4 text-[#f2a65a]" aria-hidden="true" />
                            <span>Start {detectedTimer.label}</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {/* Expandable Timers Drawer (existing action opened by Start cooking or step timer) */}
          {(showTimers || timers.length > 0) && (
            <section
              className="bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] rounded-[16px] p-5 space-y-4 shadow-[0_6px_18px_rgba(27,26,24,0.07)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_14px_28px_-2px_rgba(0,0,0,0.88)]"
              aria-label="Line prep timers"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[17px] font-semibold text-[#f7f5f0]">Timers</h2>
                <div className="flex items-center gap-2">
                  {timers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTimers([])}
                      className="min-h-[48px] px-3 text-[13px] font-medium text-[#f2a65a] hover:underline cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                  {showTimers && (
                    <button
                      type="button"
                      onClick={() => setShowTimers(false)}
                      aria-label="Hide timer presets"
                      className="min-h-[48px] px-3 text-[13px] font-medium text-[#c5c1b8] hover:text-[#f7f5f0] cursor-pointer"
                    >
                      Hide
                    </button>
                  )}
                </div>
              </div>

              {showTimers && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {[1, 3, 5, 10].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => startLineTimer(`${mins}m Timer`, mins * 60)}
                        className="min-h-[48px] px-4 rounded-[12px] bg-[#161618] border border-white/[0.08] text-[14px] font-medium text-[#f7f5f0] hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        {mins} min
                      </button>
                    ))}
                    {holdTotalSecs > 0 && (
                      <button
                        type="button"
                        onClick={() => startLineTimer(`Hold (${holdDisplay})`, holdTotalSecs)}
                        className="min-h-[48px] px-4 rounded-[12px] bg-[#161618] border border-white/[0.08] text-[14px] font-medium text-[#f7f5f0] hover:bg-white/[0.06] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Clock className="w-4 h-4 text-[#f2a65a]" aria-hidden="true" />
                        <span>Hold {holdDisplay}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="480"
                      value={customTimerMins}
                      onChange={(e) => setCustomTimerMins(e.target.value)}
                      aria-label="Custom timer minutes"
                      className="w-20 min-h-[48px] rounded-[12px] bg-[#161618] border border-white/[0.10] px-3 text-center font-mono text-[15px] font-semibold text-[#f7f5f0] outline-none focus:border-[#f2a65a]"
                    />
                    <span className="text-[14px] text-[#c5c1b8]">min</span>
                    <button
                      type="button"
                      onClick={() => {
                        const mins = Math.max(1, parseInt(customTimerMins, 10) || 1);
                        startLineTimer(`${mins}m Custom`, mins * 60);
                      }}
                      className="min-h-[48px] px-5 rounded-[12px] bg-[#f2a65a] text-[#161618] text-[15px] font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>Start</span>
                    </button>
                  </div>
                </div>
              )}

              {timers.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {timers.map((t) => {
                    const isDone = t.remainingSec === 0;
                    return (
                      <div
                        key={t.id}
                        className={cn(
                          "rounded-[14px] p-4 border space-y-2.5",
                          isDone
                            ? "border-[#f2a65a] bg-[#3f261e]"
                            : "border-white/[0.08] bg-[#161618]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-medium text-[#c5c1b8] truncate">
                            {isDone ? `${t.label} — Done` : t.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => setTimers((prev) => prev.filter((item) => item.id !== t.id))}
                            aria-label={`Dismiss ${t.label}`}
                            className="min-w-[48px] min-h-[48px] -my-3 -mr-3 flex items-center justify-center text-[#c5c1b8] hover:text-[#f2a65a] cursor-pointer"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="font-mono text-[26px] font-bold text-[#f7f5f0] tabular-nums">
                          {formatTimerClock(t.remainingSec)}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setTimers((prev) =>
                                prev.map((item) =>
                                  item.id === t.id
                                    ? item.remainingSec === 0
                                      ? { ...item, remainingSec: item.durationSec, running: true }
                                      : { ...item, running: !item.running }
                                    : item
                                )
                              )
                            }
                            className="flex-1 min-h-[48px] px-3 rounded-[12px] bg-[#242427] border border-white/[0.08] text-[13px] font-medium text-[#f7f5f0] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {t.running ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
                            <span>{t.remainingSec === 0 ? "Restart" : t.running ? "Pause" : "Resume"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTimers((prev) =>
                                prev.map((item) =>
                                  item.id === t.id ? { ...item, remainingSec: item.remainingSec + 60 } : item
                                )
                              )
                            }
                            className="min-h-[48px] px-3.5 rounded-[12px] bg-[#242427] border border-white/[0.08] text-[13px] font-medium text-[#f7f5f0] cursor-pointer"
                          >
                            +1m
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTimers((prev) =>
                                prev.map((item) =>
                                  item.id === t.id
                                    ? { ...item, remainingSec: item.durationSec, running: false }
                                    : item
                                )
                              )
                            }
                            aria-label={`Reset ${t.label}`}
                            className="min-w-[48px] min-h-[48px] rounded-[12px] bg-[#242427] border border-white/[0.08] text-[#f7f5f0] flex items-center justify-center cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Private Managerial Note (existing authorized note) */}
          {recipe.private_notes && canSeePrivateNotes && (
            <section className="rounded-[14px] p-4 border border-[#f2a65a]/30 bg-[#3f261e]/60 flex items-start gap-3">
              <Info className="w-5 h-5 text-[#f2a65a] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="text-[12px] font-mono font-semibold uppercase tracking-[0.06em] text-[#f2a65a] mb-1">
                  Manager Note (Private)
                </h3>
                <p className="text-[14px] text-[#f7f5f0] leading-relaxed">{recipe.private_notes}</p>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Bottom Action Bar: Ask AI (scoped) + Start cooking */}
      <div className="shrink-0 bg-[#161618]/95 backdrop-blur-sm border-t border-white/[0.06] dark:border-white/[0.10] px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] shadow-[0_-6px_18px_rgba(27,26,24,0.06)] dark:shadow-[0_-10px_24px_rgba(0,0,0,0.65)]">
        <div className="max-w-[640px] lg:max-w-[820px] mx-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAskAiOpen(true)}
            className={cn(
              "min-h-[54px] px-4 rounded-[16px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.15] text-[#f2a65a] font-body text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(27,26,24,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_20px_-2px_rgba(0,0,0,0.88)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] transition-[background-color,box-shadow] cursor-pointer",
              displaySteps.length > 0 ? "shrink-0" : "flex-1"
            )}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Ask AI</span>
          </button>

          {displaySteps.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowTimers(true);
                document.getElementById("recipe-method")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="flex-1 min-h-[54px] rounded-[16px] bg-[#f2a65a] text-[#161618] font-body text-[17px] font-semibold shadow-[0_6px_18px_rgba(217,124,43,0.32)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_12px_24px_-2px_rgba(0,0,0,0.80)] hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
            >
              Start cooking
            </button>
          )}
        </div>
      </div>

      <RecipeAskAiSheet
        open={askAiOpen}
        onClose={() => setAskAiOpen(false)}
        recipe={recipe}
        yieldMultiplier={yieldMultiplier}
      />
    </div>
  );
};

const AISearch = () => {
  const [queryText, setQueryText] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "ai"; content: string; source?: "ai" | "offline" }[]>([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(rafId);
  }, [location.key, (location.state as { focusAt?: number } | null)?.focusAt]);

  const handleSearch = async (e: React.FormEvent | string) => {
    if (typeof e !== "string") e.preventDefault();
    const userMsg = typeof e === "string" ? e : queryText;
    if (!userMsg.trim() || loading) return;

    setQueryText("");
    setMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setLoading(true);
    void recordSearchQuery(userMsg);

    let recipes: Recipe[] = [];
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      recipes = loadOfflineRecipesCache();
    } else {
      try {
        const snapshot = await getDocs(collection(db, "recipes"));
        recipes = snapshot.docs.map(d => ({ id: d.id, ...d.data() }) as Recipe);
        saveOfflineRecipesCache(recipes);
      } catch {
        recipes = loadOfflineRecipesCache();
      }
    }

    const pushOfflineReply = () => {
      const offline = answerSpecOffline(userMsg, recipes);
      setMessages(prev => [...prev, { role: "ai", content: offline.text, source: "offline" }]);
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      pushOfflineReply();
      setLoading(false);
      return;
    }

    try {
      const contextStr = buildAiRecipeContext(recipes);

      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: userMsg,
          context: contextStr,
          concise: false,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        pushOfflineReply();
        return;
      }
      setMessages(prev => [...prev, { role: "ai", content: data?.text || "No response generated.", source: "ai" }]);
    } catch (err) {
      console.warn("[AI] Falling back to offline recipe lookup:", err);
      pushOfflineReply();
    } finally {
      setLoading(false);
    }
  };

  const suggestedQueries = [
    { icon: <ChefHat className="w-4 h-4 text-[#f2a65a] shrink-0" aria-hidden="true" />, text: "How do I prep the Smash Burger?" },
    { icon: <Thermometer className="w-4 h-4 text-[#f2a65a] shrink-0" aria-hidden="true" />, text: "What's the safe temp for beef patties?" },
    { icon: <Flame className="w-4 h-4 text-[#f2a65a] shrink-0" aria-hidden="true" />, text: "Which station handles Truffle Fries?" }
  ];

  return (
    <div className="max-w-4xl sm:max-w-[720px] mx-auto px-4 sm:px-6 py-6 flex flex-col h-[calc(100dvh-164px)] lg:h-[calc(100dvh-108px)] lg:my-6 lg:bg-surface lg:border lg:border-white/[0.08] lg:rounded-[20px]">
      <div className="flex items-center gap-3.5 mb-6">
        <div className="w-[48px] h-[48px] bg-[#f2a65a] text-[#161618] rounded-[14px] flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h2 className="vault-assistant-title">AI Recipe Assistant</h2>
          <p className="vault-assistant-sub">Semantic RAG Retrieval System</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 mb-4 pr-2 scrollbar-thin scrollbar-thumb-border">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-start justify-center max-w-md mx-auto w-full">
            <span className="ai-suggestion-label text-text-2 mb-3">Suggested Queries</span>
            <div className="space-y-2.5 w-full">
              {suggestedQueries.map((q, i) => (
                <button 
                  key={i}
                  onClick={() => handleSearch(q.text)}
                  className="flex items-center justify-between w-full bg-surface border border-white/[0.08] rounded-[14px] p-[12px_16px] min-h-[48px] hover:bg-[#303034] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {q.icon}
                    <span className="ai-chip-text font-semibold text-text-1">{q.text}</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#f2a65a] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((msg, idx) => (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            key={idx} 
            className={cn(
              "flex flex-col max-w-[85%]",
              msg.role === "user" ? "ml-auto items-end" : "items-start"
            )}
          >
            <div className={cn(
              "px-4 py-3 rounded-[16px] text-sm leading-relaxed",
              msg.role === "user" 
                ? "bg-[#f2a65a] text-[#161618] rounded-tr-none font-medium" 
                : "bg-surface border border-white/[0.08] text-text-1 rounded-tl-none"
            )}>
              <div className="markdown-body text-sm max-w-none">
                <ReactMarkdown>
                  {msg.content}
                </ReactMarkdown>
              </div>
            </div>
            <span className="text-[9px] font-mono font-semibold text-text-2 uppercase tracking-widest mt-1">
              {msg.role === "user"
                ? "Operator"
                : msg.source === "offline"
                  ? "Offline Lookup · Saved Recipes"
                  : "Vault AI"}
            </span>
          </motion.div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-text-2 font-mono text-[10px] uppercase tracking-widest">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#f2a65a]" />
            <span>Retrieving Recipe Specs...</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSearch} className="relative">
        <input 
          ref={inputRef}
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="e.g., 'How do I prep the Smash Burger?'"
          className="vault-assistant-input"
        />
        <button 
          type="submit"
          disabled={loading}
          aria-label="Send question"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-11 h-11 bg-[#f2a65a] hover:opacity-92 disabled:opacity-50 text-[#161618] rounded-[10px] flex items-center justify-center transition-opacity cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
};

const Login = () => {
  const [error, setError] = useState<string | null>(null);
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && user) {
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
      const target = from?.pathname && from.pathname !== ROUTES.LOGIN
        ? `${from.pathname}${from.search || ""}`
        : ROUTES.HOME;
      navigate(target, { replace: true });
    }
  }, [user, loading, navigate, location.state]);

  const handleLogin = async () => {
    setError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          console.error(redirectErr);
          setError(`${redirectErr.code || 'Error'}: ${redirectErr.message || 'Failed to initiate sign-in'}`);
          return;
        }
      }
      console.error(err);
      setError(`${err.code || 'Error'}: ${err.message || 'Failed to initiate sign-in'}`);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center px-4 bg-[#161618]">
      <div className="max-w-md w-full bg-[#242427] border border-white/[0.08] rounded-[20px] p-8 text-center">
        <div className="w-16 h-16 bg-[#3f261e] border border-[#f2a65a]/30 text-[#f2a65a] rounded-[16px] flex items-center justify-center mx-auto mb-6">
          <ChefHat className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight text-text-1 font-display uppercase mb-2">Vault Access</h2>
        <p className="text-text-2 font-mono text-xs uppercase tracking-widest mb-8">Authorized Personnel Only</p>
        
        <button 
          onClick={handleLogin}
          className="btn-primary w-full flex items-center justify-center gap-3"
        >
          <LogIn className="w-5 h-5" />
          Sign in with Google
        </button>

        {error && (
          <div className="mt-4 p-4 bg-red/10 border border-red/40 rounded-[12px] text-red text-xs font-mono text-left break-words">
            {error}
          </div>
        )}
        
        <div className="mt-8 pt-6 border-t border-white/[0.08]">
          <p className="text-[10px] font-mono text-text-2 uppercase tracking-widest leading-relaxed">
            Access to the Recipe Vault is restricted to franchise operators and verified kitchen staff.
          </p>
        </div>
        <p className="mt-4 text-xs text-[var(--color-text-2)]">
          {LEGAL_COPY.loginCopyright}
        </p>
      </div>
    </div>
  );
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingSpinner />;
  if (!user) return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  return <>{children}</>;
};

const AuthorizationGuard = ({ children }: { children: React.ReactNode }) => {
  const { user, loading, userProfile, profileSyncError, retryProfileSync } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const location = useLocation();

  if (loading) return <LoadingSpinner />;

  if (!user) return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;

  if (userProfile?.role !== 'admin' && userProfile?.status !== 'approved') {
    const isRejected = userProfile?.status === 'rejected';
    const isUnsynced = !userProfile;

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#161618]">
        <div className="max-w-md w-full bg-[#242427] border border-white/[0.08] rounded-[20px] p-8 text-center">
          <div className="w-16 h-16 bg-[#3f261e] border border-[#f2a65a]/35 rounded-[16px] flex items-center justify-center mx-auto mb-6">
            <Clock className="w-10 h-10 text-[#f2a65a]" />
          </div>
          <h2 className="font-display text-3xl font-extrabold text-text-1 mb-3 uppercase tracking-tight">
            {isRejected ? "Access Removed" : "Pending Approval"}
          </h2>
          <p className="text-text-2 text-sm leading-relaxed">
            {isRejected
              ? "Your access to Recipe Vault has been revoked by an administrator. Contact your manager if you believe this is a mistake."
              : isUnsynced
                ? "We signed you in, but haven't confirmed your access request with the database yet."
                : `Your request for ${user.email || "your account"} is submitted and awaiting verification from an administrator.`}
          </p>

          {(profileSyncError || isUnsynced) && !isRejected && (
            <div className="mt-4 space-y-3">
              {profileSyncError && (
                <p role="alert" className="text-xs font-medium text-[var(--danger)] bg-red/10 border border-red/30 rounded-[12px] px-3 py-2">
                  {profileSyncError}
                </p>
              )}
              <button
                type="button"
                disabled={retrying}
                onClick={async () => {
                  setRetrying(true);
                  try {
                    await retryProfileSync();
                  } finally {
                    setRetrying(false);
                  }
                }}
                className="w-full min-h-[48px] px-4 rounded-[14px] bg-[#f2a65a] text-[#161618] font-body text-[15px] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {retrying && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{retrying ? "Submitting..." : "Retry submitting request"}</span>
              </button>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-border">
            <button 
              onClick={() => {
                clearAppAuthCache();
                void signOut(auth);
              }}
              className="min-h-[48px] px-4 font-mono text-xs font-semibold text-text-2 hover:text-text-1 uppercase tracking-widest transition-colors cursor-pointer"
            >
              Sign out and try another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

const AdminGuard = ({ children }: { children: React.ReactNode }) => {
  const { userProfile, loading } = useAuth();

  if (loading) return <LoadingSpinner />;
  if (userProfile?.role !== 'admin') return <Navigate to={ROUTES.HOME} replace />;
  return <>{children}</>;
};

const VoiceLookupScreen = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [voiceQuery, setVoiceQuery] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [answerSource, setAnswerSource] = useState<"ai" | "offline">("ai");
  const [aiError, setAiError] = useState<string | null>(null);
  const [alphaPickerOpen, setAlphaPickerOpen] = useState(false);
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastAutoListenRef = useRef<number | null>(null);
  const abortedRef = useRef(false);
  const latestTranscriptRef = useRef("");
  const askVaultByVoiceRef = useRef<(question: string) => Promise<void>>(async () => {});

  const emitListeningState = (active: boolean) => {
    window.dispatchEvent(new CustomEvent("rv-voice-listening", { detail: { active } }));
  };

  const askVaultByVoice = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed) return;

    setAiLoading(true);
    setAiError(null);
    setAiAnswer(null);
    void recordSearchQuery(trimmed);

    let sourceRecipes = recipes;
    if (sourceRecipes.length === 0) {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        sourceRecipes = loadOfflineRecipesCache();
      } else {
        try {
          const snapshot = await getDocs(collection(db, "recipes"));
          sourceRecipes = snapshot.docs
            .map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }) as Recipe)
            .sort((a, b) => a.name.localeCompare(b.name));
          saveOfflineRecipesCache(sourceRecipes);
        } catch {
          sourceRecipes = loadOfflineRecipesCache();
        }
      }
      setRecipes(sourceRecipes);
    }

    const useOfflineFallback = () => {
      const offline = answerSpecOffline(trimmed, sourceRecipes);
      setAnswerSource("offline");
      setAiAnswer(offline.text);
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      useOfflineFallback();
      setAiLoading(false);
      return;
    }

    try {
      const contextStr = buildAiRecipeContext(sourceRecipes);

      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          context: contextStr,
          concise: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        useOfflineFallback();
        return;
      }
      setAnswerSource("ai");
      setAiAnswer(data?.text || "No response generated.");
    } catch (err) {
      console.warn("[VoiceLookup] Falling back to offline recipe lookup:", err);
      useOfflineFallback();
    } finally {
      setAiLoading(false);
    }
  };

  askVaultByVoiceRef.current = askVaultByVoice;

  const stopListening = (abort = false) => {
    abortedRef.current = abort;
    if (recognitionRef.current) {
      try {
        if (abort) {
          recognitionRef.current.abort();
        } else {
          recognitionRef.current.stop();
        }
      } catch {
        // ignore stop/abort errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    emitListeningState(false);
  };

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError("Voice recognition isn't supported in this browser. Type a recipe question below.");
      requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }

    stopListening(true);
    abortedRef.current = false;
    latestTranscriptRef.current = "";
    setVoiceError(null);
    setAiError(null);

    try {
      const recognition = new Ctor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US";

      let receivedResult = false;
      let receivedError = false;

      recognition.onresult = (event) => {
        receivedResult = true;
        let finalPart = "";
        let interimPart = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript ?? "";
          if (event.results[i]?.isFinal) {
            finalPart += piece;
          } else {
            interimPart += piece;
          }
        }
        const combined = `${finalPart}${interimPart}`.trim();
        latestTranscriptRef.current = combined;
        setVoiceQuery(combined);
      };

      recognition.onerror = (event) => {
        receivedError = true;
        setIsListening(false);
        emitListeningState(false);
        recognitionRef.current = null;
        const code = event.error;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setVoiceError("Tap the mic button to speak, or allow microphone access in your browser.");
        } else if (code === "no-speech") {
          setVoiceError("No speech detected. Tap the mic and speak closer.");
        } else if (code === "audio-capture") {
          setVoiceError("No microphone found on this device.");
        } else if (code !== "aborted") {
          setVoiceError("Voice input unavailable right now. You can type a recipe question below.");
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        emitListeningState(false);
        recognitionRef.current = null;
        const spoken = latestTranscriptRef.current.trim();
        if (receivedResult && !receivedError && !abortedRef.current && spoken) {
          void askVaultByVoiceRef.current(spoken);
          return;
        }
        if (!receivedResult && !receivedError && !abortedRef.current) {
          setVoiceError("No speech captured. Tap the mic to try again or type below.");
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      emitListeningState(true);
    } catch {
      setIsListening(false);
      emitListeningState(false);
      recognitionRef.current = null;
      setVoiceError("Could not start microphone dictation. Tap the mic to retry or type below.");
    }
  };

  useEffect(() => {
    let cancelled = false;
    const cached = loadOfflineRecipesCache();
    if (cached.length > 0) {
      setRecipes([...cached].sort((a, b) => a.name.localeCompare(b.name)));
      setLoading(false);
    }
    const load = async () => {
      try {
        const snapshot = await getDocs(collection(db, "recipes"));
        if (cancelled) return;
        const data = snapshot.docs
          .map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }) as Recipe)
          .sort((a, b) => a.name.localeCompare(b.name));
        setRecipes(data);
        saveOfflineRecipesCache(data);
      } catch (err) {
        console.warn("[VoiceLookup] Using cached recipes offline:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const autoListenAt = (location.state as { autoListenAt?: number } | null)?.autoListenAt;
    if (autoListenAt && autoListenAt !== lastAutoListenRef.current) {
      lastAutoListenRef.current = autoListenAt;
      startListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  useEffect(() => {
    const handleToggle = () => {
      if (recognitionRef.current) {
        stopListening(false);
      } else {
        startListening();
      }
    };
    window.addEventListener("rv-voice-toggle", handleToggle);
    return () => {
      window.removeEventListener("rv-voice-toggle", handleToggle);
      stopListening(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const matches = useMemo(() => {
    const rawTokens = voiceQuery
      .toLowerCase()
      .replace(/[^\w\s-]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    if (rawTokens.length === 0) return recipes;
    const meaningfulTokens = rawTokens.filter((tok) => !VOICE_STOP_WORDS.has(tok));
    const tokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;
    const getHaystack = (r: Recipe) =>
      [
        r.name,
        r.description || "",
        r.station_assignment,
        ...(r.tags || []),
        ...(r.allergens || []),
        ...(r.ingredients?.map((i) => i.name) || []),
      ]
        .join(" ")
        .toLowerCase();

    const exactMatches = recipes.filter((r) => {
      const haystack = getHaystack(r);
      return tokens.every((tok) => haystack.includes(tok));
    });
    if (exactMatches.length > 0 || tokens.length <= 1) return exactMatches;

    return recipes.filter((r) => {
      const haystack = getHaystack(r);
      return tokens.some((tok) => tok.length >= 2 && haystack.includes(tok));
    });
  }, [recipes, voiceQuery]);

  const getRecipeLetter = (name: string) => {
    const first = (name || "").trim().charAt(0).toUpperCase();
    return /^[A-Z]$/.test(first) ? first : "#";
  };

  const availableLetters = useMemo(() => {
    const counts = new Map<string, number>();
    recipes.forEach((r) => {
      const letter = getRecipeLetter(r.name);
      counts.set(letter, (counts.get(letter) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort(([a], [b]) => {
        if (a === "#") return 1;
        if (b === "#") return -1;
        return a.localeCompare(b);
      })
      .map(([letter, count]) => ({ letter, count }));
  }, [recipes]);

  const hasQuery = voiceQuery.trim().length > 0;
  const visibleRecipes = useMemo(() => {
    if (hasQuery) return matches;
    if (selectedLetter === "ALL") return matches;
    if (!selectedLetter) return [];
    return matches.filter((r) => getRecipeLetter(r.name) === selectedLetter);
  }, [hasQuery, matches, selectedLetter]);

  const statusTitle = isListening
    ? "Listening"
    : aiLoading
      ? "Searching"
      : voiceError || aiError
        ? "Try again"
        : aiAnswer
          ? "Answer"
          : "Ready";

  const statusSubtitle = isListening
    ? voiceQuery.trim() || "Ask your question, then pause."
    : aiLoading
      ? "Checking recipe vault…"
      : voiceError || aiError
        ? (voiceError || aiError)
        : aiAnswer
          ? voiceQuery.trim() || "Here is what I found."
          : "Tap Start Recording and ask about a recipe.";

  return (
    <div className="max-w-[640px] mx-auto px-4 pt-3 pb-44 w-full space-y-5 text-[#f7f5f0]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[30px] font-extrabold text-[#f7f5f0] leading-none">
          Ask by voice
        </h2>
        <button
          type="button"
          onClick={() => {
            stopListening(true);
            const historyIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
            if (historyIdx > 0) navigate(-1);
            else navigate(ROUTES.HOME, { replace: true });
          }}
          className="min-w-[48px] min-h-[48px] w-12 h-12 rounded-[14px] flex items-center justify-center border border-white/[0.08] dark:border-white/[0.15] bg-[#242427] dark:bg-[#2a2a2f] text-[#f7f5f0] shadow-[0_4px_12px_rgba(27,26,24,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_18px_-2px_rgba(0,0,0,0.85)] hover:bg-[#2e2e32] dark:hover:bg-[#323238] transition-[background-color,box-shadow] cursor-pointer"
          aria-label="Close voice lookup"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Featured Voice Status Card */}
      <div
        className={cn(
          "rounded-[20px] bg-[#242427] dark:bg-[#2a2a2f] p-5 border transition-[border-color,box-shadow] space-y-4",
          isListening || aiLoading
            ? "border-[#f2a65a] shadow-[0_0_0_2px_rgba(242,166,90,0.20),0_8px_22px_rgba(27,26,24,0.09)] dark:shadow-[0_0_0_2px_rgba(242,166,90,0.26),0_16px_34px_-2px_rgba(0,0,0,0.95)]"
            : "border-white/[0.08] dark:border-white/[0.15] shadow-[0_8px_22px_rgba(27,26,24,0.09),0_2px_6px_rgba(27,26,24,0.05)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_16px_34px_-2px_rgba(0,0,0,0.95),0_6px_14px_rgba(0,0,0,0.80)]"
        )}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            {aiLoading && <Loader2 className="w-6 h-6 animate-spin text-[#f2a65a] shrink-0" />}
            <p className="font-display text-[32px] font-extrabold text-[#f2a65a] leading-none">
              {statusTitle}
            </p>
          </div>
          <p className="font-body text-[15px] text-[#f7f5f0] leading-snug">
            {statusSubtitle}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (isListening) stopListening(false);
            void askVaultByVoice(voiceQuery);
          }}
          className="flex items-center gap-2 pt-3 border-t border-white/[0.08]"
        >
          <div className="flex-1 flex items-center bg-[#161618] border border-white/[0.10] focus-within:border-[#f2a65a] rounded-[12px] pl-3.5 pr-1 min-h-[48px] transition-colors">
            <input
              ref={inputRef}
              type="text"
              value={voiceQuery}
              onChange={(e) => setVoiceQuery(e.target.value)}
              placeholder={isListening ? "Listening…" : "Or type a recipe question"}
              className="inline-field-input flex-1 min-w-0 bg-transparent border-none outline-none text-base text-[#f7f5f0] placeholder:text-[#a6a29a]"
              aria-label="Voice transcript"
            />
            {voiceQuery.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setVoiceQuery("");
                  setAiAnswer(null);
                  setAiError(null);
                }}
                className="min-w-[48px] min-h-[48px] w-12 h-12 rounded-[10px] flex items-center justify-center text-[#a9a59d] hover:text-[#f7f5f0] cursor-pointer"
                aria-label="Clear voice text"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={aiLoading || !voiceQuery.trim()}
            className="min-w-[56px] min-h-[48px] px-3 rounded-[12px] bg-[#f2a65a] text-[#161618] font-body text-[15px] font-semibold flex items-center justify-center shrink-0 hover:opacity-95 disabled:opacity-45 cursor-pointer"
            aria-label={aiLoading ? "Asking Vault AI" : "Ask"}
          >
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Ask"}
          </button>
        </form>
      </div>

      {aiAnswer && !aiLoading && (
        <div className="ai-result-box">
          <div className="ai-result-content markdown-body">
            <ReactMarkdown>{aiAnswer}</ReactMarkdown>
          </div>
          <div className="ai-result-footer">
            <span className="ai-result-tag inline-flex items-center gap-1.5">
              {answerSource === "offline" ? (
                <>
                  <WifiOff className="w-3 h-3" aria-hidden="true" />
                  <span>Offline Lookup · Saved Recipes</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>Generated by Vault AI</span>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => setAiAnswer(null)}
              className="min-h-[48px] px-3 text-[11px] font-mono font-semibold text-[var(--color-text-2)] hover:text-[var(--color-text-1)] uppercase tracking-wider cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <section className="space-y-3" aria-label="Tap a recipe">
        <p className="font-body text-[15px] text-[#a9a59d]">
          Or tap a recipe
        </p>

        {!loading && recipes.length > 0 && !hasQuery && (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setAlphaPickerOpen((prev) => !prev)}
              aria-expanded={alphaPickerOpen}
              aria-controls="voice-alpha-picker"
              className={cn(
                "w-full min-h-[54px] px-4 rounded-[16px] bg-[#242427] dark:bg-[#2a2a2f] border flex items-center justify-between gap-3 text-left shadow-[0_6px_16px_rgba(27,26,24,0.07),0_2px_4px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_24px_-2px_rgba(0,0,0,0.90)] transition-[background-color,border-color,box-shadow] cursor-pointer hover:bg-[#2c2c30] dark:hover:bg-[#323238]",
                alphaPickerOpen || selectedLetter
                  ? "border-[#f2a65a]"
                  : "border-white/[0.08] dark:border-white/[0.15]"
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="font-display text-[18px] font-extrabold text-[#f2a65a] leading-none shrink-0">
                  {selectedLetter === "ALL" ? "A–Z" : selectedLetter || "A–Z"}
                </span>
                <span className="font-body text-[15px] font-medium text-[#f7f5f0] truncate">
                  {selectedLetter === "ALL"
                    ? `All recipes (${recipes.length})`
                    : selectedLetter
                      ? `Letter ${selectedLetter} (${visibleRecipes.length})`
                      : `Choose a letter (${recipes.length} recipes)`}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "w-5 h-5 text-[#a9a59d] shrink-0 transition-transform duration-200",
                  alphaPickerOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {alphaPickerOpen && (
              <div
                id="voice-alpha-picker"
                className="rounded-[18px] bg-[#242427] border border-white/[0.08] p-3 space-y-2.5"
              >
                <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                  {availableLetters.map(({ letter, count }) => {
                    const active = selectedLetter === letter;
                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => {
                          setSelectedLetter(active ? null : letter);
                          setAlphaPickerOpen(false);
                        }}
                        aria-pressed={active}
                        aria-label={`Letter ${letter}, ${count} ${count === 1 ? "recipe" : "recipes"}`}
                        className={cn(
                          "min-h-[48px] rounded-[12px] border font-display text-[18px] font-extrabold transition-colors cursor-pointer flex items-center justify-center",
                          active
                            ? "bg-[#f2a65a] border-[#f2a65a] text-[#161618]"
                            : "bg-[#161618] border-white/[0.08] text-[#f7f5f0] hover:bg-[#2c2c30]"
                        )}
                      >
                        {letter}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLetter("ALL");
                      setAlphaPickerOpen(false);
                    }}
                    className={cn(
                      "flex-1 min-h-[48px] px-3 rounded-[12px] border font-body text-[14px] font-semibold transition-colors cursor-pointer",
                      selectedLetter === "ALL"
                        ? "bg-[#f2a65a] border-[#f2a65a] text-[#161618]"
                        : "bg-[#161618] border-white/[0.08] text-[#f7f5f0] hover:bg-[#2c2c30]"
                    )}
                  >
                    Show all ({recipes.length})
                  </button>
                  {selectedLetter && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLetter(null);
                        setAlphaPickerOpen(false);
                      }}
                      className="min-h-[48px] px-4 rounded-[12px] border border-white/[0.08] bg-[#161618] text-[#a9a59d] hover:text-[#f7f5f0] font-body text-[14px] font-medium transition-colors cursor-pointer"
                    >
                      Collapse
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {loading ? (
          <LoadingSpinner />
        ) : hasQuery && visibleRecipes.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#a9a59d] rounded-[16px] bg-[#242427] border border-white/[0.08]">
            No recipes matched &ldquo;{voiceQuery.trim()}&rdquo;.
          </div>
        ) : !hasQuery && recipes.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#a9a59d] rounded-[16px] bg-[#242427] border border-white/[0.08]">
            No recipes found in the vault.
          </div>
        ) : visibleRecipes.length > 0 ? (
          <div className="space-y-2.5">
            {visibleRecipes.map((recipe) => {
              const rawStation = recipe.station_assignment || "OTHER";
              const stationLabel = rawStation.charAt(0).toUpperCase() + rawStation.slice(1).toLowerCase();
              return (
                <Link
                  key={recipe.id}
                  to={`/recipe/${recipe.id}`}
                  onClick={() => stopListening(true)}
                  className="block w-full rounded-[16px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] px-4 py-3.5 shadow-[0_5px_14px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_22px_-2px_rgba(0,0,0,0.88)] hover:bg-[#2c2c30] dark:hover:bg-[#323238] transition-[background-color,box-shadow]"
                >
                  <div className="font-body text-[16px] font-semibold text-[#f7f5f0] leading-snug truncate">
                    {recipe.name}
                  </div>
                  <div className="font-body text-[14px] text-[#a9a59d] mt-0.5 truncate">
                    {stationLabel}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* Primary Voice Toggle CTA docked above bottom nav */}
      <div className="fixed left-0 lg:left-[240px] right-0 bottom-[calc(76px+env(safe-area-inset-bottom,0px))] lg:bottom-6 z-[40] px-4 pt-3 pb-3 pointer-events-none">
        <div className="max-w-[640px] mx-auto pointer-events-auto">
          <button
            type="button"
            onClick={() => (isListening ? stopListening(false) : startListening())}
            aria-pressed={isListening}
            className="w-full min-h-[58px] rounded-[16px] bg-[#f2a65a] text-[#161618] font-body text-[17px] font-semibold hover:opacity-95 active:scale-[0.99] transition-opacity shadow-[0_8px_22px_rgba(217,124,43,0.34)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.44),0_14px_30px_-2px_rgba(0,0,0,0.88)] cursor-pointer"
          >
            {isListening ? "Stop Recording" : "Start Recording"}
          </button>
        </div>
      </div>
    </div>
  );
};

const BriefingScreen = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stationGroups, setStationGroups] = useState<Record<string, Recipe[]>>({});

  useEffect(() => {
    let cancelled = false;
    const buildGroups = (list: Recipe[]) =>
      list.reduce((acc, recipe) => {
        const station = recipe.station_assignment?.toUpperCase() || "OTHER";
        if (!acc[station]) acc[station] = [];
        acc[station].push(recipe);
        return acc;
      }, {} as Record<string, Recipe[]>);

    const cached = loadOfflineRecipesCache();
    if (cached.length > 0) {
      setStationGroups(buildGroups(cached));
      setLoading(false);
    }

    const loadStations = async () => {
      try {
        const snapshot = await getDocs(collection(db, "recipes"));
        if (cancelled) return;
        const recipeData = snapshot.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })) as Recipe[];
        saveOfflineRecipesCache(recipeData);
        setStationGroups(buildGroups(recipeData));
      } catch (err) {
        if (!cancelled && cached.length === 0) {
          console.warn("[BriefingScreen] Failed to load stations:", err);
          setError("Unable to load stations right now.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadStations();
    return () => {
      cancelled = true;
    };
  }, []);

  const stations = useMemo(() => {
    const ordered = STATION_ORDER.filter(s => (stationGroups[s]?.length || 0) > 0);
    Object.keys(stationGroups).forEach(s => {
      if (!STATION_ORDER.includes(s) && stationGroups[s].length > 0) {
        ordered.push(s);
      }
    });
    return ordered;
  }, [stationGroups]);

  return (
    <div className="page-container max-w-3xl sm:max-w-[720px] lg:max-w-[800px] mx-auto px-4 sm:px-0 pb-12 w-full box-sizing-border-box">
      <div className="highlight-panel">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-[26px] font-extrabold uppercase tracking-[0.02em] leading-none text-[var(--color-text-1)]">Station Briefing</h2>
            <p className="text-sm text-[var(--color-text-2)] mt-1">Choose a station to start its shift briefing deck</p>
          </div>
          <span className="w-12 h-12 rounded-[14px] bg-[#f2a65a] text-[#161618] flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </span>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <div className="py-8 text-center text-xs text-[var(--color-text-2)]">{error}</div>
        ) : stations.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--color-text-2)]">No stations available yet.</div>
        ) : (
          <div className="space-y-2">
            {stations.map((station) => {
              const stationRecipes = stationGroups[station];
              const stationColor = STATION_COLORS[station] || STATION_COLORS.OTHER;
              return (
                <button
                  key={station}
                  type="button"
                  onClick={() => navigate(`${ROUTES.BRIEFING}/${encodeURIComponent(station)}`)}
                  className="station-picker-row"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="station-dot" style={{ backgroundColor: stationColor }} />
                    <div className="min-w-0">
                      <div className="station-name truncate" style={{ color: stationColor }}>
                        {station}
                      </div>
                      <div className="station-count">
                        {stationRecipes.length} recipe{stationRecipes.length !== 1 ? "s" : ""}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--color-text-2)] shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

const BriefingDeckScreen = () => {
  const { station } = useParams();
  const navigate = useNavigate();
  const decodedStation = decodeURIComponent(station || "").toUpperCase();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  const handleClose = () => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIdx > 0) {
      navigate(-1);
    } else {
      navigate(ROUTES.BRIEFING, { replace: true });
    }
  };

  useEffect(() => {
    let cancelled = false;
    const cached = loadOfflineRecipesCache()
      .filter(r => (r.station_assignment?.toUpperCase() || "OTHER") === decodedStation)
      .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
    if (cached.length > 0) {
      setRecipes(cached);
      setLoading(false);
    }

    const loadStationRecipes = async () => {
      try {
        const snapshot = await getDocs(collection(db, "recipes"));
        if (cancelled) return;
        const all = snapshot.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }) as Recipe);
        saveOfflineRecipesCache(all);
        const matched = all
          .filter(r => (r.station_assignment?.toUpperCase() || "OTHER") === decodedStation)
          .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
        setRecipes(matched);
      } catch (err) {
        console.warn("[BriefingDeck] Failed to load station recipes:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadStationRecipes();
    return () => {
      cancelled = true;
    };
  }, [decodedStation]);

  if (loading) {
    return <LoadingSpinner />;
  }

  if (recipes.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <button
          type="button"
          onClick={handleClose}
          className="back-nav inline-flex items-center gap-2 text-text-3 hover:text-text-1 mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Briefing
        </button>
        <div className="highlight-panel text-center py-8 text-sm text-[var(--color-text-2)]">
          No recipes found for {decodedStation || "this station"}.
        </div>
      </div>
    );
  }

  return (
    <QuickReferenceDeck
      recipes={recipes}
      stationName={decodedStation}
      onClose={handleClose}
    />
  );
};

const BOTTOM_NAV_ROUTES: string[] = [ROUTES.HOME, ROUTES.VOICE, ROUTES.BRIEFING, ROUTES.ADMIN];

const useShowBottomNav = () => {
  const { pathname } = useLocation();
  const { user, loading, userProfile } = useAuth();
  const isAuthorized = !loading && !!user && (userProfile?.role === 'admin' || userProfile?.status === 'approved');
  return isAuthorized && BOTTOM_NAV_ROUTES.includes(pathname);
};

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const BottomNav = () => {
  const showBottomNav = useShowBottomNav();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  useEffect(() => {
    const handleListeningState = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail;
      setIsVoiceListening(Boolean(detail?.active));
    };
    window.addEventListener("rv-voice-listening", handleListeningState);
    return () => {
      window.removeEventListener("rv-voice-listening", handleListeningState);
    };
  }, []);

  useEffect(() => {
    if (pathname !== ROUTES.VOICE) {
      setIsVoiceListening(false);
    }
  }, [pathname]);

  if (!showBottomNav) return null;

  const isHomeActive = pathname === ROUTES.HOME;
  const isVoiceActive = pathname === ROUTES.VOICE;
  const isBriefingActive = pathname === ROUTES.BRIEFING || pathname.startsWith(`${ROUTES.BRIEFING}/`);

  return (
    <nav className="bottom-nav" aria-label="Primary navigation">
      <div className="bottom-nav-inner">
        <button
          type="button"
          onClick={() => {
            if (isHomeActive) {
              window.scrollTo({ top: 0, behavior: "smooth" });
            } else {
              navigate(ROUTES.HOME);
            }
          }}
          className={cn("bottom-nav-item", isHomeActive && "active")}
          aria-label="Home"
          aria-current={isHomeActive ? "page" : undefined}
        >
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isVoiceActive) {
              window.dispatchEvent(new CustomEvent("rv-voice-toggle"));
            } else {
              navigate(ROUTES.VOICE, { state: { autoListenAt: Date.now() } });
            }
          }}
          className={cn("bottom-nav-ask", isVoiceActive && "active")}
          aria-label={isVoiceListening ? "Stop voice input" : "Voice input"}
          aria-current={isVoiceActive ? "page" : undefined}
          aria-pressed={isVoiceListening}
        >
          {isVoiceListening && (
            <span className="bottom-nav-ask-circle listening" aria-hidden="true">
              <MicOff className="w-3.5 h-3.5" />
            </span>
          )}
          <span className="bottom-nav-ask-label">{isVoiceListening ? "Listening" : "Voice"}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isBriefingActive) {
              window.scrollTo({ top: 0, behavior: "smooth" });
            } else {
              navigate(ROUTES.BRIEFING);
            }
          }}
          className={cn("bottom-nav-item", isBriefingActive && "active")}
          aria-label="Briefing"
          aria-current={isBriefingActive ? "page" : undefined}
        >
          <span>Briefing</span>
        </button>
      </div>
    </nav>
  );
};

const MainShell = ({ children }: { children: React.ReactNode }) => {
  const showBottomNav = useShowBottomNav();
  const { pathname } = useLocation();
  const isHomeRoute = pathname === ROUTES.HOME;
  return (
    <main className={cn(isHomeRoute ? "pb-28 !pt-0" : showBottomNav && "has-bottom-nav")}>
      <div className={cn(!isHomeRoute && "app-shell-container")}>{children}</div>
    </main>
  );
};

const AppFrame = ({ children }: { children: React.ReactNode }) => {
  const showBottomNav = useShowBottomNav();
  return (
    <div className={cn("app-shell min-h-screen bg-[#161618] text-[#f7f5f0]", showBottomNav && "app-shell-with-sidebar")}>
      {children}
    </div>
  );
};

export default function App() {
  const [replayToken, setReplayToken] = useState(0);
  const triggerReplay = () => setReplayToken((prev) => prev + 1);

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#161618]">
        <div className="max-w-md w-full bg-[#242427] border border-red/40 rounded-[20px] p-8 text-center">
          <div className="w-16 h-16 bg-red/10 border border-red/30 rounded-[16px] flex items-center justify-center mx-auto mb-6">
            <Info className="w-10 h-10 text-red" />
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-text-1 font-display uppercase mb-2">Configuration Required</h2>
          <p className="text-text-2 font-mono text-xs uppercase tracking-widest mb-8">Firebase setup incomplete</p>
          <div className="text-sm text-text-2 mb-8 leading-relaxed">
            The application is missing critical Firebase credentials. Please configure the following in the <strong>Secrets Panel</strong> (Settings menu):
            <ul className="mt-4 text-left space-y-1 font-mono text-[10px] bg-[#161618] p-4 rounded-[12px] border border-white/[0.08]">
              <li>VITE_FIREBASE_API_KEY</li>
              <li>VITE_FIREBASE_PROJECT_ID</li>
              <li>VITE_FIREBASE_AUTH_DOMAIN</li>
              <li>VITE_FIREBASE_APP_ID</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ThemeProvider>
      <div className="min-h-screen relative isolate bg-[var(--color-base)] text-[var(--color-text-1)] selection:bg-[#F5C242]/40 transition-colors duration-300">
        <AuthProvider>
          <TourContext.Provider value={{ replayToken, triggerReplay }}>
            <Router>
              <ScrollToTop />
              <Header />
              <AppFrame>
                <MainShell>
                  <Routes>
                    <Route path={ROUTES.LOGIN} element={<Login />} />
                    <Route path={ROUTES.HOME} element={<ProtectedRoute><AuthorizationGuard><RecipeList /></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.VOICE} element={<ProtectedRoute><AuthorizationGuard><VoiceLookupScreen /></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.BRIEFING} element={<ProtectedRoute><AuthorizationGuard><BriefingScreen /></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.BRIEFING_STATION} element={<ProtectedRoute><AuthorizationGuard><BriefingDeckScreen /></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.RECIPE} element={<ProtectedRoute><AuthorizationGuard><RecipeDetail /></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.SEARCH} element={<ProtectedRoute><AuthorizationGuard><AISearch /></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.ADD} element={<ProtectedRoute><AuthorizationGuard><RecipeForm /></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.EDIT} element={<ProtectedRoute><AuthorizationGuard><RecipeForm /></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.ADMIN} element={<ProtectedRoute><AuthorizationGuard><AdminGuard><AdminDashboard /></AdminGuard></AuthorizationGuard></ProtectedRoute>} />
                    <Route path={ROUTES.ABOUT} element={<ProtectedRoute><AboutLegalScreen /></ProtectedRoute>} />
                    <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
                  </Routes>
                </MainShell>
                <BottomNav />
              </AppFrame>
              <TourHost />
              <SwUpdateBanner />
            </Router>
          </TourContext.Provider>
        </AuthProvider>
      </div>
    </ThemeProvider>
  );
}
