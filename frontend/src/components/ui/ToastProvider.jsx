import { Toaster } from "react-hot-toast";

// Render once, in App.jsx.
export default function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          fontFamily: "var(--font-sans)",
          fontSize: "var(--text-sm)",
          borderRadius: "var(--radius-md)",
        },
      }}
    />
  );
}
