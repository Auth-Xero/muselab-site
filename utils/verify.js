import { toast } from "react-toastify";

// Toasts. Position, theme and timing are set once on the ToastContainer in pages/_app.js.
export const showError = (message) => toast.error(String(message || "Something went wrong."));
export const showSuccess = (message) => toast.success(String(message));
export const showWarning = (message) => toast.warning(String(message));
export const showInfo = (message) => toast.info(String(message));

// Validation that mirrors the API (AuthController, ValidPassword). Each returns an error
// text, or null when the value is fine.
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 40;
// ProjectCreateRequest / ProjectUpdateRequest: @Size(max = 32) on name.
export const PROJECT_NAME_MAX = 32;

export function validateProjectName(name) {
  const value = (name || "").trim();
  if (!value) return "Give the project a title.";
  if (value.length > PROJECT_NAME_MAX) {
    return `The title can have at most ${PROJECT_NAME_MAX} characters (it has ${value.length}).`;
  }
  return null;
}

export function validateUsername(username) {
  const value = (username || "").trim();
  if (!value) return "Username cannot be empty.";
  if (value.length < USERNAME_MIN || value.length > USERNAME_MAX) {
    return `Username must have between ${USERNAME_MIN} and ${USERNAME_MAX} characters.`;
  }
  if (!/^[a-zA-Z0-9_]+$/.test(value)) {
    return "Username may only contain letters, numbers and underscores.";
  }
  return null;
}

export function validateEmail(email) {
  const value = (email || "").trim();
  if (!value) return "Email cannot be empty.";
  if (value.length > 50) return "Email must have at most 50 characters.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Please enter a valid email address.";
  return null;
}

export function validatePassword(password, confirmation) {
  if (!password) return "Password cannot be empty.";
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return `Password must have between ${PASSWORD_MIN} and ${PASSWORD_MAX} characters.`;
  }
  if (new TextEncoder().encode(password).length > 72) return "Password is too long.";
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain at least one letter and one number.";
  }
  if (confirmation !== undefined && password !== confirmation) return "Passwords do not match.";
  return null;
}
