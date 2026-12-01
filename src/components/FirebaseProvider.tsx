import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { OfficerNote, SavedBookmark } from '../types/grievance';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  notes: OfficerNote[];
  bookmarks: SavedBookmark[];
  signInWithGoogle: () => Promise<User | null>;
  signOutOfficer: () => Promise<void>;
  getFreshIdToken: () => Promise<string | null>;
  addOfficerNote: (params: {
    district: string;
    block: string;
    clusterId: string;
    noteText: string;
  }) => Promise<void>;
  deleteOfficerNote: (noteId: string) => Promise<void>;
  toggleBookmark: (params: {
    targetId: string;
    label: string;
    viewType: 'cluster' | 'district';
  }) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{
  actorRole: string;
  children: React.ReactNode;
}> = ({ actorRole, children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [notes, setNotes] = useState<OfficerNote[]>([]);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);

  // In-memory ID token ref (never persisted in localStorage)
  const idTokenRef = useRef<string | null>(null);

  const syncUserBackendAndProfile = useCallback(
    async (firebaseUser: User, role: string) => {
      try {
        const token = await firebaseUser.getIdToken();
        idTokenRef.current = token;

        await fetch('/api/auth/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ role }),
        });

        const profilePath = `users/${firebaseUser.uid}/private/profile`;
        const profileRef = doc(db, 'users', firebaseUser.uid, 'private', 'profile');
        try {
          const existingSnap = await getDoc(profileRef);
          if (!existingSnap.exists()) {
            await setDoc(profileRef, {
              uid: firebaseUser.uid,
              email: (firebaseUser.email || `${firebaseUser.uid}@psmd.mp.gov.in`).slice(
                0,
                254
              ),
              displayName: (firebaseUser.displayName || 'Officer').slice(0, 120),
              officerRole: role.slice(0, 100),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(profileRef, {
              displayName: (firebaseUser.displayName || 'Officer').slice(0, 120),
              officerRole: role.slice(0, 100),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, profilePath);
        }
      } catch (err) {
        console.error('Officer sync error:', err);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        idTokenRef.current = null;
        setNotes([]);
        setBookmarks([]);
      } else {
        void syncUserBackendAndProfile(nextUser, actorRole);
      }
    });
    return () => unsubscribe();
  }, [actorRole, syncUserBackendAndProfile]);

  // Attach Firestore real-time listeners only when auth is ready & user authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    const notesPath = `users/${user.uid}/notes`;
    const notesQuery = query(
      collection(db, 'users', user.uid, 'notes'),
      where('uid', '==', user.uid)
    );

    const unsubNotes = onSnapshot(
      notesQuery,
      (snapshot) => {
        const nextNotes: OfficerNote[] = snapshot.docs.map((d) => {
          const data = d.data() as {
            uid: string;
            district: string;
            block: string;
            clusterId: string;
            noteText: string;
            createdAt?: Timestamp | null;
          };
          const createdDate = data.createdAt?.toDate?.();
          return {
            id: d.id,
            uid: data.uid,
            district: data.district,
            block: data.block,
            clusterId: data.clusterId,
            noteText: data.noteText,
            createdAtLabel: createdDate
              ? createdDate.toISOString().slice(0, 16).replace('T', ' ')
              : 'Just now',
          };
        });
        setNotes(nextNotes);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, notesPath);
      }
    );

    const bookmarksPath = `users/${user.uid}/bookmarks`;
    const bookmarksQuery = query(
      collection(db, 'users', user.uid, 'bookmarks'),
      where('uid', '==', user.uid)
    );

    const unsubBookmarks = onSnapshot(
      bookmarksQuery,
      (snapshot) => {
        const nextBookmarks: SavedBookmark[] = snapshot.docs.map((d) => {
          const data = d.data() as {
            uid: string;
            targetId: string;
            label: string;
            viewType: 'cluster' | 'district';
          };
          return {
            id: d.id,
            uid: data.uid,
            targetId: data.targetId,
            label: data.label,
            viewType: data.viewType,
          };
        });
        setBookmarks(nextBookmarks);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, bookmarksPath);
      }
    );

    return () => {
      unsubNotes();
      unsubBookmarks();
    };
  }, [authReady, user]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      idTokenRef.current = await cred.user.getIdToken();
      return cred.user;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Browser blocked the Google Sign-In popup. Please allow popups for this preview window and retry.'
        );
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setAuthError('Google Sign-In popup was closed before completing authentication.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'This preview domain is not yet authorized in Firebase Auth settings. Check Firebase console authorized domains.'
        );
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.'
        );
      }
      return null;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutOfficer = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      idTokenRef.current = null;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const getFreshIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    const token = await auth.currentUser.getIdToken();
    idTokenRef.current = token;
    return token;
  }, []);

  const addOfficerNote = useCallback(
    async (params: {
      district: string;
      block: string;
      clusterId: string;
      noteText: string;
    }) => {
      if (!user) throw new Error('Sign in with Google to save field notes.');
      const trimmed = params.noteText.trim().slice(0, 1200);
      if (trimmed.length < 4) {
        throw new Error('Note must be at least 4 characters.');
      }
      const noteId = `note_${Date.now()}`;
      const notePath = `users/${user.uid}/notes/${noteId}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'notes', noteId), {
          uid: user.uid,
          district: params.district.slice(0, 64),
          block: params.block.slice(0, 80),
          clusterId: params.clusterId.slice(0, 64),
          noteText: trimmed,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, notePath);
      }
    },
    [user]
  );

  const deleteOfficerNote = useCallback(
    async (noteId: string) => {
      if (!user) return;
      const notePath = `users/${user.uid}/notes/${noteId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'notes', noteId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, notePath);
      }
    },
    [user]
  );

  const toggleBookmark = useCallback(
    async (params: {
      targetId: string;
      label: string;
      viewType: 'cluster' | 'district';
    }) => {
      if (!user) throw new Error('Sign in with Google to save bookmarks.');
      const existing = bookmarks.find(
        (b) => b.targetId === params.targetId && b.viewType === params.viewType
      );
      if (existing) {
        const path = `users/${user.uid}/bookmarks/${existing.id}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', existing.id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
        return;
      }

      const bookmarkId = `bm_${params.viewType}_${params.targetId.replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(
        0,
        120
      );
      const path = `users/${user.uid}/bookmarks/${bookmarkId}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'bookmarks', bookmarkId), {
          uid: user.uid,
          targetId: params.targetId.slice(0, 64),
          label: params.label.slice(0, 160),
          viewType: params.viewType,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [bookmarks, user]
  );

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        authBusy,
        authError,
        notes,
        bookmarks,
        signInWithGoogle,
        signOutOfficer,
        getFreshIdToken,
        addOfficerNote,
        deleteOfficerNote,
        toggleBookmark,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebaseAuth() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseProvider.');
  }
  return ctx;
}
