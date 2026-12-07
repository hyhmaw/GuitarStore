
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { resetPassword } from "../services/passwordRecovery";
import "../styles/Auth.css";
import "../styles/PasswordRecovery.css";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setError("");

    if (!token) {
      setError("Recovery link is invalid or incomplete.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await resetPassword(token, password);
      setSuccess(true);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not change password."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-container">
        <Link to="/login" className="auth-back">
          <ArrowLeft />
          BACK TO LOGIN
        </Link>

        <div className="auth-card">
          <div className="auth-heading">
            <span className="auth-eyebrow">YŌJŪ GUITARS</span>
            <h1>RESET PASSWORD</h1>
            <p>
              Create a new password for your account.
            </p>
          </div>

          {success ? (
            <div className="recovery-success">
              <p>Your password has been successfully changed.</p>
              <Link to="/login" className="auth-submit">
                BACK TO LOGIN
              </Link>
            </div>
          ) : (
            <form
              className="auth-form"
              onSubmit={handleSubmit}
              noValidate
            >
              <div className="auth-field">
                <label htmlFor="new-password">NEW PASSWORD *</label>

                <div className="auth-password-wrapper">
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) =>
                      setPassword(event.target.value)
                    }
                  />

                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() =>
                      setShowPassword((value) => !value)
                    }
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </button>
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="confirm-new-password">
                  CONFIRM NEW PASSWORD *
                </label>

                <input
                  id="confirm-new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Repeat new password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) =>
                    setConfirmPassword(event.target.value)
                  }
                />
              </div>

              {error && (
                <p className="auth-error">{error}</p>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={loading}
              >
                {loading ? "SAVING..." : "CHANGE PASSWORD"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
