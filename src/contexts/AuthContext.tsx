import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { apiRequest } from '../lib/api';
import { auth, db } from '../lib/firebase';
import { startUserPresence } from '../lib/presenceService';
import type { ManagerPermissions, RoleView } from '../types/crm';

export interface CrmUserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  employeeCode: string;
  loginId: string;
  role: RoleView;
  managerId: string | null;
  department: string;
  city: string;
  whatsappNumber: string;
  shift: string;
  bio: string;
  companyName?: string;
  targetMonthly?: number;
  experience?: 'Fresher' | 'Experienced';
  permissions?: ManagerPermissions;
  isActive: boolean;
  isBlocked: boolean;
  blockedAt?: string;
  joinedAt: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: CrmUserProfile | null;
  loading: boolean;
  error: string | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CrmUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      setFirebaseUser(user);
      setError(null);

      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (!snap.exists()) {
            setProfile(null);
            setError('CRM profile not found. Contact Admin.');
            setLoading(false);
            return;
          }
          const data = snap.data();
          setProfile({
            uid: user.uid,
            name: data.name || user.displayName || 'User',
            email: data.email || user.email || '',
            phone: data.phone || '',
            employeeCode: data.employeeCode || '',
            loginId: data.loginId || '',
            role: (data.role as RoleView) || 'telecaller',
            managerId: data.managerId ?? null,
            department: data.department || '',
            city: data.city || '',
            whatsappNumber: data.whatsappNumber || '',
            shift: data.shift || '',
            bio: data.bio || '',
            companyName: data.companyName || 'Prigo CRM',
            targetMonthly: Number(data.targetMonthly ?? 10),
            experience: data.experience || 'Fresher',
            permissions: data.permissions || undefined,
            isActive: Boolean(data.isActive),
            isBlocked: Boolean(data.isBlocked),
            blockedAt: data.blockedAt || undefined,
            joinedAt: data.joinedAt || '',
          });
          setLoading(false);
        },
        (err) => {
          setError(err.message);
          setLoading(false);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  // Track instant online/offline presence in Realtime Database (no-op if RTDB isn't enabled yet)
  useEffect(() => {
    if (!firebaseUser || !profile || profile.isBlocked) return;
    return startUserPresence(profile.uid);
  }, [firebaseUser, profile]);

  const signIn = async (identifier: string, password: string) => {
    setError(null);
    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      throw new Error('Enter your Email or Login ID and Password.');
    }

    let email = trimmed.toLowerCase();
    if (!email.includes('@')) {
      const resolved = await apiRequest<{ email: string }>('/api/auth/resolve-login', {
        method: 'POST',
        requireAuth: false,
        body: JSON.stringify({ identifier: email }),
      });
      email = resolved.email;
    }

    await signInWithEmailAndPassword(auth, email, password);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{ firebaseUser, profile, loading, error, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/* eslint-disable react-refresh/only-export-components */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
