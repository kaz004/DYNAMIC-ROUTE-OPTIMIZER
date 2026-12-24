import { useState } from "react";
import PropTypes from "prop-types";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "./firebase";

export default function Login({ onLogin }) {
  const [error, setError] = useState("");

  const handleGoogleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      onLogin(result.user);
    } catch {
      setError("Could not sign in with Google. Please try again.");
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-100 px-5 text-stone-900">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold tracking-tight">Dynamic Route Optimizer</h1>
        <p className="mt-3 text-lg text-stone-600">
          Compare delivery routes by time, distance, emissions and weather.
        </p>
        <button
          type="button"
          onClick={handleGoogleLogin}
          className="mt-8 h-12 w-full rounded-lg bg-blue-700 font-medium text-white transition-colors hover:bg-blue-800"
        >
          Sign in with Google
        </button>
        {error && <p role="alert" className="mt-4 text-red-800">{error}</p>}
      </div>
    </main>
  );
}

Login.propTypes = { onLogin: PropTypes.func.isRequired };
