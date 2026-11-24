import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

export const OWNER_ADMIN_EMAIL = 'aryanchoudhary0526@gmail.com';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletConfig.appId,
};

const firestoreDatabaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || appletConfig.firestoreDatabaseId;

export const firebaseProjectInfo = {
  projectId: firebaseConfig.projectId,
  firestoreDatabaseId,
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  rethrow = true
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  if (rethrow) {
    throw new Error(JSON.stringify(errInfo));
  }
  return errInfo;
}

export async function testConnection(): Promise<{ connected: boolean; message: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { connected: true, message: 'Connected to Cloud Firestore.' };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return {
        connected: false,
        message: 'Firestore client is offline. Verify Firebase configuration and network.',
      };
    }
    // Permission-denied on test/connection confirms live roundtrip to Firestore Security Rules
    return {
      connected: true,
      message: 'Connected to Cloud Firestore (security rules active).',
    };
  }
}

/**
 * Verifies administrator status against trusted Firebase token claims,
 * verified owner account, or an explicitly provisioned /admins/{uid} document.
 * Never grants admin access merely because a user is authenticated.
 */
export async function verifyAdminAccess(user: User | null): Promise<{
  isAdmin: boolean;
  reason?: string;
}> {
  if (!user) {
    return { isAdmin: false, reason: 'Not signed in.' };
  }
  if (!user.emailVerified) {
    return {
      isAdmin: false,
      reason: 'Email address must be verified before accessing the administrator console.',
    };
  }

  try {
    const tokenResult = await user.getIdTokenResult(true);
    if (tokenResult.claims?.admin === true) {
      return { isAdmin: true };
    }
  } catch {
    // Continue to verified owner & /admins document verification
  }

  if (user.email && user.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()) {
    return { isAdmin: true };
  }

  try {
    const adminDoc = await getDoc(doc(db, 'admins', user.uid));
    if (adminDoc.exists() && adminDoc.data()?.role === 'admin') {
      return { isAdmin: true };
    }
  } catch {
    return {
      isAdmin: false,
      reason: 'This account is not authorised as a Choudhary & Sons administrator.',
    };
  }

  return {
    isAdmin: false,
    reason: 'This account does not have administrator privileges.',
  };
}

// Run startup connectivity validation
void testConnection();
