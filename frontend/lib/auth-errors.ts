import { FirebaseError } from "firebase/app";

export function friendlyAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/email-already-in-use":
        return "An account with this email already exists. Try logging in.";
      case "auth/weak-password":
      case "auth/password-does-not-meet-requirements":
        return "Password must contain at least 8 characters, including uppercase, lowercase, a number, and a symbol.";
      case "auth/invalid-email":
        return "Enter a valid email address.";
      case "auth/invalid-credential":
      case "auth/user-not-found":
      case "auth/wrong-password":
        return "Incorrect email or password.";
      case "auth/too-many-requests":
        return "Too many attempts. Please try again later.";
      case "auth/operation-not-allowed":
      case "auth/admin-restricted-operation":
        return "Email sign-in is not enabled yet. Please contact support.";
      case "auth/api-key-not-valid":
        return "Sign-in is temporarily unavailable. Please try again later.";
      case "auth/network-request-failed":
        return "Network error. Check your connection and try again.";
      case "auth/popup-closed-by-user":
        return "Google sign-in was cancelled.";
      case "auth/popup-blocked":
        return "Your browser blocked Google sign-in. Allow pop-ups and try again.";
      case "auth/unauthorized-domain":
        return "Sign-in is not available from this domain.";
      case "auth/user-disabled":
        return "This account has been disabled. Please contact support.";
      case "auth/expired-action-code":
      case "auth/invalid-action-code":
        return "This link has expired or is invalid. Request a new one.";
      case "auth/requires-recent-login":
        return "Please log in again before changing account security settings.";
      case "auth/session-expired":
        return "Your session expired. Please log in again.";
      default:
        return "Something went wrong. Please try again.";
    }
  }

  if (error instanceof Error) {
    const message = error.message.trim();
    if (message && !/[{}]|firebase|identitytoolkit|auth\/|http/i.test(message)) return message;
  }
  return "Something went wrong. Please try again.";
}
